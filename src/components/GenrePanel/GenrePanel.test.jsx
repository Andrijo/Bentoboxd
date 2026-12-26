import { describe, it, expect } from "vitest"
import { render, screen, fireEvent, within } from "@testing-library/react"
import GenrePanel from "./GenrePanel.jsx"

// Una película puede tener varios géneros: las etiquetas suman más que las películas.
const genres = { drama: 27, comedy: 20, adventure: 66 }

function renderPanel() {
  return render(<GenrePanel genres={genres} movieCount={50} loadingGenres={false} />)
}

describe("GenrePanel", () => {
  it("usa las películas como base del porcentaje en la lista", () => {
    renderPanel()

    const list = screen.getByRole("list", { name: "Géneros por frecuencia" })
    const drama = within(list).getByText("Drama").closest("li")

    expect(drama).toHaveTextContent("54%")
  })

  it("da en la dona la misma cifra que en la lista", () => {
    renderPanel()

    fireEvent.click(screen.getByRole("img", { name: /^Drama:/ }))
    expect(screen.getByText("54% de las películas")).toBeInTheDocument()
  })

  it("recuerda el gráfico elegido", () => {
    const { unmount } = renderPanel()
    fireEvent.click(screen.getByRole("button", { name: "Barras" }))
    unmount()

    renderPanel()

    expect(screen.getByRole("button", { name: "Barras" })).toHaveAttribute("aria-pressed", "true")
    localStorage.clear()
  })
})
