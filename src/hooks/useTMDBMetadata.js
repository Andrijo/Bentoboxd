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
}

const INITIAL_STATE = { data: INITIAL_DATA, loading: false, failed: false }

const pickData = (metadata) =>
  Object.fromEntries(
    Object.keys(INITIAL_DATA).map((key) => [key, metadata[key] ?? INITIAL_DATA[key]]),
  )

function reducer(state, action) {
  switch (action.type) {
    case "start":
      // Los datos anteriores siguen hasta que lleguen los nuevos.
      return { data: { ...state.data, coverage: null }, loading: true, failed: false }
    case "success":
      return { data: pickData(action.metadata), loading: false, failed: false }
    case "fail":
      return { ...state, loading: false, failed: true }
    case "reset":
      return INITIAL_STATE
    default:
      throw new Error(`Acción desconocida: ${action.type}`)
  }
}

/** No lanza: un hook con try/finally queda fuera del React Compiler. */
async function loadMetadata(movies, signal) {
  try {
    return { metadata: await fetchMetadataFromTMDB(movies, { signal }) }
  } catch (error) {
    if (error.name !== "AbortError") console.error(error)
    return { metadata: null }
  }
}

export function useTMDBMetadata() {
  const t = useMessages()
  const [{ data, loading, failed }, dispatch] = useReducer(reducer, INITIAL_STATE)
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

    const { metadata } = await loadMetadata(movies, controller.signal)
    // Solo la petición vigente escribe en el estado.
    if (controllerRef.current !== controller) return null
    controllerRef.current = null

    dispatch(metadata ? { type: "success", metadata } : { type: "fail" })
    return metadata
  }

  const resetMetadata = () => {
    controllerRef.current?.abort()
    controllerRef.current = null
    dispatch({ type: "reset" })
  }

  return { ...data, loading, error: failed ? t.tmdbError : null, fetchMetadata, resetMetadata }
}
