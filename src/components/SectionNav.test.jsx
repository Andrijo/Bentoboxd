import { afterEach, describe, it, expect, vi } from "vitest"
import { act, render, screen, fireEvent, within } from "@testing-library/react"
import SectionNav from "./SectionNav.jsx"

describe("SectionNav", () => {
  it("lleva a la sección y le pasa el foco sin cambiar el hash", () => {
    window.history.replaceState(null, "", "/#quiz")
    render(
      <>
        <SectionNav showTmdbSections />
        <h2 id="rd-panel-generos">TOP GÉNEROS</h2>
      </>,
    )
    const heading = screen.getByRole("heading", { name: "TOP GÉNEROS" })
    heading.scrollIntoView = vi.fn()

    fireEvent.click(screen.getByRole("button", { name: "Géneros" }))

    expect(heading.scrollIntoView).toHaveBeenCalled()
    expect(heading).toHaveFocus()
    expect(window.location.hash).toBe("#quiz")
    window.history.replaceState(null, "", "/")
  })

  it("anima el desplazamiento salvo con movimiento reducido", () => {
    render(
      <>
        <SectionNav showTmdbSections />
        <h2 id="rd-panel-generos">TOP GÉNEROS</h2>
      </>,
    )
    const heading = screen.getByRole("heading", { name: "TOP GÉNEROS" })
    heading.scrollIntoView = vi.fn()
    const button = screen.getByRole("button", { name: "Géneros" })

    fireEvent.click(button)
    expect(heading.scrollIntoView).toHaveBeenLastCalledWith({ behavior: "smooth" })

    vi.stubGlobal("matchMedia", () => ({ matches: true }))
    fireEvent.click(button)
    expect(heading.scrollIntoView).toHaveBeenLastCalledWith({ behavior: "auto" })
    vi.unstubAllGlobals()
  })

  it("solo ofrece lo que existe sin datos de TMDB", () => {
    render(<SectionNav showTmdbSections={false} />)

    expect(screen.getAllByRole("button").map((b) => b.textContent)).toEqual([
      "Resumen",
      "Evolución",
      "Películas",
    ])
  })

  it("agrupa las secciones", () => {
    render(<SectionNav showTmdbSections />)

    const people = screen.getByRole("group", { name: "Personas" })
    expect(within(people).getAllByRole("button")).toHaveLength(2)
    expect(screen.getAllByRole("group")).toHaveLength(5)
  })

  describe("sección activa", () => {
    let notify

    function renderWithSections() {
      vi.stubGlobal(
        "IntersectionObserver",
        class {
          constructor(callback) {
            notify = (entries) => act(() => callback(entries))
          }
          observe() {}
          disconnect() {}
        },
      )
      render(
        <>
          <SectionNav showTmdbSections />
          <h2 id="rd-panel-resumen">RESUMEN</h2>
          <h2 id="rd-panel-generos">TOP GÉNEROS</h2>
        </>,
      )
      const heading = (name) => screen.getByRole("heading", { name })
      heading("TOP GÉNEROS").scrollIntoView = vi.fn()
      return { summary: heading("RESUMEN"), genres: heading("TOP GÉNEROS") }
    }

    const active = () => document.querySelector("[aria-current]")?.textContent

    afterEach(() => {
      vi.unstubAllGlobals()
    })

    it("marca la que se está leyendo", () => {
      const { summary, genres } = renderWithSections()
      expect(active()).toBeUndefined()

      notify([{ target: summary, isIntersecting: true }])
      expect(active()).toBe("Resumen")

      notify([
        { target: summary, isIntersecting: false },
        { target: genres, isIntersecting: true },
      ])
      expect(active()).toBe("Géneros")
    })

    it("entre dos a la vista prefiere la elegida en el índice", () => {
      const { summary, genres } = renderWithSections()
      notify([
        { target: summary, isIntersecting: true },
        { target: genres, isIntersecting: true },
      ])
      expect(active()).toBe("Resumen")

      fireEvent.click(screen.getByRole("button", { name: "Géneros" }))
      expect(active()).toBe("Géneros")
    })
  })
})
