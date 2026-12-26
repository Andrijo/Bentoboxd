/** @typedef {import("../types.js").Movie} Movie */

/** Años en que se vio algo, del más reciente al más antiguo. @param {Movie[]} movies */
export function watchedYears(movies) {
  const years = movies.flatMap(({ watchedDate }) => watchedDate?.slice(0, 4) || [])
  return [...new Set(years)].sort().reverse()
}

/** Películas vistas en `year`; sin año, todas. @param {Movie[]} movies @param {string} year */
export function watchedIn(movies, year) {
  return year ? movies.filter(({ watchedDate }) => watchedDate?.startsWith(year)) : movies
}
