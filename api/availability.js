// Streaming en México de un lote de películas de la watchlist.
// Vercel la expone en POST /api/availability con `{ movies: [{ title, year, tmdbId }] }`.

import { resolveAvailability } from "./_lib/availability.js"
import { createRateLimiter } from "./_lib/rateLimit.js"
import { rejectIfRateLimited, setApiSecurityHeaders } from "./_lib/apiHeaders.js"

// Cada lote hace hasta ~90 peticiones a TMDB; al llegar al límite, el cliente espera.
const rateLimit = createRateLimiter({ limit: 60, windowMs: 60_000 })

function readBody(req) {
  try {
    return req.body
  } catch {
    // Vercel lanza al leer un cuerpo que no es JSON válido.
    return null
  }
}

export default async function handler(req, res) {
  setApiSecurityHeaders(res)
  res.setHeader("Cache-Control", "no-store")

  if (req.method !== "POST") {
    res.status(405).json({ error: "Método no permitido" })
    return
  }

  if (rejectIfRateLimited(res, rateLimit(req))) return

  const { status, body } = await resolveAvailability(readBody(req), process.env.TMDB_API_KEY)
  res.status(status).json(body)
}
