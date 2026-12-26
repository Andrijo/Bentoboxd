/** `[plataforma, cantidad]` de más a menos películas. */
export function countPlatforms(movies) {
  const counts = new Map()
  for (const name of movies.flatMap((movie) => movie.platforms)) {
    counts.set(name, (counts.get(name) || 0) + 1)
  }
  return [...counts].sort((a, b) => b[1] - a[1])
}

/** Una plataforma elegida manda sobre el grupo ("available", "unavailable" o "all"). */
export function filterWatchlist(movies, { group, platform = null }) {
  if (platform) return movies.filter((movie) => movie.platforms.includes(platform))
  if (group === "available") return movies.filter((movie) => movie.platforms.length > 0)
  if (group === "unavailable") {
    return movies.filter((movie) => movie.status === "found" && movie.platforms.length === 0)
  }
  return movies
}
