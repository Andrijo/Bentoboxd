import { GENRE_KEYS, OTHER_GENRE, TMDB_GENRES } from "../constants/genres.js"
import { getLocale } from "../i18n/index.js"
import {
  codedError,
  createPacer,
  fetchWithRetry,
  mapWithConcurrency,
  RATE_LIMIT_WAIT_MS,
} from "./http.js"
import { readKnownMetadata, saveDetails, saveMatch } from "./metadataStore.js"
import { pickBestResult, spanishTitle } from "../utils/tmdbMatching.js"

const AUTH_ERROR =
  "TMDB rechazó la API key (401). Revisa que TMDB_API_KEY esté definida en el servidor (o en .env en local)."
const CACHE_LIMIT = 5000
// La key la añade el proxy (api/tmdb.js en producción, vite.config.js en dev).
const TMDB_PROXY_URL = (import.meta.env.VITE_TMDB_PROXY_URL || "/api/tmdb").replace(/\/$/, "")
const SEARCH_URL = `${TMDB_PROXY_URL}/search/movie`
const DETAILS_URL = `${TMDB_PROXY_URL}/movie`
const POSTER_URL = "https://image.tmdb.org/t/p/w342"
const LOGO_URL = "https://image.tmdb.org/t/p/w45"
const PERSON_PHOTO_URL = "https://image.tmdb.org/t/p/w185"

/** Máximo de películas procesadas en paralelo (cada una hace 2-3 requests). */
export const TMDB_CONCURRENCY = 5

/** Desde aquí la carga es larga (un export): más paralela, dosificada y progresiva. */
export const LONG_LOAD_MOVIES = 100
const LONG_LOAD_CONCURRENCY = 10
/** Peticiones por segundo; por debajo del límite por minuto de api/tmdb.js. */
const LONG_LOAD_RATE = 20
const PROGRESS_INTERVAL_MS = 1000

const metadataCache = new Map()

async function fetchTmdb(url, { waitTurn, ...options }) {
  await waitTurn?.(options.signal)
  const res = await fetchWithRetry(url, options)
  if (res.status === 401) throw codedError(AUTH_ERROR, "TMDB_AUTH")
  return res
}

/** Vacía la caché en memoria (tests o cambio de contexto). */
export function clearMetadataCache() {
  metadataCache.clear()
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
    // Letterboxd titula en inglés: con los títulos traducidos gana una homónima.
    language: "en-US",
  })
  if (year) params.set("year", String(year))

  const res = await fetchTmdb(`${SEARCH_URL}?${params}`, options)
  if (!res.ok) return null

  const data = await res.json()
  return data?.results || []
}

/** ID de TMDB de una película sin él: null si no está, undefined si falló. */
async function findMovie({ title, year }, options) {
  let results = await searchMovies(title, year, options)

  // El año de Letterboxd no siempre coincide con el de TMDB.
  if (year && results?.length === 0) results = await searchMovies(title, null, options)
  if (results === null) return undefined
  return results.length > 0 ? pickBestResult(results, year, title) : null
}

/** Datos de una película que la app usa y guarda; undefined si la petición falló. */
async function fetchDetails(tmdbId, movieInfo, options) {
  const res = await fetchTmdb(
    `${DETAILS_URL}/${tmdbId}?append_to_response=credits,watch/providers,translations&language=${getLocale()}`,
    options,
  )
  if (!res.ok) return undefined

  const data = await res.json()
  const providers = data["watch/providers"]?.results?.MX?.flatrate || []
  const directorCredits = (data.credits?.crew || []).filter((person) => person.job === "Director")
  const castCredits = data.credits?.cast?.slice(0, 9) || []
  const genres = pickGenres(movieInfo, data)

  return {
    tmdbId,
    titleEs: spanishTitle(data),
    poster: data.poster_path ? `${POSTER_URL}${data.poster_path}` : null,
    genres,
    directors: [...new Set(directorCredits.map((person) => person.name).filter(Boolean))],
    actors: castCredits.map((person) => person.name),
    photos: personPhotos([...directorCredits, ...castCredits]),
    countries: [
      ...new Set(
        (data.production_countries || []).map((country) => country.iso_3166_1).filter(Boolean),
      ),
    ],
    platforms: providers.map((provider) => provider.provider_name),
    logos: Object.fromEntries(
      providers.map((provider) => [provider.provider_name, `${LOGO_URL}${provider.logo_path}`]),
    ),
    globalRating: data.vote_average ? (data.vote_average / 2).toFixed(1) : null,
    popularity: data.popularity || 0,
    runtime: data.runtime || 0,
    releaseDate: data.release_date || null,
  }
}

/**
 * Datos de una película: null si TMDB no la tiene y undefined si falló, para
 * no guardar errores transitorios. `known` es lo que ya había en IndexedDB.
 */
async function fetchOne(movie, known, options) {
  const { title, year } = movie
  const key = movieCacheKey(movie)
  if (metadataCache.has(key)) return metadataCache.get(key)

  const remember = (details) => {
    const item = details && { title, queryYear: year, ...details }
    cacheSet(key, item)
    return item
  }

  if (known && (known.details || !known.tmdbId)) return remember(known.details)

  // Con el ID del feed no hace falta buscar: el título puede coincidir con
  // cortos u otras películas homónimas del mismo año.
  let tmdbId = known?.tmdbId || movie.tmdbId
  /** @type {{ id: number, genre_ids?: number[] } | null | undefined} */
  let movieInfo = null
  if (!tmdbId) {
    movieInfo = await findMovie(movie, options)
    if (movieInfo === undefined) return undefined

    tmdbId = movieInfo?.id ?? null
    saveMatch(key, tmdbId)
    if (!tmdbId) return remember(null)
  }

  const details = await fetchDetails(tmdbId, movieInfo, options)
  if (!details) return undefined
  saveDetails(tmdbId, details)
  return remember(details)
}

function personPhotos(people) {
  return Object.fromEntries(
    people
      .filter((person) => person.name && person.profile_path)
      .map((person) => [person.name, `${PERSON_PHOTO_URL}${person.profile_path}`]),
  )
}

function countBy(items, field) {
  const counts = {}
  for (const item of items) {
    for (const name of item[field]) counts[name] = (counts[name] || 0) + 1
  }
  return counts
}

/** Suma lo encontrado hasta ahora; sirve igual a media carga que al final. */
function aggregate(results) {
  const found = results.filter(Boolean)

  return {
    // Se deriva de GENRE_KEYS para no duplicar la lista de géneros.
    genres: {
      ...Object.fromEntries(GENRE_KEYS.map((genre) => [genre, 0])),
      ...countBy(found, "genres"),
    },
    directors: countBy(found, "directors"),
    actors: countBy(found, "actors"),
    countries: countBy(found, "countries"),
    platforms: {
      counts: countBy(found, "platforms"),
      logos: Object.assign({}, ...found.map((item) => item.logos)),
    },
    photos: Object.assign({}, ...found.map((item) => item.photos)),
    rawResults: results.map((item) => item ?? null),
    matched: found.length,
  }
}

/**
 * Datos de TMDB de una lista de películas, en su orden. Con `onProgress`
 * publica lo
 * acumulado, junto con `progress`, cada segundo de una carga larga.
 *
 * @param {(string | Partial<import("../types.js").Movie>)[]} movies
 * @param {{ signal?: AbortSignal, onProgress?: (partial: object) => void }} [options]
 */
export async function fetchMetadataFromTMDB(movies, { signal, onProgress } = {}) {
  // Deduplica antes de repartir el trabajo.
  const uniqueMovies = new Map()
  for (const movie of (movies || []).map(normalizeMovie)) {
    const key = movieCacheKey(movie)
    if (movie.title && !uniqueMovies.has(key)) uniqueMovies.set(key, movie)
  }

  const pending = new Map([...uniqueMovies].filter(([key]) => !metadataCache.has(key)))
  const known = await readKnownMetadata(pending)

  const total = uniqueMovies.size
  const isLong = total > LONG_LOAD_MOVIES
  const options = isLong
    ? { signal, maxRetryDelay: RATE_LIMIT_WAIT_MS, waitTurn: createPacer(LONG_LOAD_RATE) }
    : { signal }

  const partial = []
  let done = 0
  let lastProgress = Date.now()
  const reportProgress = () => {
    if (!onProgress || !isLong || Date.now() - lastProgress < PROGRESS_INTERVAL_MS) return
    lastProgress = Date.now()
    onProgress({ ...aggregate([...partial]), progress: { done, total } })
  }

  // Un fallo puntual de red no tumba el resto; auth y abort sí.
  let fatalError = null
  const results = await mapWithConcurrency(
    [...uniqueMovies],
    isLong ? LONG_LOAD_CONCURRENCY : TMDB_CONCURRENCY,
    async ([key, movie]) => {
      if (fatalError) return undefined

      let item
      try {
        if (signal?.aborted) throw signal.reason
        item = await fetchOne(movie, known.get(key), options)
      } catch (error) {
        if (error.code === "TMDB_AUTH" || error.name === "AbortError") {
          fatalError = error
          throw error
        }
      }
      partial.push(item)
      done += 1
      reportProgress()
      return item
    },
  )

  const { matched, ...metadata } = aggregate(results)
  const unmatched = [...uniqueMovies.values()].filter((_, i) => results[i] === null)

  return {
    ...metadata,
    coverage: {
      total,
      matched,
      failed: total - matched - unmatched.length,
      unmatched: unmatched.map(({ title, year }) => ({ title, year })),
    },
  }
}
