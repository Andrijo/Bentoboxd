import { describe, it, expect, vi, afterEach } from "vitest"
import { resolveAvailability } from "./_lib/availability.js"

const json = (data, status = 200) => ({ ok: status < 400, status, json: async () => data })
const NETFLIX = { provider_name: "Netflix", logo_path: "/n.png" }
const details = {
  "watch/providers": { results: { MX: { flatrate: [NETFLIX] }, US: { flatrate: [] } } },
}

/** `respond` recibe la URL de TMDB; devuelve las rutas pedidas. */
function stubTmdb(respond) {
  const paths = []
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url) => {
      paths.push(url.pathname.slice(3))
      return respond(url)
    }),
  )
  return paths
}

afterEach(() => vi.unstubAllGlobals())

describe("resolveAvailability", () => {
  it("busca la película y devuelve su streaming en México", async () => {
    const paths = stubTmdb((url) =>
      url.pathname.endsWith("/search/movie") ? json({ results: [{ id: 7 }] }) : json(details),
    )

    const { status, body } = await resolveAvailability(
      { movies: [{ title: "Dune", year: "2021" }] },
      "k",
    )

    expect(status).toBe(200)
    expect(body.results).toEqual([
      {
        status: "found",
        platforms: [{ name: "Netflix", logo: "https://image.tmdb.org/t/p/w45/n.png" }],
        titleEs: null,
        tmdbId: 7,
      },
    ])
    expect(paths).toEqual(["search/movie", "movie/7"])
  })

  it("con el ID conocido no busca", async () => {
    const paths = stubTmdb(() => json(details))

    await resolveAvailability({ movies: [{ title: "Dune", year: "2021", tmdbId: 7 }] }, "k")

    expect(paths).toEqual(["movie/7"])
  })

  it("distingue lo que no existe de lo que falla, sin tumbar el lote", async () => {
    stubTmdb((url) => {
      const query = url.searchParams.get("query")
      if (query === "Rara") return json({ results: [] })
      return query ? json({ results: [{ id: 1 }] }) : json({}, 400)
    })

    const { body } = await resolveAvailability(
      { movies: [{ title: "Rara" }, { title: "Kes" }] },
      "k",
    )

    expect(body.results.map((r) => r.status)).toEqual(["missing", "failed"])
  })

  it("responde 401 si TMDB rechaza la key o no hay", async () => {
    stubTmdb(() => json({}, 401))
    const payload = { movies: [{ title: "Dune" }] }

    expect((await resolveAvailability(payload, "k")).status).toBe(401)
    expect((await resolveAvailability(payload, "")).status).toBe(401)
  })

  it.each([
    [null],
    [{ movies: [] }],
    [{ movies: Array(31).fill({ title: "x" }) }],
    [{ movies: [{ title: "" }] }],
    [{ movies: [{ title: "x", year: "20x" }] }],
    [{ movies: [{ title: "x", tmdbId: "1/../2" }] }],
  ])("rechaza %o sin llamar a TMDB", async (payload) => {
    const paths = stubTmdb(() => json({}))

    expect((await resolveAvailability(payload, "k")).status).toBe(400)
    expect(paths).toEqual([])
  })
})
