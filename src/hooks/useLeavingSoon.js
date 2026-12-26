import { useEffect, useState } from "react"
import { fetchLeaving } from "../services/leaving.js"

/** Películas que se van pronto de Netflix; vacío mientras carga o si no hay datos. */
export function useLeavingSoon() {
  const [movies, setMovies] = useState([])

  useEffect(() => {
    const controller = new AbortController()
    fetchLeaving({ signal: controller.signal }).then((leaving) => {
      if (!controller.signal.aborted) setMovies(leaving)
    })
    return () => controller.abort()
  }, [])

  return movies
}
