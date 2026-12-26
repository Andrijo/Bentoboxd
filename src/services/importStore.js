import { clearMetadataStore } from "./metadataStore.js"
import { readOne, removeOne, STORES, writeOne } from "./localStore.js"

const KEY = "current"

/**
 * @typedef {object} ImportedProfile
 * @property {string | null} username
 * @property {import("../types.js").Movie[]} movies
 * @property {number | null} reviewCount
 */

/** @returns {Promise<ImportedProfile | null>} */
export function readImport() {
  return readOne(STORES.imports, KEY)
}

/** @param {ImportedProfile} profile */
export function saveImport({ username, movies, reviewCount }) {
  return writeOne(STORES.imports, KEY, { username, movies, reviewCount })
}

/** También los datos de TMDB guardados: delatan qué películas había en el export. */
export async function forgetImport() {
  await Promise.all([removeOne(STORES.imports, KEY), clearMetadataStore()])
}
