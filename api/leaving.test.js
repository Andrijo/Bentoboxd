import { afterEach, describe, expect, it, vi } from "vitest"
import handler from "./leaving.js"

function createRes() {
  const res = { headers: {} }
  res.setHeader = (name, value) => {
    res.headers[name] = value
  }
  res.status = (code) => {
    res.statusCode = code
    return res
  }
  res.json = (body) => {
    res.body = body
    return res
  }
  return res
}

const page = (changes, shows, rest = {}) => ({
  ok: true,
  status: 200,
  json: async () => ({ changes, shows, hasMore: false, ...rest }),
})

async function call(req = {}) {
  const res = createRes()
  await handler({ method: "GET", query: {}, ...req }, res)
  return res
}

const at = (iso) => Date.parse(iso) / 1000

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe("api/leaving", () => {
  it("sin key avisa que no está disponible y no consulta nada", async () => {
    vi.stubEnv("STREAMING_AVAILABILITY_API_KEY", "")
    vi.stubGlobal("fetch", vi.fn())

    const res = await call()

    expect(res.body).toEqual({ available: false, movies: [] })
    expect(res.headers["Cache-Control"]).toBe("no-store")
    expect(fetch).not.toHaveBeenCalled()
  })

  it("reúne las páginas, ordena por fecha y no filtra la key", async () => {
    vi.stubEnv("STREAMING_AVAILABILITY_API_KEY", "secreta")
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(
          page(
            [
              { showId: "a", link: "https://evil.com/a" },
              // Las 03:00 UTC del 5 siguen siendo el 4 en México.
              {
                showId: "b",
                timestamp: at("2026-02-05T03:00:00Z"),
                link: "https://www.netflix.com/title/2/",
              },
            ],
            {
              a: { title: "Sin fecha", tmdbId: "movie/1", releaseYear: 1999 },
              b: { title: "Tarde", tmdbId: "movie/2", releaseYear: 2001 },
            },
            { hasMore: true, nextCursor: "sig" },
          ),
        )
        .mockResolvedValueOnce(
          page(
            [
              { showId: "c", timestamp: at("2026-01-10T12:00:00Z") },
              { showId: "d", timestamp: at("2026-01-10T12:00:00Z") },
            ],
            { c: { title: "Pronto", tmdbId: "movie/3" }, d: { title: "Serie", tmdbId: "tv/4" } },
          ),
        ),
    )

    const res = await call()

    expect(res.body.movies).toEqual([
      { tmdbId: 3, title: "Pronto", year: null, leavesOn: "2026-01-10", link: null },
      {
        tmdbId: 2,
        title: "Tarde",
        year: "2001",
        leavesOn: "2026-02-04",
        link: "https://www.netflix.com/title/2/",
      },
      { tmdbId: 1, title: "Sin fecha", year: "1999", leavesOn: null, link: null },
    ])
    expect(fetch.mock.calls[1][0]).toContain("cursor=sig")
    expect(fetch.mock.calls[0][1].headers).toEqual({ "X-API-Key": "secreta" })
    expect(JSON.stringify(res)).not.toContain("secreta")
    expect(res.headers["Cache-Control"]).toContain("s-maxage=43200")
  })

  it("rechaza parámetros y no guarda en caché los fallos", async () => {
    vi.stubEnv("STREAMING_AVAILABILITY_API_KEY", "secreta")
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: false, status: 403 })),
    )

    expect((await call({ query: { x: "1" } })).statusCode).toBe(400)
    expect(fetch).not.toHaveBeenCalled()

    const res = await call()
    expect(res.statusCode).toBe(502)
    expect(res.headers["Cache-Control"]).toBe("no-store")
  })
})
