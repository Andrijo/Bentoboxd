import { readFileSync } from "node:fs"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { renderServiceWorker } from "./serviceWorkerPlugin.js"

const TEMPLATE = readFileSync(new URL("./sw.js", import.meta.url), "utf8")
const FILES = [
  { url: "/index.html", source: "<html>" },
  { url: "/assets/a.js", source: "1" },
]
const ORIGIN = "https://bentoboxd.test"

/** Ejecuta el service worker con un `self` simulado y devuelve sus piezas. */
function start(stored = {}) {
  const listeners = {}
  const cache = { addAll: vi.fn() }
  const caches = {
    open: vi.fn(async () => cache),
    keys: vi.fn(async () => ["bentoboxd-vieja", "de-otra-app"]),
    delete: vi.fn(),
    match: vi.fn(async (request) => stored[request.url || request]),
  }
  const fetch = vi.fn()
  const self = {
    location: { origin: ORIGIN },
    addEventListener: (type, listener) => {
      listeners[type] = listener
    },
  }
  new Function("self", "caches", "fetch", renderServiceWorker(TEMPLATE, FILES))(self, caches, fetch)
  return { listeners, cache, caches, fetch }
}

function request(listeners, path, init = {}) {
  let response
  listeners.fetch({
    request: { method: "GET", mode: "cors", url: new URL(path, ORIGIN).href, ...init },
    respondWith: (value) => {
      response = value
    },
  })
  return response
}

describe("service worker", () => {
  let worker
  beforeEach(() => {
    worker = start({ "/": "página guardada", [`${ORIGIN}/assets/a.js`]: "script guardado" })
  })

  it("guarda la app al instalarse y borra solo sus versiones viejas", async () => {
    const wait = async (type) => {
      let done
      worker.listeners[type]({ waitUntil: (promise) => (done = promise) })
      await done
    }
    await wait("install")
    expect(worker.cache.addAll).toHaveBeenCalledWith(["/", "/assets/a.js"])

    await wait("activate")
    expect(worker.caches.delete.mock.calls).toEqual([["bentoboxd-vieja"]])
  })

  it("abre la página de la red y, sin conexión, la guardada", async () => {
    const navigate = { mode: "navigate" }
    worker.fetch.mockResolvedValueOnce("página nueva")
    expect(await request(worker.listeners, "/?user=ana", navigate)).toBe("página nueva")

    worker.fetch.mockRejectedValueOnce(new TypeError("sin red"))
    expect(await request(worker.listeners, "/?user=ana", navigate)).toBe("página guardada")
  })

  it("sirve lo guardado y no toca las API ni otros sitios", async () => {
    expect(await request(worker.listeners, "/assets/a.js")).toBe("script guardado")
    expect(request(worker.listeners, "/api/rss?user=ana")).toBeUndefined()
    expect(request(worker.listeners, "https://image.tmdb.org/a.jpg")).toBeUndefined()
    expect(worker.fetch).not.toHaveBeenCalled()
  })

  it("cambia de versión si cambia el contenido", () => {
    const other = [FILES[0], { ...FILES[1], source: "2" }]
    expect(renderServiceWorker(TEMPLATE, other)).not.toBe(renderServiceWorker(TEMPLATE, FILES))
  })
})
