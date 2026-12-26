import { accumulateHistory } from "./feedHistory.js"
import {
  buildRssUrl,
  extractPoster,
  extractRating,
  isValidUsername,
  parseShortLink,
  parseUsername,
  safeFilmLink,
} from "./letterboxd.js"

/** Máximo de películas leídas del feed (el RSS de Letterboxd trae ~50). */
export const FEED_LIMIT = 50

const FEED_TIMEOUT_MS = 15000

const LETTERBOXD_NS = "https://letterboxd.com"
const TMDB_NS = "https://themoviedb.org"

/** Lee un campo `letterboxd:*` del item (con o sin soporte de namespaces). */
function letterboxdField(item, name) {
  return (
    item.getElementsByTagNameNS(LETTERBOXD_NS, name)[0] ||
    item.getElementsByTagName(`letterboxd:${name}`)[0] ||
    null
  )
}

/** ID de TMDB del item, o null si Letterboxd no lo enlaza con ninguna película. */
function tmdbMovieId(item) {
  const node =
    item.getElementsByTagNameNS(TMDB_NS, "movieId")[0] ||
    item.getElementsByTagName("tmdb:movieId")[0]
  return Number(node?.textContent) || null
}

/** `describe` recibe el diccionario: el aviso sigue al idioma aunque cambie después. */
function feedError(describe, retryable = true) {
  return Object.assign(new Error(), { describe, retryable })
}

/** Error que no cambia al repetir la misma búsqueda. */
const permanentError = (describe) => feedError(describe, false)

/** @param {Element} item */
function parseItem(item) {
  const rawTitleNode = item.querySelector("title")?.textContent || ""

  const title = letterboxdField(item, "filmTitle").textContent

  const link = safeFilmLink(item.querySelector("link")?.textContent?.trim()) || "#"
  const description = item.querySelector("description")?.textContent || ""

  const ratingNode = letterboxdField(item, "memberRating")

  let movieRating = ratingNode ? parseFloat(ratingNode.textContent) : null

  if (!movieRating) {
    const starMatch = rawTitleNode.match(/ - ([★½]+)$/)
    if (starMatch) {
      const starsText = starMatch[1]
      const full = (starsText.match(/★/g) || []).length
      const half = starsText.includes("½") ? 0.5 : 0
      movieRating = full + half
    }
  }

  if (!movieRating) {
    movieRating = extractRating(description)
  }

  const yearNode = letterboxdField(item, "filmYear")
  const field = (name) => letterboxdField(item, name)?.textContent?.trim() || null

  return {
    title,
    link,
    poster: extractPoster(description),
    rating: movieRating,
    year: yearNode ? yearNode.textContent : null,
    tmdbId: tmdbMovieId(item),
    watchedDate: field("watchedDate"),
    liked: field("memberLike") === "Yes",
    rewatch: field("rewatch") === "Yes",
  }
}

/** Películas del feed; las listas y otras entradas sin película se ignoran. */
function parseFeed(xmlText) {
  const xml = new DOMParser().parseFromString(xmlText, "text/xml")
  return Array.from(xml.querySelectorAll("item"))
    .filter((item) => letterboxdField(item, "filmTitle")?.textContent)
    .slice(0, FEED_LIMIT)
    .map(parseItem)
}

async function resolveShortLink(code, signal) {
  let res
  try {
    res = await fetch(`/api/resolve?code=${code}`, { signal })
  } catch {
    throw feedError((m) => m.feedErrors.offline)
  }
  if (res.status === 404) throw permanentError((m) => m.feedErrors.shortLink)
  if (res.status === 429) throw feedError((m) => m.feedErrors.rateLimited)
  if (!res.ok) throw feedError((m) => m.feedErrors.upstream)
  return (await res.json()).username
}

async function requestFeed(input, signal) {
  const code = parseShortLink(input)
  const username = code ? await resolveShortLink(code, signal) : parseUsername(input)

  // Evita una petición que el proxy rechazaría de todos modos.
  if (!isValidUsername(username)) throw permanentError((m) => m.feedErrors.invalidUser)

  let res
  try {
    res = await fetch(buildRssUrl(username), { signal })
  } catch {
    throw feedError((m) => m.feedErrors.offline)
  }
  if (res.status === 404) throw permanentError((m) => m.feedErrors.notFound(username))
  if (res.status === 429) throw feedError((m) => m.feedErrors.rateLimited)
  if (!res.ok) throw feedError((m) => m.feedErrors.upstream)

  const movies = parseFeed(await res.text())
  if (movies.length === 0) throw permanentError((m) => m.feedErrors.empty(username))

  const history = await accumulateHistory(username, movies)
  return {
    username,
    movies: history,
    scope: history.length > movies.length ? "accumulated" : "feed",
  }
}

/**
 * Carga el feed de un perfil. No lanza: devuelve `{ username, movies, scope }`
 * o `{ describeError, retryable }`, con el aviso listo para mostrarse.
 *
 * @param {string} input Usuario o URL de perfil.
 * @param {AbortSignal} signal
 */
export async function loadFeed(input, signal) {
  const controller = new AbortController()
  const abort = () => controller.abort()
  signal.addEventListener("abort", abort, { once: true })
  let timedOut = false
  const timeoutId = setTimeout(() => {
    timedOut = true
    abort()
  }, FEED_TIMEOUT_MS)

  try {
    return await requestFeed(input, controller.signal)
  } catch (error) {
    return {
      describeError: timedOut
        ? (m) => m.feedErrors.timeout
        : error.describe || ((m) => error.message || m.feedErrors.unexpected),
      retryable: error.retryable !== false,
    }
  } finally {
    clearTimeout(timeoutId)
    signal.removeEventListener("abort", abort)
  }
}
