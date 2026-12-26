// Películas que se van pronto de Netflix México.
// Vercel la expone en /api/leaving.

import { resolveLeaving } from "./_lib/leaving.js"
import { createRateLimiter } from "./_lib/rateLimit.js"
import { rejectIfRateLimited, setApiSecurityHeaders } from "./_lib/apiHeaders.js"

// La lista cambia poco y la cuota gratuita es corta: responde casi siempre la CDN.
const CACHE_SECONDS = 60 * 60 * 12

const rateLimit = createRateLimiter({ limit: 10, windowMs: 60_000 })

export default async function handler(req, res) {
  setApiSecurityHeaders(res)

  if (req.method !== "GET") {
    res.status(405).json({ error: "Método no permitido" })
    return
  }
  // Cada parámetro distinto se saltaría la caché de la CDN y gastaría cuota.
  if (Object.keys(req.query || {}).length > 0) {
    res.status(400).json({ error: "Parámetros no permitidos" })
    return
  }

  if (rejectIfRateLimited(res, rateLimit(req))) return

  const { status, body } = await resolveLeaving(process.env.STREAMING_AVAILABILITY_API_KEY)
  res.setHeader(
    "Cache-Control",
    status === 200 && body.available
      ? `public, max-age=0, s-maxage=${CACHE_SECONDS}, stale-while-revalidate=${CACHE_SECONDS}`
      : "no-store",
  )
  res.status(status).json(body)
}
