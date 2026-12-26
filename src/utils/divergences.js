const MIN_DIFF = 0.5
const LIMIT = 3

/**
 * Nota del perfil menos la del público (TMDB), o null si falta alguna.
 * @param {import("../types.js").Movie} movie
 */
export function audienceDiff({ rating, metrics }) {
  return rating && metrics?.rating ? rating - metrics.rating : null
}

/**
 * Películas donde tu calificación más se aleja del promedio de TMDB (0–5).
 * `above`: les diste más que TMDB; `below`: les diste menos. Solo cuentan
 * diferencias de al menos media estrella. `diff` = tu nota − la de TMDB.
 *
 * @param {import("../types.js").Movie[]} movies
 */
export function computeDivergences(movies, { limit = LIMIT, minDiff = MIN_DIFF } = {}) {
  const compared = movies.flatMap((movie) => {
    const diff = audienceDiff(movie)
    return diff === null ? [] : [{ movie, diff }]
  })

  return {
    compared: compared.length,
    above: compared
      .filter((d) => d.diff >= minDiff)
      .sort((a, b) => b.diff - a.diff)
      .slice(0, limit),
    below: compared
      .filter((d) => d.diff <= -minDiff)
      .sort((a, b) => a.diff - b.diff)
      .slice(0, limit),
  }
}
