import { codedError, fetchWithRetry, RATE_LIMIT_WAIT_MS } from "./http.js"

const PAGE_TIMEOUT_MS = 10_000
const AVAILABILITY_TIMEOUT_MS = 30_000
const MAX_TITLE_LENGTH = 200

/**
 * Una página de la watchlist: `{ movies, total, lastPage }`.
 * @param {string} username
 * @param {number} page
 * @param {{ signal?: AbortSignal }} [options]
 */
export async function fetchWatchlistPage(username, page, { signal } = {}) {
  const params = new URLSearchParams({ user: username, page: String(page) })
  const res = await fetchWithRetry(`/api/watchlist?${params}`, {
    signal,
    timeout: PAGE_TIMEOUT_MS,
    maxRetryDelay: RATE_LIMIT_WAIT_MS,
  })

  if (!res.ok) {
    throw codedError(
      `Watchlist: ${res.status}`,
      res.status === 404 ? "WATCHLIST_NOT_FOUND" : "WATCHLIST_UPSTREAM",
    )
  }

  const data = await res.json()
  return {
    ...data,
    movies: data.movies.map((movie) => ({
      ...movie,
      link: `https://letterboxd.com/film/${encodeURIComponent(movie.slug)}/`,
    })),
  }
}

async function requestAvailability(movies, signal) {
  const res = await fetchWithRetry("/api/availability", {
    signal,
    timeout: AVAILABILITY_TIMEOUT_MS,
    maxRetryDelay: RATE_LIMIT_WAIT_MS,
    init: {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        movies: movies.map(({ title, year, tmdbId }) => ({
          title: title.slice(0, MAX_TITLE_LENGTH),
          year,
          tmdbId,
        })),
      }),
    },
  })

  if (res.status === 401) {
    throw codedError("TMDB rechazó la API key", "TMDB_AUTH")
  }
  if (!res.ok) throw new Error(`Disponibilidad: ${res.status}`)
  return (await res.json()).results
}

/**
 * Añade a cada película sus plataformas y un `status`: "found", "missing" (no
 * está en TMDB) o "failed" (vale la pena reintentar).
 *
 * @param {{ title: string, year: string | null, slug: string, tmdbId?: number }[]} movies
 * @param {{ signal?: AbortSignal }} [options]
 */
export async function fetchAvailability(movies, { signal } = {}) {
  if (movies.length === 0) return { movies: [], logos: {} }

  let results
  try {
    results = await requestAvailability(movies, signal)
  } catch (error) {
    if (error.code === "TMDB_AUTH" || signal?.aborted) throw error
    results = movies.map(() => ({ status: "failed", platforms: [], titleEs: null }))
  }

  const platforms = results.flatMap((result) => result.platforms)
  return {
    movies: movies.map((movie, i) => ({
      ...movie,
      ...results[i],
      platforms: results[i].platforms.map(({ name }) => name),
    })),
    logos: Object.fromEntries(platforms.map(({ name, logo }) => [name, logo])),
  }
}
