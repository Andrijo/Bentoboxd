import { clearStore, readMany, STORES, writeOne } from "./localStore.js"

const DAY_MS = 24 * 60 * 60 * 1000
const MATCH_TTL_MS = 180 * DAY_MS
/** Lo que TMDB no tenía puede aparecer pronto. */
const MISSING_TTL_MS = 14 * DAY_MS
/** Corto por el streaming, que cambia cada semana. */
const DETAILS_TTL_MS = 7 * DAY_MS

const isFresh = ({ savedAt }, ttl) => Date.now() - savedAt < ttl

/**
 * Lo que ya se sabe de cada película, sin pedir nada a TMDB.
 *
 * @param {Map<string, import("../types.js").MovieQuery>} movies Por clave de caché.
 * @returns {Promise<Map<string, { tmdbId: number | null, details: object | null }>>}
 *   `tmdbId` null: TMDB no la tiene. `details` null: falta pedirlos.
 */
export async function readKnownMetadata(movies) {
  const unmatched = [...movies].filter(([, { tmdbId }]) => !tmdbId).map(([key]) => key)
  const matches = await readMany(STORES.matches, unmatched)

  const ids = new Map()
  for (const [key, { tmdbId }] of movies) {
    const match = matches.get(key)
    if (tmdbId) ids.set(key, tmdbId)
    else if (match && isFresh(match, match.tmdbId ? MATCH_TTL_MS : MISSING_TTL_MS)) {
      ids.set(key, match.tmdbId)
    }
  }

  const details = await readMany(STORES.details, new Set([...ids.values()].filter(Boolean)))
  return new Map(
    [...ids].map(([key, tmdbId]) => {
      const saved = details.get(tmdbId)
      return [
        key,
        { tmdbId, details: saved && isFresh(saved, DETAILS_TTL_MS) ? saved.details : null },
      ]
    }),
  )
}

/** @param {string} key @param {number | null} tmdbId */
export function saveMatch(key, tmdbId) {
  return writeOne(STORES.matches, key, { tmdbId, savedAt: Date.now() })
}

/** @param {number} tmdbId @param {object} details */
export function saveDetails(tmdbId, details) {
  return writeOne(STORES.details, tmdbId, { details, savedAt: Date.now() })
}

export async function clearMetadataStore() {
  await Promise.all([clearStore(STORES.matches), clearStore(STORES.details)])
}
