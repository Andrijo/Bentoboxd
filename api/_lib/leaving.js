// Películas que se van pronto de Netflix México, según Streaming Availability
// API (Movie of the Night). Lo comparten api/leaving.js y vite.config.js.

import { fetchWithRetry } from "../../src/services/http.js"

const CHANGES_URL = "https://api.movieofthenight.com/v4/changes"
const FILTERS = {
  country: "mx",
  catalogs: "netflix",
  change_type: "expiring",
  item_type: "show",
  show_type: "movie",
  include_unknown_dates: "true",
}
// A 25 por página: de sobra para un mes, sin gastar la cuota gratuita.
const MAX_PAGES = 10
const NETFLIX_URL = /^https:\/\/www\.netflix\.com\//

// En-CA da AAAA-MM-DD.
const mexicoDate = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City" })

/** Fecha en México del cambio, o null si Netflix no la ha anunciado. */
function leavingDate(timestamp) {
  return timestamp ? mexicoDate.format(new Date(timestamp * 1000)) : null
}

function toMovie(change, shows) {
  const show = shows[change.showId]
  const tmdbId = Number(/^movie\/(\d+)$/.exec(show?.tmdbId)?.[1]) || null
  if (!tmdbId) return null

  return {
    tmdbId,
    title: show.title,
    year: show.releaseYear ? String(show.releaseYear) : null,
    leavesOn: leavingDate(change.timestamp),
    link: NETFLIX_URL.test(change.link) ? change.link : null,
  }
}

async function fetchPage(cursor, apiKey) {
  const params = new URLSearchParams({ ...FILTERS, ...(cursor && { cursor }) })
  const res = await fetchWithRetry(`${CHANGES_URL}?${params}`, {
    init: { headers: { "X-API-Key": apiKey } },
  })
  if (!res.ok) throw new Error(`Streaming Availability: ${res.status}`)
  return res.json()
}

/** Las de fecha conocida primero, de la más próxima a la más lejana. */
const bySoonest = (a, b) => (a.leavesOn || "9999").localeCompare(b.leavesOn || "9999")

/**
 * Devuelve `{ status, body }` listo para responder. `available: false` indica
 * que el servidor no tiene key: la función es opcional.
 *
 * @param {string | undefined} apiKey
 */
export async function resolveLeaving(apiKey) {
  if (!apiKey) return { status: 200, body: { available: false, movies: [] } }

  try {
    const movies = new Map()
    let cursor = null
    for (let page = 0; page < MAX_PAGES; page += 1) {
      const { changes, shows, hasMore, nextCursor } = await fetchPage(cursor, apiKey)
      for (const change of changes) {
        const movie = toMovie(change, shows)
        if (movie && !movies.has(movie.tmdbId)) movies.set(movie.tmdbId, movie)
      }
      if (!hasMore) break
      cursor = nextCursor
    }
    return { status: 200, body: { available: true, movies: [...movies.values()].sort(bySoonest) } }
  } catch {
    return { status: 502, body: { error: "No se pudo consultar qué se va de Netflix" } }
  }
}
