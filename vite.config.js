import { defineConfig, loadEnv } from "vite"
import babel from "@rolldown/plugin-babel"
import react, { reactCompilerPreset } from "@vitejs/plugin-react"
import { buildTmdbUpstreamUrl } from "./api/_lib/tmdbUpstream.js"
import { resolveAvailability } from "./api/_lib/availability.js"
import { resolveLeaving } from "./api/_lib/leaving.js"
import { resolveShortLink } from "./api/_lib/shortLink.js"
import { fetchWatchlistPage } from "./api/_lib/watchlistPage.js"
import { serviceWorker } from "./pwa/serviceWorkerPlugin.js"

const TMDB_PROXY_PREFIX = "/api/tmdb"

function sendJson(res, { status, body }) {
  res.statusCode = status
  res.setHeader("Content-Type", "application/json")
  res.end(JSON.stringify(body))
}

async function readJson(req) {
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"))
  } catch {
    return null
  }
}

export default defineConfig(({ mode }) => {
  // Prefijo "" carga todas las variables, pero solo aquí (Node): no llegan al
  // cliente. La key de TMDB se queda en el servidor de desarrollo.
  const env = loadEnv(mode, process.cwd(), "")

  const toUpstream = (path) => {
    const url = new URL(path, "http://localhost")
    return buildTmdbUpstreamUrl(
      url.pathname.slice(TMDB_PROXY_PREFIX.length),
      url.searchParams,
      env.TMDB_API_KEY || "",
    )
  }

  // Corre antes que el proxy: rechaza con 400, como api/tmdb.js, lo que no
  // está permitido (si no, TMDB respondería 401 y parecería un error de key).
  const rejectDisallowedTmdb = {
    name: "reject-disallowed-tmdb",
    configureServer(server) {
      server.middlewares.use(TMDB_PROXY_PREFIX, (req, res, next) => {
        if (toUpstream(req.originalUrl)) return next()
        res.statusCode = 400
        res.setHeader("Content-Type", "application/json")
        res.end(JSON.stringify({ error: "Ruta o parámetros no permitidos" }))
      })
    },
  }

  // La cuota gratuita es corta: una consulta por sesión de desarrollo.
  let leaving = null

  const serveApi = {
    name: "serve-api",
    configureServer(server) {
      server.middlewares.use("/api/watchlist", async (req, res) => {
        const { searchParams } = new URL(req.originalUrl, "http://localhost")
        sendJson(res, await fetchWatchlistPage(Object.fromEntries(searchParams)))
      })
      server.middlewares.use("/api/resolve", async (req, res) => {
        const { searchParams } = new URL(req.originalUrl, "http://localhost")
        sendJson(res, await resolveShortLink(Object.fromEntries(searchParams)))
      })
      server.middlewares.use("/api/leaving", async (_req, res) => {
        leaving ??= resolveLeaving(env.STREAMING_AVAILABILITY_API_KEY)
        sendJson(res, await leaving)
      })
      server.middlewares.use("/api/availability", async (req, res) => {
        const payload = await readJson(req)
        sendJson(res, await resolveAvailability(payload, env.TMDB_API_KEY))
      })
    },
  }

  return {
    plugins: [
      react(),
      babel({ presets: [reactCompilerPreset()] }),
      rejectDisallowedTmdb,
      serveApi,
      serviceWorker(),
    ],
    server: {
      proxy: {
        "/rss-proxy": {
          target: "https://letterboxd.com",
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/rss-proxy/, ""),
        },
        // Imita a api/tmdb.js: misma validación y key añadida en el servidor.
        [TMDB_PROXY_PREFIX]: {
          target: "https://api.themoviedb.org",
          changeOrigin: true,
          rewrite: (path) => {
            const upstream = toUpstream(path)
            return upstream.pathname + upstream.search
          },
        },
      },
    },
  }
})
