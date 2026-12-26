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

/** "Amélie" y "amelie!" son el mismo título. */
const normalizeTitle = (title) =>
  (title || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^\p{L}\p{N}]+/gu, "")

/** ¿El resultado se llama como la película, en su idioma o en el original? */
export function sameTitle(result, title) {
  const wanted = normalizeTitle(title)
  return (
    wanted !== "" && [result.title, result.original_title].some((t) => normalizeTitle(t) === wanted)
  )
}

/** Resultados estrenados a un año o menos de `year`, del más cercano al más lejano. */
function nearYear(results, year) {
  return results
    .map((result) => ({ result, diff: Math.abs(Number(result.release_date?.slice(0, 4)) - year) }))
    .filter(({ result, diff }) => result.release_date && diff <= 1)
    .sort((a, b) => a.diff - b.diff)
    .map(({ result }) => result)
}

/**
 * Elige el resultado que mejor corresponde: entre los estrenados a ±1 año, el
 * del mismo título y, si no hay, el más cercano. Sin año, o si ninguno queda
 * cerca, el primero del mismo título o el primero a secas.
 *
 * @param {any[]} results
 * @param {number | null} year
 * @param {string} [title]
 */
export function pickBestResult(results, year, title = "") {
  const candidates = year ? nearYear(results, year) : []
  const pool = candidates.length > 0 ? candidates : results
  return pool.find((result) => sameTitle(result, title)) || pool[0]
}
