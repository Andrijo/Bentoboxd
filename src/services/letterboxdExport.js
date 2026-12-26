import { codedError } from "./http.js"
import { isValidUsername } from "./letterboxd.js"
import { parseCsv } from "../utils/csv.js"
import { readZip } from "../utils/zip.js"

/** @typedef {import("../types.js").Movie} Movie */

const MAX_FILE_BYTES = 200 * 1024 * 1024
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const ZIP_NAME_RE = /^letterboxd-(.+?)-\d{4}-\d{2}-\d{2}/

const FILES = [
  "diary.csv",
  "watched.csv",
  "ratings.csv",
  "reviews.csv",
  "likes/films.csv",
  "profile.csv",
]

const filmKey = (row) => `${row.Name}::${row.Year}`

/** El export enlaza con boxd.it; cualquier otro sitio se cambia por una búsqueda. */
function safeLink(value, title) {
  if (/^https:\/\/(boxd\.it|letterboxd\.com)\//.test(value)) return value
  return `https://letterboxd.com/search/${encodeURIComponent(title)}/`
}

const splitTags = (tags) =>
  (tags || "")
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean)

/**
 * Une los CSV en la misma forma de película que el feed, de la más reciente a
 * la más antigua. Las vistas sin entrada en el diario van al final y sin fecha:
 * su `Date` es cuándo se marcaron, no cuándo se vieron.
 *
 * @param {{ diary?: Record<string, string>[], watched?: Record<string, string>[], ratings?: Record<string, string>[], likes?: Record<string, string>[] }} tables
 * @returns {Movie[]}
 */
export function mergeExport({ diary = [], watched = [], ratings = [], likes = [] }) {
  const ratingByFilm = new Map(ratings.map((row) => [filmKey(row), Number(row.Rating) || null]))
  const liked = new Set(likes.map(filmKey))
  const inDiary = new Set(diary.map(filmKey))

  /** @returns {Movie} */
  const toMovie = (row, watchedDate) => ({
    title: row.Name,
    link: safeLink(row["Letterboxd URI"], row.Name),
    poster: null,
    rating: Number(row.Rating) || ratingByFilm.get(filmKey(row)) || null,
    year: row.Year || null,
    tmdbId: null,
    watchedDate: DATE_RE.test(watchedDate) ? watchedDate : null,
    liked: liked.has(filmKey(row)),
    rewatch: row.Rewatch === "Yes",
    tags: splitTags(row.Tags),
  })

  // El export va de lo más antiguo a lo más reciente.
  const newestFirst = (rows) => rows.filter((row) => row.Name).reverse()
  const entries = newestFirst(diary).map((row) => toMovie(row, row["Watched Date"]))
  const undated = newestFirst(watched)
    .filter((row) => !inDiary.has(filmKey(row)))
    .map((row) => toMovie(row, ""))

  entries.sort((a, b) => (b.watchedDate || "").localeCompare(a.watchedDate || ""))
  return [...entries, ...undated]
}

async function readExportZip(file) {
  // `deleted/` y `orphaned/` repiten nombres: solo valen la raíz del export o
  // la única carpeta que añade quien lo vuelve a comprimir.
  const relativeName = (name) => name.replace(/^letterboxd-[^/]*\//, "")
  const files = await readZip(file, (name) => FILES.includes(relativeName(name)))
  const tables = Object.fromEntries(
    [...files].map(([name, text]) => [relativeName(name), parseCsv(text).rows]),
  )
  if (!tables["diary.csv"] && !tables["watched.csv"]) {
    throw codedError("El ZIP no es un export de Letterboxd", "EXPORT_INVALID")
  }

  const username = tables["profile.csv"]?.[0]?.Username || file.name?.match(ZIP_NAME_RE)?.[1]
  return {
    username: isValidUsername(username) ? username : null,
    movies: mergeExport({
      diary: tables["diary.csv"],
      watched: tables["watched.csv"],
      ratings: tables["ratings.csv"],
      likes: tables["likes/films.csv"],
    }),
    reviewCount: tables["reviews.csv"]?.length ?? null,
    complete: true,
  }
}

async function readExportCsv(file) {
  const { columns, rows } = parseCsv(await file.text())
  // watchlist.csv tiene las mismas columnas que watched.csv, pero nada visto.
  const isExport = ["Name", "Year", "Letterboxd URI"].every((name) => columns.includes(name))
  if (!isExport || /watchlist/i.test(file.name)) {
    throw codedError("El CSV no es diary.csv ni watched.csv", "EXPORT_INVALID")
  }

  const isDiary = columns.includes("Watched Date")
  return {
    username: null,
    movies: mergeExport(isDiary ? { diary: rows } : { watched: rows }),
    reviewCount: columns.includes("Review") ? rows.length : null,
    complete: false,
  }
}

/**
 * Lee el export de Letterboxd (el ZIP completo o un CSV suelto) sin que salga
 * del navegador. Lanza con `code` EXPORT_INVALID, EXPORT_EMPTY, ZIP_INVALID o
 * ZIP_UNSUPPORTED.
 *
 * @param {File} file
 */
export async function readExport(file) {
  if (file.size > MAX_FILE_BYTES) throw codedError("Archivo demasiado grande", "EXPORT_INVALID")

  const isZip = (await file.slice(0, 2).text()) === "PK"
  const profile = await (isZip ? readExportZip(file) : readExportCsv(file))
  if (profile.movies.length === 0) throw codedError("Export sin películas", "EXPORT_EMPTY")
  return profile
}
