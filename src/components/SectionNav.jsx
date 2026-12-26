import { useEffect, useRef, useState } from "react"
import { useActiveSection } from "../hooks/useActiveSection.js"
import { useMessages } from "../i18n/index.js"

// En el orden de la página. `tmdb`: solo existe con datos de TMDB; `history`, con
// más historial que el del feed.
const GROUPS = [
  {
    key: "overview",
    sections: [
      { id: "rd-panel-resumen", key: "summary" },
      { id: "rd-panel-evolucion", key: "monthly" },
      { id: "rd-panel-generos", key: "genres", tmdb: true },
      { id: "rd-panel-historial", key: "history", history: true },
    ],
  },
  { key: "movies", sections: [{ id: "rd-section-peliculas", key: "movies" }] },
  {
    key: "tastes",
    sections: [
      { id: "rd-panel-opiniones", key: "opinions", tmdb: true },
      { id: "rd-panel-mejor-calificados", key: "topRated", tmdb: true },
      { id: "rd-panel-paises", key: "countries", tmdb: true },
    ],
  },
  {
    key: "people",
    sections: [
      { id: "rd-panel-directores", key: "directors", tmdb: true },
      { id: "rd-panel-reparto", key: "cast", tmdb: true },
    ],
  },
  { key: "whereToWatch", sections: [{ id: "rd-panel-streaming", key: "streaming", tmdb: true }] },
]

function scrollBehavior() {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"
}

// Botones y no enlaces: el hash de la URL es la página activa (ver useHashRoute).
function goToSection(id) {
  const target = document.getElementById(id)
  if (!target) return

  target.tabIndex = -1
  target.scrollIntoView({ behavior: scrollBehavior() })
  target.focus({ preventScroll: true })
}

/** Lados de la banda con contenido oculto, para insinuarlo con un degradado. */
function hiddenEdges({ scrollLeft, scrollWidth, clientWidth }) {
  return {
    start: scrollLeft > 1,
    end: scrollLeft + clientWidth < scrollWidth - 1,
  }
}

export default function SectionNav({ showTmdbSections, showHistory = false }) {
  const t = useMessages()
  const bandRef = useRef(null)
  const [edges, setEdges] = useState({ start: false, end: false })

  const groups = GROUPS.map((group) => ({
    ...group,
    sections: group.sections.filter(
      ({ tmdb, history }) => (showTmdbSections || !tmdb) && (showHistory || !history),
    ),
  })).filter(({ sections }) => sections.length > 0)
  const [active, setChosen] = useActiveSection(
    groups.flatMap(({ sections }) => sections.map(({ id }) => id)),
  )

  useEffect(() => {
    const band = bandRef.current
    const measure = () => setEdges(hiddenEdges(band))
    measure()
    band.addEventListener("scroll", measure, { passive: true })
    window.addEventListener("resize", measure)
    return () => {
      band.removeEventListener("scroll", measure)
      window.removeEventListener("resize", measure)
    }
  }, [t, showTmdbSections, showHistory])

  // Solo desplaza la banda: scrollIntoView movería también la página.
  useEffect(() => {
    const band = bandRef.current
    const button = band.querySelector("[aria-current]")
    if (!button || !band.scrollTo) return
    const left = button.offsetLeft - (band.clientWidth - button.offsetWidth) / 2
    band.scrollTo({ left, behavior: scrollBehavior() })
  }, [active])

  return (
    <nav aria-label={t.sections.label} className="rd-section-nav">
      <div
        ref={bandRef}
        className="rd-section-band"
        data-more-start={edges.start ? "" : undefined}
        data-more-end={edges.end ? "" : undefined}
      >
        {groups.map(({ key, sections }) => (
          <div key={key} role="group" aria-label={t.sections.groups[key]}>
            {sections.map(({ id, key: section }) => (
              <button
                key={id}
                type="button"
                aria-current={active === id ? "true" : undefined}
                onClick={() => {
                  setChosen(id)
                  goToSection(id)
                }}
              >
                {t.sections[section]}
              </button>
            ))}
          </div>
        ))}
      </div>
    </nav>
  )
}
