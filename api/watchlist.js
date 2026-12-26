// Watchlist pública de Letterboxd en JSON.
// Vercel la expone en /api/watchlist?user=<usuario>&page=<n>.

import { fetchWatchlistPage } from "./_lib/watchlistPage.js"
import { createRateLimiter } from "./_lib/rateLimit.js"
import { rejectIfRateLimited, setApiSecurityHeaders } from "./_lib/apiHeaders.js"

const CACHE_SECONDS = 300

// Cada página trae 28 películas: una watchlist larga necesita decenas.
const rateLimit = createRateLimiter({ limit: 120, windowMs: 60_000 })

export default async function handler(req, res) {
  setApiSecurityHeaders(res)

  if (req.method !== "GET") {
    res.status(405).json({ error: "Método no permitido" })
    return
  }

  if (rejectIfRateLimited(res, rateLimit(req))) return

  const { status, body } = await fetchWatchlistPage(req.query || {})
  res.setHeader(
    "Cache-Control",
    status === 200
      ? `public, max-age=0, s-maxage=${CACHE_SECONDS}, stale-while-revalidate=600`
      : "no-store",
  )
  res.status(status).json(body)
}
