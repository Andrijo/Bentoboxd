import { readOne, removeOne, STORES, writeOne } from "./localStore.js"

/** @typedef {import("../types.js").Movie} Movie */

/** Tope por perfil: unos cuantos años de diario sin llenar el almacenamiento. */
export const MAX_HISTORY = 2000

/** Letterboxd no distingue mayúsculas en el usuario. */
const historyKey = (username) => username.toLowerCase()

const entryKey = ({ link, title, year, watchedDate }) =>
  link && link !== "#" ? link : `${title}::${year}::${watchedDate}`

/**
 * Une las entradas del feed con las guardadas, sin duplicados. Manda el feed:
 * una nota o un me gusta pudieron cambiar desde la última visita.
 *
 * @param {Movie[]} fresh
 * @param {Movie[]} saved
 */
export function mergeHistory(fresh, saved) {
  const entries = new Map(fresh.map((movie) => [entryKey(movie), movie]))
  for (const movie of saved) {
    const key = entryKey(movie)
    if (!entries.has(key)) entries.set(key, movie)
  }
  return [...entries.values()].slice(0, MAX_HISTORY)
}

/**
 * Suma el feed recién leído al historial de este navegador y lo devuelve.
 * @param {string} username
 * @param {Movie[]} fresh
 */
export async function accumulateHistory(username, fresh) {
  const saved = await readOne(STORES.feeds, historyKey(username))
  const movies = mergeHistory(fresh, saved?.movies || [])
  await writeOne(STORES.feeds, historyKey(username), { movies })
  return movies
}

/** @param {string} username */
export function forgetHistory(username) {
  return removeOne(STORES.feeds, historyKey(username))
}
