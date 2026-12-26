import { IDBFactory } from "fake-indexeddb"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

let store

beforeEach(async () => {
  vi.stubGlobal("indexedDB", new IDBFactory())
  // La conexión vive en el módulo: cada test abre la suya.
  vi.resetModules()
  store = await import("./localStore.js")
})

afterEach(() => {
  vi.unstubAllGlobals()
})

const { stringify } = JSON

describe("localStore", () => {
  it("guarda, lee, quita y vacía", async () => {
    const { feeds } = store.STORES
    expect(await store.writeOne(feeds, "a", { n: 1 })).toBe(true)
    await store.writeOne(feeds, "b", { n: 2 })
    expect(stringify([...(await store.readMany(feeds, ["a", "b", "c"]))])).toBe(
      stringify([
        ["a", { n: 1 }],
        ["b", { n: 2 }],
      ]),
    )

    await store.removeOne(feeds, "a")
    expect(await store.readOne(feeds, "a")).toBeNull()
    await store.clearStore(feeds)
    expect(await store.readOne(feeds, "b")).toBeNull()
  })

  it("si el navegador no deja abrir la base, lee vacío y no lanza", async () => {
    vi.stubGlobal("indexedDB", {
      open: () => {
        const request = { error: new Error("bloqueado") }
        queueMicrotask(() => request.onerror())
        return request
      },
    })

    expect(await store.writeOne(store.STORES.feeds, "a", 1)).toBe(false)
    expect(await store.readOne(store.STORES.feeds, "a")).toBeNull()
  })

  it("suelta la base si otra pestaña quiere borrarla y luego la reabre", async () => {
    await store.writeOne(store.STORES.feeds, "a", 1)

    await new Promise((resolve, reject) => {
      const request = indexedDB.deleteDatabase("bentoboxd")
      request.onsuccess = resolve
      request.onblocked = reject
    })

    expect(await store.readOne(store.STORES.feeds, "a")).toBeNull()
    expect(await store.writeOne(store.STORES.feeds, "a", 2)).toBe(true)
  })
})
