/** Incluye sus variantes, como "Netflix Standard with Ads". */
export function isOnNetflix({ platforms }) {
  return platforms.some((name) => name.startsWith("Netflix"))
}

/** Netflix no tiene API pública: lo más cercano a la ficha es su búsqueda. */
export function netflixSearchUrl(title) {
  return `https://www.netflix.com/search?${new URLSearchParams({ q: title })}`
}
