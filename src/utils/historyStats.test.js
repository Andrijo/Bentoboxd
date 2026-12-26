import { describe, expect, it } from "vitest"
import { computeHistoryStats } from "./historyStats.js"
import { watchedIn, watchedYears } from "./watchedYears.js"

const movie = (title, watchedDate, extra = {}) => ({
  title,
  year: "2000",
  watchedDate,
  rating: null,
  liked: false,
  ...extra,
})

const HISTORY = [
  movie("F", "2024-03-01", { rating: 4, tags: ["cine"] }),
  movie("E", "2024-02-29", { rating: 5, tags: ["cine", "imax"] }),
  movie("D", "2024-02-28", { rating: 5, liked: true }),
  movie("C", "2020-01-02", { rating: 2 }),
  movie("F", "2020-01-01", { rating: 5 }),
  movie("A", "2019-12-31"),
  movie("Sin fecha", null),
]

describe("computeHistoryStats", () => {
  it("encuentra la racha más larga; en empate, la más reciente", () => {
    expect(computeHistoryStats(HISTORY).streak).toEqual({
      days: 3,
      from: "2024-02-28",
      to: "2024-03-01",
    })
  })

  it("cuenta un día una sola vez", () => {
    const sameDay = [movie("A", "2024-01-01"), movie("B", "2024-01-01")]
    expect(computeHistoryStats(sameDay).streak.days).toBe(1)
  })

  it("da la primera película, las etiquetas y las mejores sin repetir", () => {
    const { first, tags, best } = computeHistoryStats(HISTORY)

    expect(first.title).toBe("A")
    expect(tags).toEqual([
      ["cine", 2],
      ["imax", 1],
    ])
    // F bajó de 5 a 4 al volver a verla: cuenta la nota actual.
    expect(best.map(({ title }) => title)).toEqual(["D", "E", "F", "C"])
  })

  it("aguanta un historial sin fechas", () => {
    expect(computeHistoryStats([movie("A", null)])).toEqual({
      streak: null,
      first: null,
      tags: [],
      best: [],
    })
  })
})

describe("años de vista", () => {
  it("los lista de más reciente a más antiguo y filtra por uno", () => {
    expect(watchedYears(HISTORY)).toEqual(["2024", "2020", "2019"])
    expect(watchedIn(HISTORY, "2020")).toHaveLength(2)
    expect(watchedIn(HISTORY, "")).toBe(HISTORY)
  })
})
