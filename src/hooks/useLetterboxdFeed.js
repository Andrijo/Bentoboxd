import { useRef, useState } from "react"
import { loadFeed } from "../services/letterboxdFeed.js"
import { useMessages } from "../i18n/index.js"

export function useLetterboxdFeed() {
  const t = useMessages()
  const [movies, setMovies] = useState([])
  const [loading, setLoading] = useState(false)
  const [describeError, setDescribeError] = useState(null)
  const [canRetry, setCanRetry] = useState(false)
  const [username, setUsername] = useState(null)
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
    setUsername(result.username)
    setMovies(result.movies)
    return result
  }

  const cancelFeed = () => {
    controllerRef.current?.abort()
    controllerRef.current = null
    setLoading(false)
  }

  const resetFeed = () => {
    cancelFeed()
    setMovies([])
    setUsername(null)
    setDescribeError(null)
  }

  const error = describeError ? describeError(t) : null

  return {
    movies,
    loading,
    error,
    canRetry,
    username,
    fetchMovies,
    cancelFeed,
    resetFeed,
    setMovies,
  }
}
