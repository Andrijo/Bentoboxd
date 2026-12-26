// Busca en TMDB el streaming de un lote de películas de la watchlist.
// Lo comparten api/availability.js y el servidor de desarrollo (vite.config.js).

import { buildTmdbUpstreamUrl } from "./tmdbUpstream.js"
import { fetchWithRetry, mapWithConcurrency } from "../../src/services/http.js"
import { pickBestResult, spanishTitle } from "../../src/utils/tmdbMatching.js"

const COUNTRY = "MX"
const CONCURRENCY = 10
// Una página de la watchlist trae 28 películas.
const MAX_MOVIES = 30
const MAX_TITLE_LENGTH = 200
const LOGO_URL = "https://image.tmdb.org/t/p/w45"

class TmdbAuthError extends Error {}

function isValidMovie(movie) {
  return (
    typeof movie?.title === "string" &&
    movie.title.length > 0 &&
    movie.title.length <= MAX_TITLE_LENGTH &&
    (movie.year == null || /^\d{4}$/.test(movie.year)) &&
    (movie.tmdbId == null || (Number.isSafeInteger(movie.tmdbId) && movie.tmdbId > 0))
  )
}

/** JSON de TMDB, o null si la ruta no existe. */
async function tmdbJson(path, params, apiKey) {
  const url = buildTmdbUpstreamUrl(path, new URLSearchParams(params), apiKey)
  if (!url) throw new Error(`Ruta de TMDB no permitida: ${path}`)
  const res = await fetchWithRetry(url)
  if (res.status === 401) throw new TmdbAuthError()
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`TMDB: ${res.status}`)
  return res.json()
}

async function findMovieId({ title, year }, apiKey) {
  const search = async (params) =>
    (await tmdbJson("search/movie", { query: title, ...params }, apiKey))?.results || []

  let results = year ? await search({ year }) : []
  // El año de Letterboxd no siempre coincide con el de TMDB.
  if (results.length === 0) results = await search({})
  return results.length > 0 ? pickBestResult(results, Number(year), title).id : null
}

async function resolveMovie(movie, apiKey) {
  const tmdbId = movie.tmdbId || (await findMovieId(movie, apiKey))
  const details =
    tmdbId &&
    (await tmdbJson(
      `movie/${tmdbId}`,
      { append_to_response: "watch/providers,translations" },
      apiKey,
    ))
  if (!details) return { status: "missing", platforms: [], titleEs: null, tmdbId: null }

  const providers = details["watch/providers"]?.results?.[COUNTRY]?.flatrate || []
  return {
    status: "found",
    platforms: providers.map((provider) => ({
      name: provider.provider_name,
      logo: `${LOGO_URL}${provider.logo_path}`,
    })),
    titleEs: spanishTitle(details),
    tmdbId,
  }
}

/**
 * Devuelve `{ status, body }` listo para responder. `results` va en el orden
 * de `movies`; el fallo de una película no tumba el lote.
 */
export async function resolveAvailability(payload, apiKey) {
  const movies = payload?.movies
  if (
    !Array.isArray(movies) ||
    movies.length === 0 ||
    movies.length > MAX_MOVIES ||
    !movies.every(isValidMovie)
  ) {
    return { status: 400, body: { error: "Películas inválidas" } }
  }
  if (!apiKey) {
    return { status: 401, body: { error: "TMDB_API_KEY no está configurada en el servidor" } }
  }

  try {
    const results = await mapWithConcurrency(movies, CONCURRENCY, async (movie) => {
      try {
        return await resolveMovie(movie, apiKey)
      } catch (error) {
        if (error instanceof TmdbAuthError) throw error
        return { status: "failed", platforms: [], titleEs: null, tmdbId: null }
      }
    })
    return { status: 200, body: { results } }
  } catch {
    return { status: 401, body: { error: "TMDB rechazó la API key" } }
  }
}
