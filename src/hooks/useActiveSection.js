import { useEffect, useState } from "react"

/** Franja de lectura: bajo el índice fijo y hasta poco antes de media pantalla. */
const READING_BAND = "-90px 0px -55% 0px"

/**
 * ID del título cuya sección se está leyendo. Con dos secciones lado a lado
 * gana la que se eligió en el índice o, si no, la primera.
 *
 * @param {string[]} ids En el orden de la página.
 */
export function useActiveSection(ids) {
  const [visible, setVisible] = useState([])
  const [chosen, setChosen] = useState(null)
  const key = ids.join(" ")

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return undefined

    const inBand = new Set()
    const sections = new Map()
    const observer = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) {
          if (isIntersecting) inBand.add(sections.get(target))
          else inBand.delete(sections.get(target))
        }
        const next = key.split(" ").filter((id) => inBand.has(id))
        // Entre dos secciones se conserva la última marcada.
        if (next.length > 0) setVisible(next)
      },
      { rootMargin: READING_BAND },
    )

    for (const id of key.split(" ")) {
      const title = document.getElementById(id)
      const section = title?.closest("section") || title
      if (!section) continue
      sections.set(section, id)
      observer.observe(section)
    }
    return () => observer.disconnect()
  }, [key])

  return [visible.includes(chosen) ? chosen : visible[0] || null, setChosen]
}
