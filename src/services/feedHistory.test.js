import "fake-indexeddb/auto"
import { describe, expect, it, vi } from "vitest"
import { accumulateHistory, forgetHistory, MAX_HISTORY, mergeHistory } from "./feedHistory.js"

const movie = (id, extra = {}) => ({
  title: `P${id}`,
  link: `https://letterboxd.com/ana/film/${id}/`,
  year: "2020",
  watchedDate: "2026-01-01",
  ...extra,
})

describe("mergeHistory", () => {
  it("quita duplicados y prefiere la versión del feed", () => {
    const merged = mergeHistory([movie(3), movie(2, { rating: 5 })], [movie(2), movie(1)])

    expect(merged.map(({ title }) => title)).toEqual(["P3", "P2", "P1"])
    expect(merged[1].rating).toBe(5)
  })

  it("limita lo guardado", () => {
    const saved = Array.from({ length: MAX_HISTORY + 5 }, (_, i) => movie(i))
    expect(mergeHistory([movie("nueva")], saved)).toHaveLength(MAX_HISTORY)
  })
})

describe("accumulateHistory", () => {
  it("acumula entre visitas sin distinguir mayúsculas y se puede borrar", async () => {
    await accumulateHistory("Ana", [movie(1)])
    expect(await accumulateHistory("ana", [movie(2)])).toHaveLength(2)

    await forgetHistory("ANA")
    expect(await accumulateHistory("ana", [movie(3)])).toHaveLength(1)
  })

  it("sin IndexedDB devuelve solo el feed", async () => {
    vi.stubGlobal("indexedDB", undefined)
    expect(await accumulateHistory("ana", [movie(9)])).toEqual([movie(9)])
    vi.unstubAllGlobals()
  })
})
