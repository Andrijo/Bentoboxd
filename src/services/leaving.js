import { fetchWithRetry } from "./http.js"

/**
 * @typedef {object} LeavingMovie
 * @property {number} tmdbId
 * @property {string} title
 * @property {string | null} year
 * @property {string | null} leavesOn AAAA-MM-DD, o null si aún no hay fecha.
 * @property {string | null} link Ficha en Netflix.
 */

/**
 * Películas que se van pronto de Netflix México, de la más próxima a la más
 * lejana. Es un extra: vacío si el servidor no lo ofrece o si falla.
 *
 * @param {{ signal?: AbortSignal }} [options]
 * @returns {Promise<LeavingMovie[]>}
 */
export async function fetchLeaving({ signal } = {}) {
  try {
    const res = await fetchWithRetry("/api/leaving", { signal })
    return res.ok ? (await res.json()).movies : []
  } catch {
    return []
  }
}
