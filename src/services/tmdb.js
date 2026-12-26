import { GENRE_KEYS, OTHER_GENRE, TMDB_GENRES } from "../constants/genres.js"
import { getLocale } from "../i18n/index.js"
import { codedError, fetchWithRetry, mapWithConcurrency } from "./http.js"
import { pickBestResult, spanishTitle } from "../utils/tmdbMatching.js"

const AUTH_ERROR =
  "TMDB rechazó la API key (401). Revisa que TMDB_API_KEY esté definida en el servidor (o en .env en local)."
const CACHE_LIMIT = 300
// La key la añade el proxy (api/tmdb.js en producción, vite.config.js en dev).
const TMDB_PROXY_URL = (import.meta.env.VITE_TMDB_PROXY_URL || "/api/tmdb").replace(/\/$/, "")
const SEARCH_URL = `${TMDB_PROXY_URL}/search/movie`
const DETAILS_URL = `${TMDB_PROXY_URL}/movie`
const PERSON_PHOTO_URL = "https://image.tmdb.org/t/p/w185"

/** Máximo de películas procesadas en paralelo (cada una hace 2-3 requests). */
export const TMDB_CONCURRENCY = 5

const metadataCache = new Map()
const platformLogoCache = new Map()

async function fetchTmdb(url, options) {
  const res = await fetchWithRetry(url, options)
  if (res.status === 401) throw codedError(AUTH_ERROR, "TMDB_AUTH")
  return res
}

/** Vacía la caché en memoria (tests o cambio de contexto). */
export function clearMetadataCache() {
  metadataCache.clear()
  platformLogoCache.clear()
}

function cacheSet(key, value) {
  if (metadataCache.size >= CACHE_LIMIT) {
    const oldest = metadataCache.keys().next().value
    metadataCache.delete(oldest)
  }
  metadataCache.set(key, value)
}

function normalizeYear(year) {
  const value = Number(year)
  return Number.isFinite(value) && value > 0 ? value : null
}

/** Acepta strings (compatibilidad) u objetos { title, year, tmdbId }. */
function normalizeMovie(movie) {
  if (typeof movie === "string") {
    return { title: movie.trim(), year: null, tmdbId: null }
  }

  return {
    title: String(movie?.title || "").trim(),
    year: normalizeYear(movie?.year),
    tmdbId: movie?.tmdbId || null,
  }
}

function movieCacheKey({ title, year, tmdbId }) {
  if (tmdbId) return `tmdb:${tmdbId}`
  return year ? `${title}::${year}` : title
}

/** Devuelve todos los géneros conocidos de una película (o [OTHER_GENRE]). */
function pickGenres(movieInfo, detailsData) {
  const ids = detailsData.genres?.length
    ? detailsData.genres.map((g) => g.id)
    : movieInfo?.genre_ids || []

  const known = [...new Set(ids.map((id) => TMDB_GENRES[id]).filter(Boolean))]
  return known.length > 0 ? known : [OTHER_GENRE]
}

/**
 * Busca una película. Devuelve [] si no hay resultados y null si la petición
 * falla, para no cachear errores transitorios.
 */
async function searchMovies(title, year, options) {
  const params = new URLSearchParams({
    query: title,
    language: getLocale(),
  })
  if (year) params.set("year", String(year))

  const res = await fetchTmdb(`${SEARCH_URL}?${params}`, options)
  if (!res.ok) return null

  const data = await res.json()
  return data?.results || []
}

async function fetchOne({ title, year, tmdbId }, options) {
  const key = movieCacheKey({ title, year, tmdbId })
  if (metadataCache.has(key)) return metadataCache.get(key)

  // Con el ID del feed no hace falta buscar: el título puede coincidir con
  // cortos u otras películas homónimas del mismo año.
  /** @type {{ id: number, genre_ids?: number[] } | null} */
  let movieInfo = null
  if (!tmdbId) {
    let results = await searchMovies(title, year, options)
    if (results === null) return null

    // Si el año del RSS no coincide con el de TMDB, reintenta sin filtro.
    if (year && results.length === 0) {
      results = await searchMovies(title, null, options)
      if (results === null) return null
    }

    if (results.length === 0) {
      cacheSet(key, null)
      return null
    }

    movieInfo = pickBestResult(results, year)
  }

  const movieId = tmdbId || movieInfo?.id
  const detailsRes = await fetchTmdb(
    `${DETAILS_URL}/${movieId}?append_to_response=credits,watch/providers,translations&language=${getLocale()}`,
    options,
  )

  if (!detailsRes.ok) return null

  const detailsData = await detailsRes.json()

  const platforms =
    detailsData["watch/providers"]?.results?.MX?.flatrate?.map((p) => {
      platformLogoCache.set(p.provider_name, `https://image.tmdb.org/t/p/w45${p.logo_path}`)
      return p.provider_name
    }) || []

  const directorCredits = (detailsData.credits?.crew || []).filter(
    (person) => person.job === "Director",
  )
  const directors = [...new Set(directorCredits.map((person) => person.name).filter(Boolean))]

  const castCredits = detailsData.credits?.cast?.slice(0, 9) || []
  const actors = castCredits.map((a) => a.name)

  const countries = [
    ...new Set(
      (detailsData.production_countries || []).map((country) => country.iso_3166_1).filter(Boolean),
    ),
  ]

  const globalRating = detailsData.vote_average ? (detailsData.vote_average / 2).toFixed(1) : null
  const genres = pickGenres(movieInfo, detailsData)

  const item = {
    title,
    queryYear: year,
    tmdbId: movieId,
    titleEs: spanishTitle(detailsData),
    genres,
    genre: genres[0],
    directors,
    director: directors[0] || null,
    actors,
    photos: personPhotos([...directorCredits, ...castCredits]),
    countries,
    country: countries[0] || "UNKNOWN",
    platforms,
    globalRating,
    popularity: detailsData.popularity || 0,
    runtime: detailsData.runtime || 0,
    releaseDate: detailsData.release_date || null,
  }

  cacheSet(key, item)
  return item
}

function personPhotos(people) {
  return Object.fromEntries(
    people
      .filter((person) => person.name && person.profile_path)
      .map((person) => [person.name, `${PERSON_PHOTO_URL}${person.profile_path}`]),
  )
}

/**
 * @param {(string | Partial<import("../types.js").Movie>)[]} movies
 * @param {{ signal?: AbortSignal }} [options]
 */
export async function fetchMetadataFromTMDB(movies, { signal } = {}) {
  // Se deriva de GENRE_KEYS para no duplicar la lista de géneros.
  const genreCounts = Object.fromEntries(GENRE_KEYS.map((genre) => [genre, 0]))

  const normalized = (movies || []).map(normalizeMovie).filter((movie) => movie.title)

  // Deduplica por título + año antes de repartir el trabajo.
  const uniqueMovies = new Map()
  normalized.forEach((movie) => {
    const key = movieCacheKey(movie)
    if (!uniqueMovies.has(key)) uniqueMovies.set(key, movie)
  })

  // Un fallo puntual de red no tumba el resto; auth y abort sí.
  let fatalError = null
  const results = await mapWithConcurrency(
    [...uniqueMovies.values()],
    TMDB_CONCURRENCY,
    async (movie) => {
      if (fatalError) return null

      try {
        return await fetchOne(movie, { signal })
      } catch (e) {
        if (e.code === "TMDB_AUTH" || e.name === "AbortError") {
          fatalError = e
          throw e
        }
        return null
      }
    },
  )

  // Solo lo no encontrado queda en caché: el resto vale la pena reintentarlo.
  const keys = [...uniqueMovies.keys()]
  const failed = results.filter((item, i) => !item && !metadataCache.has(keys[i])).length

  const directorCounts = {}
  const actorCounts = {}
  const countryCounts = {}
  const platformCounts = {}
  const photos = {}

  results.forEach((item) => {
    if (!item) return

    Object.assign(photos, item.photos)

    item.genres.forEach((genre) => {
      if (genre in genreCounts) genreCounts[genre] += 1
    })

    const directors = item.directors || (item.director ? [item.director] : [])
    directors.forEach((director) => {
      directorCounts[director] = (directorCounts[director] || 0) + 1
    })

    item.actors.forEach((actor) => {
      actorCounts[actor] = (actorCounts[actor] || 0) + 1
    })

    const countries = item.countries || (item.country ? [item.country] : [])
    countries.forEach((country) => {
      if (country !== "UNKNOWN") {
        countryCounts[country] = (countryCounts[country] || 0) + 1
      }
    })

    item.platforms.forEach((platform) => {
      platformCounts[platform] = (platformCounts[platform] || 0) + 1
    })
  })

  return {
    genres: genreCounts,
    directors: directorCounts,
    actors: actorCounts,
    countries: countryCounts,
    platforms: {
      counts: platformCounts,
      logos: Object.fromEntries(platformLogoCache),
    },
    photos,
    rawResults: results,
    coverage: {
      total: results.length,
      matched: results.filter(Boolean).length,
      failed,
    },
  }
}
