// Lee una página de la watchlist pública de Letterboxd y la reduce a JSON.
// La comparten api/watchlist.js y el servidor de desarrollo (vite.config.js).
//
// El RSS no incluye la watchlist, así que se extrae del HTML de la página.

const LETTERBOXD = "https://letterboxd.com"
const USERNAME_RE = /^[A-Za-z0-9_-]{1,60}$/
const PAGE_RE = /^[1-9]\d{0,3}$/
const FILM_TAG_RE = /<div[^>]*\sdata-item-slug="[^"]*"[^>]*>/g
const PAGE_LINK_RE = /\/watchlist\/page\/(\d+)\//g

const NAMED_ENTITIES = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " " }

function decodeEntities(text) {
  return text.replace(/&(?:#x([\da-f]{1,5})|#(\d{1,6})|([a-z]+));/gi, (entity, hex, dec, name) => {
    if (name) return NAMED_ENTITIES[name] ?? entity
    return String.fromCodePoint(hex ? parseInt(hex, 16) : Number(dec))
  })
}

function attribute(tag, name) {
  return tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1] || ""
}

export function parseWatchlistPage(html) {
  const movies = [...html.matchAll(FILM_TAG_RE)]
    .map(([tag]) => {
      const name = decodeEntities(attribute(tag, "data-item-name")).trim()
      const [, title, year] = name.match(/^(.*) \((\d{4})\)$/) || [null, name, null]
      return { slug: attribute(tag, "data-item-slug"), title, year }
    })
    .filter((movie) => movie.slug && movie.title)

  const pages = [...html.matchAll(PAGE_LINK_RE)].map(([, page]) => Number(page))
  const total = Number(html.match(/\sdata-num-entries="(\d+)"/)?.[1]) || movies.length
  return { movies, total, lastPage: Math.max(1, ...pages) }
}

/** Devuelve `{ status, body }` listo para responder, también con errores. */
export async function fetchWatchlistPage({ user, page = "1" }) {
  // Valida la entrada para no convertir el proxy en un open proxy (SSRF).
  if (!USERNAME_RE.test(user ?? "") || !PAGE_RE.test(page)) {
    return { status: 400, body: { error: "Usuario o página inválidos" } }
  }

  try {
    const upstream = await fetch(`${LETTERBOXD}/${user}/watchlist/page/${page}/`, {
      headers: { Accept: "text/html", "User-Agent": "letterboxd-bento (watchlist proxy)" },
      signal: AbortSignal.timeout(8000),
    })

    if (upstream.status === 404) {
      return { status: 404, body: { error: "Watchlist no encontrada en Letterboxd" } }
    }
    if (!upstream.ok) {
      return { status: 502, body: { error: "Letterboxd respondió con un error" } }
    }
    return { status: 200, body: parseWatchlistPage(await upstream.text()) }
  } catch {
    return { status: 502, body: { error: "No se pudo contactar con Letterboxd" } }
  }
}
