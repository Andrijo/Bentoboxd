import "fake-indexeddb/auto"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { clearMetadataStore } from "./metadataStore.js"
import { clearMetadataCache, fetchMetadataFromTMDB } from "./tmdb.js"

const jsonResponse = async (data) => ({ ok: true, status: 200, json: async () => data })

const details = (overrides = {}) => ({
  credits: { crew: [{ job: "Director", name: "Christopher Nolan" }], cast: [] },
  "watch/providers": {
    results: { MX: { flatrate: [{ provider_name: "Netflix", logo_path: "/netflix.png" }] } },
  },
  ...overrides,
})

beforeEach(async () => {
  clearMetadataCache()
  await clearMetadataStore()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("datos guardados y cargas largas", () => {
  const isSearch = (url) => url.includes("/search/movie")

  it("no vuelve a pedir lo que ya está en IndexedDB", async () => {
    const fetchMock = vi.fn((url) =>
      isSearch(url)
        ? jsonResponse({ results: [{ id: 27205, title: "Inception" }] })
        : jsonResponse(details({ poster_path: "/p.jpg" })),
    )
    vi.stubGlobal("fetch", fetchMock)

    await fetchMetadataFromTMDB([{ title: "Inception", year: "2010" }])
    expect(fetchMock).toHaveBeenCalledTimes(2)

    // Como al recargar: solo queda lo persistido.
    clearMetadataCache()
    const result = await fetchMetadataFromTMDB([{ title: "Inception", year: "2010" }])

    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(result.rawResults[0]).toMatchObject({
      title: "Inception",
      queryYear: 2010,
      poster: "https://image.tmdb.org/t/p/w342/p.jpg",
    })
    expect(result.platforms.logos.Netflix).toMatch("/netflix.png")
  })

  it("entre homónimas elige la del mismo título y año, y lista las no encontradas", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn((url) => {
        if (!isSearch(url)) return jsonResponse(details())
        expect(url).toContain("language=en-US")
        return jsonResponse({
          results: url.includes("Nada")
            ? []
            : [
                { id: 1, title: "Suspiria: el making of", release_date: "2018-01-01" },
                { id: 2, title: "Suspiria", release_date: "1977-02-01" },
                { id: 3, title: "Suspiria", release_date: "2018-10-11" },
              ],
        })
      }),
    )

    const { rawResults, coverage } = await fetchMetadataFromTMDB([
      { title: "Suspiria", year: "2018" },
      { title: "Suspiria", year: "1977" },
      { title: "Nada", year: "2000" },
    ])

    expect(rawResults.map((item) => item?.tmdbId)).toEqual([3, 2, undefined])
    expect(coverage).toEqual({
      total: 3,
      matched: 2,
      failed: 0,
      unmatched: [{ title: "Nada", year: 2000 }],
    })
  })

  it("publica avances durante la carga", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => jsonResponse(details())),
    )
    let clock = Date.now()
    vi.spyOn(Date, "now").mockImplementation(() => (clock += 600))
    const onProgress = vi.fn()

    await fetchMetadataFromTMDB(
      Array.from({ length: 120 }, (_, i) => ({ title: `P${i}`, tmdbId: i + 1 })),
      { onProgress },
    )
    vi.restoreAllMocks()

    expect(onProgress).toHaveBeenCalled()
    const [partial] = onProgress.mock.calls[0]
    expect(partial.progress.total).toBe(120)
    expect(partial.progress.done).toBe(partial.rawResults.length)
    expect(partial.directors["Christopher Nolan"]).toBe(partial.progress.done)
  })
})
