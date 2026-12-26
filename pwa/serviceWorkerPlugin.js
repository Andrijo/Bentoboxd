import { createHash } from "node:crypto"
import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"

const SOURCE = join(import.meta.dirname, "sw.js")

/** Archivos de `dir`, con ruta absoluta de URL, y su contenido. */
function readPublic(dir) {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => {
      const path = join(entry.parentPath, entry.name)
      return { url: path.slice(dir.length).replaceAll("\\", "/"), source: readFileSync(path) }
    })
}

/** Completa la plantilla: la versión cambia si cambia cualquier archivo. */
export function renderServiceWorker(template, files) {
  const hash = createHash("sha256")
  for (const { url, source } of files) hash.update(url).update(source)
  const urls = files.map(({ url }) => (url === "/index.html" ? "/" : url))

  return template
    .replace("__VERSION__", hash.digest("hex").slice(0, 12))
    .replace('["__PRECACHE__"]', JSON.stringify(urls))
}

/** Añade al build `/sw.js`, con la lista de todo lo que la app necesita para abrir. */
export function serviceWorker() {
  let publicDir

  return {
    name: "service-worker",
    apply: "build",
    enforce: "post",
    configResolved(config) {
      publicDir = config.publicDir
    },
    generateBundle: {
      order: "post",
      handler(_, bundle) {
        const built = Object.values(bundle).map((file) => ({
          url: `/${file.fileName}`,
          source: file.type === "chunk" ? file.code : file.source,
        }))
        this.emitFile({
          type: "asset",
          fileName: "sw.js",
          source: renderServiceWorker(readFileSync(SOURCE, "utf8"), [
            ...built,
            ...readPublic(publicDir),
          ]),
        })
      },
    },
  }
}
