import { useRef, useState } from "react"
import { loadFeed } from "../services/letterboxdFeed.js"
import { useMessages } from "../i18n/index.js"

/** `scope`: "feed", "accumulated" (feed más visitas anteriores) o "export". */
const NO_PROFILE = { username: null, movies: [], scope: "feed", reviewCount: null }

export function useLetterboxdFeed() {
  const t = useMessages()
  const [profile, setProfile] = useState(NO_PROFILE)
  const [loading, setLoading] = useState(false)
  const [describeError, setDescribeError] = useState(null)
  const [canRetry, setCanRetry] = useState(false)
  const controllerRef = useRef(null)

  /** Devuelve `{ username, movies }`, o null si falló o fue reemplazada. */
  const fetchMovies = async (url) => {
    if (!url?.trim()) return null

    // Solo la última búsqueda puede escribir en el estado.
    controllerRef.current?.abort()
    const controller = new AbortController()
    controllerRef.current = controller

    setLoading(true)
    setDescribeError(null)

    const result = await loadFeed(url, controller.signal)
    if (controllerRef.current !== controller) return null

    setLoading(false)
    if (result.describeError) {
      setDescribeError(() => result.describeError)
      setCanRetry(result.retryable)
      return null
    }

    // Lo anterior sigue en pantalla hasta tener un feed válido que lo reemplace.
    setProfile({ ...NO_PROFILE, ...result })
    return result
  }

  const cancelFeed = () => {
    controllerRef.current?.abort()
    controllerRef.current = null
    setLoading(false)
  }

  const resetFeed = () => {
    cancelFeed()
    setProfile(NO_PROFILE)
    setDescribeError(null)
  }

  /** Muestra un export ya leído en lugar de un feed. */
  const openImport = (imported) => {
    cancelFeed()
    setProfile({ ...imported, scope: "export" })
    setDescribeError(null)
  }

  const error = describeError ? describeError(t) : null

  return {
    ...profile,
    loading,
    error,
    canRetry,
    fetchMovies,
    cancelFeed,
    resetFeed,
    openImport,
  }
}
