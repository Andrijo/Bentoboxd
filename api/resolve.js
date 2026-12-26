// Usuario al que lleva un enlace corto de Letterboxd (boxd.it).
// Vercel lo expone en /api/resolve?code=<código>.

import { resolveShortLink } from "./_lib/shortLink.js"
import { createRateLimiter } from "./_lib/rateLimit.js"
import { rejectIfRateLimited, setApiSecurityHeaders } from "./_lib/apiHeaders.js"

const CACHE_SECONDS = 60 * 60 * 24

const rateLimit = createRateLimiter({ limit: 20, windowMs: 60_000 })

export default async function handler(req, res) {
  setApiSecurityHeaders(res)

  if (req.method !== "GET") {
    res.status(405).json({ error: "Método no permitido" })
    return
  }

  if (rejectIfRateLimited(res, rateLimit(req))) return

  const { status, body } = await resolveShortLink(req.query || {})
  res.setHeader(
    "Cache-Control",
    status === 200 ? `public, max-age=0, s-maxage=${CACHE_SECONDS}` : "no-store",
  )
  res.status(status).json(body)
}
