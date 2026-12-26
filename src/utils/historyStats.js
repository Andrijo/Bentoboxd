/** @typedef {import("../types.js").Movie} Movie */

const TOP_TAGS = 8
const BEST_MOVIES = 10
const DAY_MS = 24 * 60 * 60 * 1000

const dayNumber = (isoDate) => Date.parse(`${isoDate}T00:00:00Z`) / DAY_MS

/** Más días seguidos viendo algo. Empate: la racha más reciente. */
function longestStreak(dates) {
  /** @type {{ days: number, from: string, to: string } | null} */
  let best = null
  let start = 0

  for (const [i, date] of dates.entries()) {
    if (i > 0 && dayNumber(date) - dayNumber(dates[i - 1]) !== 1) start = i
    const days = i - start + 1
    if (!best || days >= best.days) best = { days, from: dates[start], to: date }
  }

  return best
}

function countTags(movies) {
  const counts = new Map()
  for (const tag of movies.flatMap(({ tags }) => tags || [])) {
    counts.set(tag, (counts.get(tag) || 0) + 1)
  }
  return [...counts].sort((a, b) => b[1] - a[1])
}

/** Una por película: de las vistas otra vez queda la nota más reciente. */
function bestMovies(movies) {
  const byFilm = new Map()
  for (const movie of movies) {
    const key = `${movie.title}::${movie.year}`
    if (movie.rating && !byFilm.has(key)) byFilm.set(key, movie)
  }
  return [...byFilm.values()]
    .sort((a, b) => b.rating - a.rating || Number(b.liked) - Number(a.liked))
    .slice(0, BEST_MOVIES)
}

/**
 * Lo que solo dice algo con más historial que el del feed.
 * @param {Movie[]} movies De la más reciente a la más antigua.
 */
export function computeHistoryStats(movies) {
  const dates = [...new Set(movies.flatMap(({ watchedDate }) => watchedDate || []))].sort()

  return {
    streak: longestStreak(dates),
    first: movies.findLast(({ watchedDate }) => watchedDate && watchedDate === dates[0]) || null,
    tags: countTags(movies).slice(0, TOP_TAGS),
    best: bestMovies(movies),
  }
}
