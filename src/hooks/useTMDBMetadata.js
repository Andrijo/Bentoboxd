import { useEffect, useReducer, useRef } from "react"
import { fetchMetadataFromTMDB } from "../services/tmdb.js"
import { useMessages } from "../i18n/index.js"

const INITIAL_DATA = {
  genres: {},
  directors: {},
  actors: {},
  countries: {},
  platforms: {},
  photos: {},
  coverage: null,
  rawResults: null,
}

const INITIAL_STATE = {
  data: INITIAL_DATA,
  loading: false,
  failed: false,
  // `{ done, total }` de una carga larga a medias, en curso o en pausa.
  progress: null,
}

const pickData = (metadata) =>
  Object.fromEntries(
    Object.keys(INITIAL_DATA).map((key) => [key, metadata[key] ?? INITIAL_DATA[key]]),
  )

function reducer(state, action) {
  switch (action.type) {
    case "start":
      // Los datos anteriores siguen hasta que lleguen los nuevos.
      return {
        data: { ...state.data, coverage: null },
        loading: true,
        failed: false,
        progress: state.progress,
      }
    case "progress":
      return { ...state, data: pickData(action.partial), progress: action.partial.progress }
    case "pause":
      return { ...state, loading: false }
    case "success":
      return { ...INITIAL_STATE, data: pickData(action.metadata) }
    case "fail":
      return { ...state, loading: false, failed: true, progress: null }
    case "reset":
      return INITIAL_STATE
    default:
      throw new Error(`Acción desconocida: ${action.type}`)
  }
}

/** No lanza: un hook con try/finally queda fuera del React Compiler. */
async function loadMetadata(movies, options) {
  try {
    return { metadata: await fetchMetadataFromTMDB(movies, options) }
  } catch (error) {
    if (error.name !== "AbortError") console.error(error)
    return { metadata: null }
  }
}

export function useTMDBMetadata() {
  const t = useMessages()
  const [{ data, loading, failed, progress }, dispatch] = useReducer(reducer, INITIAL_STATE)
  const controllerRef = useRef(null)

  // Cancela la petición en curso al desmontar.
  useEffect(
    () => () => {
      controllerRef.current?.abort()
      controllerRef.current = null
    },
    [],
  )

  const fetchMetadata = async (movies) => {
    if (!movies?.length) return null

    // Cancela una carga anterior antes de empezar la nueva.
    controllerRef.current?.abort()
    const controller = new AbortController()
    controllerRef.current = controller
    dispatch({ type: "start" })

    const { metadata } = await loadMetadata(movies, {
      signal: controller.signal,
      onProgress: (partial) => {
        if (controllerRef.current === controller) dispatch({ type: "progress", partial })
      },
    })
    // Solo la petición vigente escribe en el estado.
    if (controllerRef.current !== controller) return null
    controllerRef.current = null

    dispatch(metadata ? { type: "success", metadata } : { type: "fail" })
    return metadata
  }

  const stop = (type) => {
    controllerRef.current?.abort()
    controllerRef.current = null
    dispatch({ type })
  }

  return {
    ...data,
    loading,
    progress,
    error: failed ? t.tmdbError : null,
    fetchMetadata,
    /** Detiene la carga y conserva lo que ya llegó; `fetchMetadata` la retoma. */
    pauseMetadata: () => stop("pause"),
    resetMetadata: () => stop("reset"),
  }
}
