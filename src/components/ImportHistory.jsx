import { useState } from "react"
import { formatMovieCount } from "../utils/formatters.js"
import { useMessages } from "../i18n/index.js"

const EXPORT_URL = "https://letterboxd.com/settings/data/"

/** No lanza. El lector se descarga solo al usarlo. */
async function openExport(file) {
  try {
    const { readExport } = await import("../services/letterboxdExport.js")
    return { profile: await readExport(file) }
  } catch (error) {
    return { errorCode: error.code || "UNREADABLE" }
  }
}

export default function ImportHistory({ savedImport, onImport, onOpenSaved }) {
  const t = useMessages()
  const [reading, setReading] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [errorCode, setErrorCode] = useState(null)

  const handleFile = async (file) => {
    if (!file || reading) return
    setReading(true)
    setErrorCode(null)

    const result = await openExport(file)
    setReading(false)
    if (result.profile) onImport(result.profile)
    else setErrorCode(result.errorCode)
  }

  return (
    <section
      aria-labelledby="rd-import-title"
      className="rd-import"
      data-dragging={dragging ? "" : undefined}
      onDragOver={(e) => {
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setDragging(false)
      }}
      onDrop={(e) => {
        e.preventDefault()
        setDragging(false)
        handleFile(e.dataTransfer.files[0])
      }}
    >
      <h2 id="rd-import-title" className="rd-landing-title">
        {t.importHistory.title}
      </h2>
      <p>{t.importHistory.lead}</p>

      {savedImport && (
        <button type="button" className="rd-btn-solid" onClick={onOpenSaved}>
          {t.importHistory.openSaved(formatMovieCount(savedImport.movies.length))}
        </button>
      )}

      <ol>
        <li>
          {t.importHistory.download}{" "}
          <a href={EXPORT_URL} target="_blank" rel="noopener noreferrer">
            {t.importHistory.exportPage}
            <span className="rd-sr-only"> {t.common.opensInNewTab}</span>
          </a>
          .
        </li>
        <li>{t.importHistory.drop}</li>
      </ol>

      <label className="rd-btn-outline rd-import-picker">
        {reading ? t.importHistory.reading : t.importHistory.choose}
        <input
          type="file"
          accept=".zip,.csv"
          className="rd-sr-only"
          disabled={reading}
          onChange={(e) => {
            handleFile(e.target.files[0])
            // Permite volver a elegir el mismo archivo.
            e.target.value = ""
          }}
        />
      </label>

      {errorCode && (
        <p role="alert" className="rd-import-error">
          {t.importHistory.errors[errorCode]}
        </p>
      )}
      <p className="rd-import-privacy">{t.importHistory.privacy}</p>
    </section>
  )
}
