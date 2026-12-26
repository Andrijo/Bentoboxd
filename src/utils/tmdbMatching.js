// Lo comparten el cliente de TMDB y la función api/availability.js.

/**
 * Título en español: el original si la película es en español y, si no, el de
 * México o el de otro país. Sin traducción devuelve null: `title` de TMDB
 * caería al idioma original, que puede ser ilegible (japonés, coreano…).
 */
export function spanishTitle(details) {
  if (details.original_language === "es") return details.original_title || null

  const spanish = (details.translations?.translations || []).filter(
    (translation) => translation.iso_639_1 === "es" && translation.data?.title,
  )
  const best = spanish.find((translation) => translation.iso_3166_1 === "MX") || spanish[0]
  return best?.data.title || null
}

/**
 * Elige el resultado cuyo estreno se acerca más al año del RSS.
 * Si no hay año o ninguno está a ±1 año, mantiene el primer resultado.
 */
export function pickBestResult(results, year) {
  if (!year) return results[0]

  let best = null
  let bestDiff = Infinity

  for (const result of results) {
    if (!result.release_date) continue
    const releaseYear = Number(result.release_date.slice(0, 4))
    if (!Number.isFinite(releaseYear)) continue

    const diff = Math.abs(releaseYear - year)
    if (diff < bestDiff) {
      best = result
      bestDiff = diff
    }
  }

  return best && bestDiff <= 1 ? best : results[0]
}
