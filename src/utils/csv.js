/** Filas de un CSV (RFC 4180): comillas, comas y saltos de línea dentro de un campo. */
function parseRows(text) {
  const rows = []
  let row = []
  let field = ""
  let quoted = false

  const endField = () => {
    row.push(field)
    field = ""
  }
  const endRow = () => {
    endField()
    // Una línea vacía no es una fila.
    if (row.length > 1 || row[0] !== "") rows.push(row)
    row = []
  }

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i]
    if (quoted) {
      if (char !== '"') field += char
      else if (text[i + 1] === '"') {
        field += '"'
        i += 1
      } else quoted = false
    } else if (char === '"') quoted = true
    else if (char === ",") endField()
    else if (char === "\n") endRow()
    else if (char !== "\r") field += char
  }
  if (field !== "" || row.length > 0) endRow()

  return rows
}

/**
 * CSV con cabecera → `{ columns, rows }`, con cada fila como objeto por columna.
 * @param {string} text
 */
export function parseCsv(text) {
  const [header = [], ...rows] = parseRows(text.replace(/^\uFEFF/, ""))
  const columns = header.map((name) => name.trim())
  return {
    columns,
    rows: rows.map((row) => Object.fromEntries(columns.map((name, i) => [name, row[i] ?? ""]))),
  }
}
