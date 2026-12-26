import { Buffer } from "node:buffer"
import { describe, expect, it, vi } from "vitest"
import { createZip } from "../test/zip.js"
import { readZip } from "./zip.js"

const all = () => true

describe("readZip", () => {
  it("lee entradas comprimidas y sin comprimir", async () => {
    const files = { "a.csv": "hola ñ".repeat(500), "b/c.csv": "x" }

    for (const stored of [true, false]) {
      const result = await readZip(new Blob([createZip(files, { stored })]), all)
      expect(Object.fromEntries(result)).toEqual(files)
    }
  })

  it("solo descomprime lo pedido", async () => {
    const zip = new Blob([createZip({ "a.csv": "1", "b.csv": "2" })])
    expect([...(await readZip(zip, (name) => name === "b.csv")).keys()]).toEqual(["b.csv"])
  })

  it("rechaza archivos que no son ZIP, truncados o cifrados", async () => {
    const invalid = { code: "ZIP_INVALID" }
    const zip = createZip({ "a.csv": "contenido" })

    await expect(readZip(new Blob(["no soy un zip"]), all)).rejects.toMatchObject(invalid)
    await expect(readZip(new Blob([zip.subarray(0, 40)]), all)).rejects.toMatchObject(invalid)
    await expect(
      readZip(new Blob([createZip({ "a.csv": "x" }, { flags: 1 })]), all),
    ).rejects.toMatchObject(invalid)

    const corrupt = Buffer.from(zip)
    corrupt.fill(0xff, 35, 40)
    await expect(readZip(new Blob([corrupt]), all)).rejects.toMatchObject(invalid)
  })

  it("detecta un índice que apunta a otra parte del archivo", async () => {
    const zip = createZip({ "a.csv": "contenido" })
    zip.writeUInt32LE(0, 0)
    await expect(readZip(new Blob([zip]), all)).rejects.toMatchObject({ code: "ZIP_INVALID" })
  })

  it("avisa si el navegador no puede descomprimir", async () => {
    vi.stubGlobal("DecompressionStream", undefined)
    await expect(readZip(new Blob([createZip({})]), all)).rejects.toMatchObject({
      code: "ZIP_UNSUPPORTED",
    })
    vi.unstubAllGlobals()
  })
})
