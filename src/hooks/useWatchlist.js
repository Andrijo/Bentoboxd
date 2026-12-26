import { useCallback, useEffect, useState } from "react"
import { mapWithConcurrency } from "../services/http.js"
import { fetchAvailability, fetchWatchlistPage } from "../services/watchlist.js"
import { readAvailability, saveAvailability } from "../utils/availabilityCache.js"

const PAGE_CONCURRENCY = 6
const INITIAL = { movies: [], logos: {}, total: null, done: false, describeError: null }

function errorDescriber({ code }, username) {
  if (code === "TMDB_AUTH") return (t) => t.tmdbError
  if (code === "WATCHLIST_NOT_FOUND") return (t) => t.watchlist.errors.notFound(username)
  return (t) => t.watchlist.errors.upstream()
}

/** Carga la watchlist por páginas y publica las plataformas de cada una al llegar. */
export function useWatchlist(username, { enabled }) {
  const [state, setState] = useState(INITIAL)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!enabled) return undefined

    const controller = new AbortController()
    const { signal } = controller
    const publish = (next) => {
      if (!signal.aborted) setState((prev) => ({ ...prev, ...next }))
    }

    async function load() {
      const saved = readAvailability()
      const seen = new Set()
      const pages = []
      let logos = saved.logos

      const resolvePage = async (index, { movies }) => {
        // Si la lista cambia durante la carga, una película puede salir en dos páginas.
        const unique = movies.filter(({ slug }) => !seen.has(slug) && seen.add(slug))
        const pending = unique
          .filter(({ slug }) => !saved.films[slug])
          .map((movie) => ({ ...movie, tmdbId: saved.ids[movie.slug] }))
        const fetched = await fetchAvailability(pending, { signal })
        if (signal.aborted) return

        if (pending.length > 0) saveAvailability(fetched.movies, fetched.logos)
        logos = { ...logos, ...fetched.logos }
        const bySlug = new Map(fetched.movies.map((movie) => [movie.slug, movie]))
        pages[index] = unique.map(
          (movie) => bySlug.get(movie.slug) || { ...movie, ...saved.films[movie.slug] },
        )
        publish({ movies: pages.flat(), logos })
      }

      const first = await fetchWatchlistPage(username, 1, { signal })
      publish({ total: first.total })

      const indexes = Array.from({ length: first.lastPage }, (_, i) => i)
      await mapWithConcurrency(indexes, PAGE_CONCURRENCY, async (index) => {
        const page = index === 0 ? first : await fetchWatchlistPage(username, index + 1, { signal })
        await resolvePage(index, page)
      })
      publish({ total: seen.size, done: true })
    }

    load().catch((error) => {
      publish({ describeError: errorDescriber(error, username) })
      controller.abort()
    })
    return () => controller.abort()
  }, [username, enabled, attempt])

  const retry = useCallback(() => {
    setState(INITIAL)
    setAttempt((n) => n + 1)
  }, [])

  return { ...state, retry }
}
