// Resuelve un enlace corto boxd.it al usuario de Letterboxd al que lleva.
// Lo comparten api/resolve.js y el servidor de desarrollo (vite.config.js).

const CODE_RE = /^[A-Za-z0-9]{1,12}$/
const USERNAME_RE = /^[A-Za-z0-9_-]{1,60}$/
// Secciones del sitio que ocupan el lugar de un usuario en la ruta.
const RESERVED = new Set([
  "about",
  "activity",
  "actor",
  "api-beta",
  "apps",
  "contact",
  "crew",
  "director",
  "film",
  "films",
  "journal",
  "legal",
  "list",
  "lists",
  "members",
  "people",
  "pro",
  "search",
  "settings",
  "studio",
  "welcome",
  "year-in-review",
])

/** Usuario de una URL de perfil o de algo suyo (`/ana/`, `/ana/film/dune/`), o null. */
export function usernameFromLocation(location) {
  let url
  try {
    url = new URL(location)
  } catch {
    return null
  }
  if (!/^(www\.)?letterboxd\.com$/.test(url.hostname)) return null
  const username = url.pathname.split("/")[1]
  return USERNAME_RE.test(username) && !RESERVED.has(username.toLowerCase()) ? username : null
}

/** Devuelve `{ status, body }` listo para responder, también con errores. */
export async function resolveShortLink({ code }) {
  if (!CODE_RE.test(code ?? "")) return { status: 400, body: { error: "Código inválido" } }

  try {
    // Sin seguir la redirección: basta con saber adónde apunta.
    const upstream = await fetch(`https://boxd.it/${code}`, {
      redirect: "manual",
      headers: { "User-Agent": "letterboxd-bento (short link resolver)" },
      signal: AbortSignal.timeout(8000),
    })
    if (upstream.status >= 500) {
      return { status: 502, body: { error: "Letterboxd respondió con un error" } }
    }
    const username = usernameFromLocation(upstream.headers.get("Location"))
    return username
      ? { status: 200, body: { username } }
      : { status: 404, body: { error: "El enlace no lleva a un perfil" } }
  } catch {
    return { status: 502, body: { error: "No se pudo contactar con Letterboxd" } }
  }
}
