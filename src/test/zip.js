import { Buffer } from "node:buffer"
import { deflateRawSync } from "node:zlib"

/** ZIP mínimo con los archivos dados, comprimidos salvo que `stored` sea true. */
export function createZip(files, { stored = false, flags = 0 } = {}) {
  const parts = []
  const directory = []
  let offset = 0

  for (const [name, text] of Object.entries(files)) {
    const nameBytes = Buffer.from(name)
    const raw = Buffer.from(text)
    const data = stored ? raw : deflateRawSync(raw)
    const method = stored ? 0 : 8

    const local = Buffer.alloc(30)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt16LE(method, 8)
    local.writeUInt16LE(nameBytes.length, 26)

    const entry = Buffer.alloc(46)
    entry.writeUInt32LE(0x02014b50, 0)
    entry.writeUInt16LE(flags, 8)
    entry.writeUInt16LE(method, 10)
    entry.writeUInt32LE(data.length, 20)
    entry.writeUInt32LE(raw.length, 24)
    entry.writeUInt16LE(nameBytes.length, 28)
    entry.writeUInt32LE(offset, 42)

    parts.push(local, nameBytes, data)
    directory.push(entry, nameBytes)
    offset += 30 + nameBytes.length + data.length
  }

  const index = Buffer.concat(directory)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt32LE(index.length, 12)
  end.writeUInt32LE(offset, 16)
  return Buffer.concat([...parts, index, end])
}
