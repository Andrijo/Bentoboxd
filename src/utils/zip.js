import { codedError } from "../services/http.js"

// Lector mínimo de ZIP: busca el índice al final del archivo y descomprime solo
// lo pedido con DecompressionStream, nativo del navegador.

const END_OF_DIRECTORY = 0x06054b50
const DIRECTORY_ENTRY = 0x02014b50
const LOCAL_HEADER = 0x04034b50
const END_SIZE = 22
const MAX_COMMENT = 0xffff
const STORED = 0
const DEFLATED = 8
const ENCRYPTED_FLAG = 1
/** Tope por archivo descomprimido: frena un ZIP hecho para agotar la memoria. */
const MAX_FILE_BYTES = 100 * 1024 * 1024

const invalidZip = (reason) => codedError(`ZIP inválido: ${reason}`, "ZIP_INVALID")

/** @param {Blob} blob @param {number} start @param {number} [end] */
async function readView(blob, start, end) {
  return new DataView(await blob.slice(start, end).arrayBuffer())
}

function findDirectory(tail) {
  for (let i = tail.byteLength - END_SIZE; i >= 0; i -= 1) {
    if (tail.getUint32(i, true) === END_OF_DIRECTORY) {
      return { size: tail.getUint32(i + 12, true), offset: tail.getUint32(i + 16, true) }
    }
  }
  throw invalidZip("sin índice")
}

function parseDirectory(view) {
  const entries = []
  let position = 0
  while (position + 46 <= view.byteLength) {
    if (view.getUint32(position, true) !== DIRECTORY_ENTRY) break
    const nameLength = view.getUint16(position + 28, true)
    const extraLength = view.getUint16(position + 30, true)
    const commentLength = view.getUint16(position + 32, true)
    entries.push({
      name: new TextDecoder().decode(
        new Uint8Array(view.buffer, view.byteOffset + position + 46, nameLength),
      ),
      encrypted: Boolean(view.getUint16(position + 8, true) & ENCRYPTED_FLAG),
      method: view.getUint16(position + 10, true),
      compressedSize: view.getUint32(position + 20, true),
      headerOffset: view.getUint32(position + 42, true),
    })
    position += 46 + nameLength + extraLength + commentLength
  }
  return entries
}

/** @param {Blob} data */
async function inflate(data) {
  const reader = data.stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader()
  const chunks = []
  let size = 0
  for (let part = await reader.read(); !part.done; part = await reader.read()) {
    size += part.value.byteLength
    if (size > MAX_FILE_BYTES) {
      await reader.cancel()
      throw invalidZip("archivo demasiado grande")
    }
    chunks.push(part.value)
  }
  return new Blob(chunks).text()
}

async function readEntry(blob, { method, encrypted, compressedSize, headerOffset }) {
  if (encrypted || (method !== STORED && method !== DEFLATED)) {
    throw invalidZip("compresión no soportada")
  }

  const header = await readView(blob, headerOffset, headerOffset + 30)
  if (header.byteLength < 30 || header.getUint32(0, true) !== LOCAL_HEADER) {
    throw invalidZip("entrada dañada")
  }
  const start = headerOffset + 30 + header.getUint16(26, true) + header.getUint16(28, true)
  const data = blob.slice(start, start + compressedSize)
  if (method === STORED) return data.text()

  try {
    return await inflate(data)
  } catch (error) {
    throw error.code === "ZIP_INVALID" ? error : invalidZip("datos dañados")
  }
}

/**
 * Texto de los archivos del ZIP cuyo nombre acepta `wanted`.
 *
 * @param {Blob} blob
 * @param {(name: string) => boolean} wanted
 * @returns {Promise<Map<string, string>>}
 */
export async function readZip(blob, wanted) {
  if (typeof DecompressionStream === "undefined") {
    throw codedError("DecompressionStream no disponible", "ZIP_UNSUPPORTED")
  }

  const tail = await readView(blob, Math.max(0, blob.size - END_SIZE - MAX_COMMENT))
  const { size, offset } = findDirectory(tail)
  const entries = parseDirectory(await readView(blob, offset, offset + size))

  const files = new Map()
  for (const entry of entries) {
    if (wanted(entry.name)) files.set(entry.name, await readEntry(blob, entry))
  }
  return files
}
