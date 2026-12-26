// Service worker: la app abre sin conexión y sin tocar los datos. El plugin de
// al lado escribe estas dos constantes en cada build.
const VERSION = "__VERSION__"
const PRECACHE = ["__PRECACHE__"]

const CACHE_PREFIX = "bentoboxd-"
const CACHE = `${CACHE_PREFIX}${VERSION}`

self.addEventListener("install", (event) => {
  // Sin skipWaiting: la versión nueva espera a que se cierren las pestañas de
  // la anterior, que todavía puede pedir sus propios archivos.
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)))
})

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE)
            .map((key) => caches.delete(key)),
        ),
      ),
  )
})

/** Con conexión siempre la última versión; sin ella, la guardada. */
async function openPage(request) {
  try {
    return await fetch(request)
  } catch {
    return (await caches.match("/")) || Response.error()
  }
}

async function openAsset(request) {
  // Los scripts se piden con Origin: un `Vary: Origin` los haría parecer otros.
  return (await caches.match(request, { ignoreVary: true })) || fetch(request)
}

self.addEventListener("fetch", (event) => {
  const { request } = event
  const url = new URL(request.url)
  // Las API y las imágenes de otros sitios van directo a la red.
  if (request.method !== "GET" || url.origin !== self.location.origin) return

  if (request.mode === "navigate" && url.pathname === "/") {
    event.respondWith(openPage(request))
  } else if (PRECACHE.includes(url.pathname)) {
    event.respondWith(openAsset(request))
  }
})
