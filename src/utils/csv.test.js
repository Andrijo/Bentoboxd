import { describe, expect, it } from "vitest"
import { parseCsv } from "./csv.js"

describe("parseCsv", () => {
  it("respeta comas, comillas y saltos de línea dentro de un campo", () => {
    const { columns, rows } = parseCsv(
      '\uFEFFName,Review\r\n"Crimen, S.A.","Dijo ""no""\ny se fue"\r\n',
    )

    expect(columns).toEqual(["Name", "Review"])
    expect(rows).toEqual([{ Name: "Crimen, S.A.", Review: 'Dijo "no"\ny se fue' }])
  })

  it("ignora líneas vacías y completa columnas que faltan", () => {
    expect(parseCsv("a,b\n\n1\n").rows).toEqual([{ a: "1", b: "" }])
    expect(parseCsv("")).toEqual({ columns: [], rows: [] })
  })
})
