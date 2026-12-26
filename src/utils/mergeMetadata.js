/**
 * @typedef {import("../types.js").Movie} Movie
 * @typedef {import("../types.js").MovieMetadata} MovieMetadata
 */

const titleKey = (title, year) => `${title.trim()}::${year == null ? "" : String(year).trim()}`

/**
 * Añade a cada película sus datos de TMDB: por ID si el feed lo trae y, si no,
 * por título y año (o solo por título cuando falta alguno de los años).
 *
 * @param {Movie[]} movies
 * @param {(MovieMetadata | null)[]} results
 * @returns {Movie[]}
 */
export function mergeMetadata(movies, results) {
  const found = results.filter((item) => item !== null && item !== undefined)
  const byId = new Map(found.map((item) => [item.tmdbId, item]))
  const byTitleYear = new Map()
  const byTitle = new Map()
  for (const item of found) {
    byTitleYear.set(titleKey(item.title, item.queryYear), item)
    if (!byTitle.has(item.title)) byTitle.set(item.title, item)
  }

  /** @param {Movie} movie */
  const findMetadata = ({ title, year, tmdbId }) => {
    if (tmdbId) return byId.get(tmdbId)
    if (!year) return byTitle.get(title.trim())
    return byTitleYear.get(titleKey(title, year)) || byTitleYear.get(titleKey(title, null))
  }

  return movies.map((movie) => {
    const item = findMetadata(movie)
    return {
      ...movie,
      // El export no trae pósters.
      poster: movie.poster || item?.poster || null,
      titleEs: item?.titleEs || null,
      platforms: item?.platforms || [],
      genres: item?.genres || [],
      directors: item?.directors || [],
      actors: item?.actors || [],
      countries: item?.countries || [],
      metrics: {
        rating: Number(item?.globalRating) || 0,
        popularity: item?.popularity || 0,
        runtime: item?.runtime || 0,
        year: Number(item?.releaseDate?.slice(0, 4)) || Number(movie.year) || 0,
      },
    }
  })
}
