/**
 * Formas de datos compartidas por utils y services (ver `npm run typecheck`).
 *
 * @typedef {object} MovieMetrics
 * @property {number} rating Nota del público en TMDB, de 0 a 5.
 * @property {number} popularity
 * @property {number} runtime Minutos.
 * @property {number} year
 *
 * @typedef {object} Movie
 * @property {string} title
 * @property {string} link
 * @property {string | null} [poster]
 * @property {number | null} rating De 0.5 a 5, o null sin calificar.
 * @property {string | null} year Año de estreno.
 * @property {number | null} [tmdbId]
 * @property {string | null} watchedDate AAAA-MM-DD.
 * @property {boolean} liked
 * @property {boolean} rewatch
 * @property {string[]} [tags] Solo en el export.
 * @property {string[]} [genres]
 * @property {string[]} [directors]
 * @property {string[]} [actors]
 * @property {string[]} [countries]
 * @property {string[]} [platforms]
 * @property {MovieMetrics} [metrics]
 *
 * @typedef {{ title: string, year: number | null, tmdbId: number | null }} MovieQuery
 *
 * @typedef {object} MovieMetadata
 * @property {string} title
 * @property {number | null} queryYear
 * @property {number} tmdbId
 * @property {string | null} titleEs
 * @property {string | null} poster
 * @property {string[]} genres
 * @property {string[]} directors
 * @property {string[]} actors
 * @property {Record<string, string>} photos
 * @property {string[]} countries
 * @property {string[]} platforms
 * @property {string | null} globalRating
 * @property {number} popularity
 * @property {number} runtime
 * @property {string | null} releaseDate
 *
 * @typedef {object} RequestOptions
 * @property {AbortSignal} [signal]
 * @property {number} [timeout]
 * @property {number} [maxRetryDelay]
 * @property {RequestInit} [init]
 */

export {}
