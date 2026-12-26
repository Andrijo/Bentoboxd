import { describe, it, expect, vi, afterEach } from "vitest"
import { fetchWatchlistPage, parseWatchlistPage } from "./_lib/watchlistPage.js"

const film = (name, slug) =>
  `<div class="react-component" data-item-name="${name}" data-item-slug="${slug}" data-x='{"a":1}'>`

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("parseWatchlistPage", () => {
  it("extrae título, año, slug y última página", () => {
    const html = `<div data-num-entries="595">${film("Azur &amp; Asmar: The Princes&#039; Quest (2006)", "azur-asmar")}
      ${film("Sin fecha", "sin-fecha")}
      <a href="/u/watchlist/page/2/">2</a><a href="/u/watchlist/page/22/">22</a>`

    expect(parseWatchlistPage(html)).toEqual({
      movies: [
        { slug: "azur-asmar", title: "Azur & Asmar: The Princes' Quest", year: "2006" },
        { slug: "sin-fecha", title: "Sin fecha", year: null },
      ],
      total: 595,
      lastPage: 22,
    })
  })

  it("acepta una watchlist vacía", () => {
    expect(parseWatchlistPage("<html></html>")).toEqual({ movies: [], total: 0, lastPage: 1 })
  })
})

describe("fetchWatchlistPage", () => {
  it.each([
    [{ user: "../admin" }],
    [{}],
    [{ user: "andrijo", page: "0" }],
    [{ user: "andrijo", page: "2/../../x" }],
  ])("rechaza %o sin llamar a Letterboxd", async (query) => {
    const fetchMock = vi.fn()
    vi.stubGlobal("fetch", fetchMock)

    expect((await fetchWatchlistPage(query)).status).toBe(400)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it.each([
    [404, 404],
    [403, 502],
    [500, 502],
  ])("traduce un %i de Letterboxd a %i", async (upstream, expected) => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: false, status: upstream })),
    )

    expect((await fetchWatchlistPage({ user: "andrijo" })).status).toBe(expected)
  })
})
