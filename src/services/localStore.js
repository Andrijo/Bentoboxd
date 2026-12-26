// Almacén persistente sobre IndexedDB. Es solo un atajo: si no está disponible
// (modo privado, cuota llena, tests) lee vacío y descarta lo que se guarda.

const DB_NAME = "bentoboxd"
const DB_VERSION = 1

/** Un almacén por tipo de dato, todos de clave → valor. */
export const STORES = {
  /** "título::año" → `{ tmdbId, savedAt }`. */
  matches: "matches",
  /** ID de TMDB → `{ details, savedAt }`. */
  details: "details",
  /** Usuario → entradas del feed acumuladas. */
  feeds: "feeds",
  /** Export importado. */
  imports: "imports",
}

/** @type {Promise<IDBDatabase> | null} */
let connection = null

function openDatabase() {
  connection ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      for (const name of Object.values(STORES)) request.result.createObjectStore(name)
    }
    request.onsuccess = () => {
      const db = request.result
      // Deja que otra pestaña actualice o borre la base.
      db.onversionchange = () => {
        db.close()
        connection = null
      }
      resolve(db)
    }
    request.onerror = () => reject(request.error)
  })
  return connection
}

/**
 * Ejecuta `work` en una transacción y espera a que se confirme.
 * @template T
 * @param {string} store
 * @param {IDBTransactionMode} mode
 * @param {(objectStore: IDBObjectStore) => T} work
 * @returns {Promise<T | null>} Null si el almacén no está disponible.
 */
async function transact(store, mode, work) {
  if (typeof indexedDB === "undefined") return null
  try {
    const db = await openDatabase()
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction(store, mode)
      const result = work(transaction.objectStore(store))
      transaction.oncomplete = () => resolve(result)
      transaction.onabort = () => reject(transaction.error)
    })
  } catch {
    connection = null
    return null
  }
}

/** Valores guardados de `keys`; los que faltan no aparecen. */
export async function readMany(store, keys) {
  const found = new Map()
  await transact(store, "readonly", (objectStore) => {
    for (const key of keys) {
      const request = objectStore.get(key)
      request.onsuccess = () => {
        if (request.result !== undefined) found.set(key, request.result)
      }
    }
  })
  return found
}

export async function readOne(store, key) {
  return (await readMany(store, [key])).get(key) ?? null
}

/** Devuelve si se pudo guardar. */
export async function writeOne(store, key, value) {
  return Boolean(
    await transact(store, "readwrite", (objectStore) => {
      objectStore.put(value, key)
      return true
    }),
  )
}

export async function removeOne(store, key) {
  await transact(store, "readwrite", (objectStore) => {
    objectStore.delete(key)
  })
}

export async function clearStore(store) {
  await transact(store, "readwrite", (objectStore) => {
    objectStore.clear()
  })
}
