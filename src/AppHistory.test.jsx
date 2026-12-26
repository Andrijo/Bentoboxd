import "fake-indexeddb/auto"
import { File } from "node:buffer"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import App from "./App.jsx"
// La app lo importa al usarlo: con la máquina cargada tardaría más que la espera.
import "./services/letterboxdExport.js"
import { clearStore, STORES } from "./services/localStore.js"
import { fetchMetadataFromTMDB } from "./services/tmdb.js"

vi.mock("./services/tmdb.js", () => ({ fetchMetadataFromTMDB: vi.fn() }))

const DIARY = `Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date
2020-01-02,Alien,1979,https://boxd.it/a,3,,cine,2020-01-01
2024-05-02,Dune,2021,https://boxd.it/b,4.5,,,2024-05-01
`

const feedOf = (ids) =>
  `<rss xmlns:letterboxd="https://letterboxd.com"><channel>${ids
    .map(
      (id) => `<item><title>P${id}</title><link>https://letterboxd.com/ana/film/p${id}/</link>
        <letterboxd:filmTitle>P${id}</letterboxd:filmTitle>
        <letterboxd:watchedDate>2026-01-0${id}</letterboxd:watchedDate></item>`,
    )
    .join("")}</channel></rss>`

const importFile = (text, name) =>
  fireEvent.change(screen.getByLabelText("Elegir archivo"), {
    target: { files: [new File([text], name)] },
  })

beforeEach(async () => {
  window.history.replaceState(null, "", "/")
  localStorage.clear()
  await Promise.all(Object.values(STORES).map(clearStore))
  fetchMetadataFromTMDB.mockResolvedValue({
    genres: {},
    directors: {},
    actors: {},
    countries: {},
    platforms: { counts: {}, logos: {} },
    photos: {},
    rawResults: [],
    coverage: { total: 2, matched: 1, failed: 0, unmatched: [{ title: "Alien", year: 1979 }] },
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("historial importado", () => {
  it("analiza el export, lo recuerda al volver y permite olvidarlo", async () => {
    const { unmount } = render(<App />)
    importFile(DIARY, "diary.csv")

    expect(await screen.findByRole("heading", { name: "Tu historial" })).toBeVisible()
    expect(screen.getByText(/Historial importado · 2 entradas/)).toBeVisible()
    expect(screen.getByText(/Fuente: tu export de Letterboxd/)).toBeVisible()
    expect(screen.getByRole("heading", { name: "HISTORIAL" })).toBeVisible()
    expect(await screen.findByText("Ver 1 película sin emparejar en TMDB")).toBeVisible()
    // El enlace abriría el feed, no este análisis.
    expect(screen.queryByRole("button", { name: "Copiar enlace" })).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Watchlist" })).not.toBeInTheDocument()
    unmount()

    render(<App />)
    fireEvent.click(await screen.findByRole("button", { name: "Abrir tu historial (2 películas)" }))
    fireEvent.click(await screen.findByRole("button", { name: "Olvidar datos importados" }))

    expect(screen.getByRole("heading", { name: "Analiza todo tu historial" })).toBeVisible()
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: /Abrir tu historial/ })).not.toBeInTheDocument(),
    )
  })

  it("explica por qué no sirve un archivo", async () => {
    render(<App />)
    importFile("a,b\n1,2", "otro.csv")

    expect(await screen.findByRole("alert")).toHaveTextContent("no es un export de Letterboxd")
  })
})

describe("historial acumulado", () => {
  it("suma las visitas y se puede borrar", async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal("fetch", fetchMock)
    const serve = (ids) =>
      fetchMock.mockImplementation(async () => ({
        ok: true,
        status: 200,
        text: async () => feedOf(ids),
      }))

    serve([2, 1])
    window.history.replaceState(null, "", "/?user=ana")
    const { unmount } = render(<App />)
    expect(await screen.findByText(/Últimas 2 entradas/)).toBeVisible()
    unmount()

    serve([3, 2])
    render(<App />)
    expect(await screen.findByText(/3 entradas acumuladas/)).toBeVisible()

    fireEvent.click(screen.getByRole("button", { name: "Borrar lo acumulado" }))
    expect(await screen.findByText(/Últimas 2 entradas/)).toBeVisible()
  })
})
