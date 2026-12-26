import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, screen, fireEvent, within } from "@testing-library/react"
import WatchlistPage from "./WatchlistPage.jsx"

const PAGES = {
  1: [
    { slug: "dune", title: "Dune", year: "2021" },
    { slug: "kes", title: "Kes", year: "1969" },
  ],
  2: [
    { slug: "kes", title: "Kes", year: "1969" },
    { slug: "rara", title: "Rara", year: null },
  ],
}
const RESULTS = {
  Dune: {
    status: "found",
    platforms: [{ name: "Netflix", logo: "/n.png" }],
    titleEs: "Duna",
    tmdbId: 1,
  },
  Kes: { status: "found", platforms: [], titleEs: null, tmdbId: 2 },
  Rara: { status: "missing", platforms: [], titleEs: null, tmdbId: null },
}

const json = (data, status = 200) => ({ ok: status < 400, status, json: async () => data })

function stubApi({ watchlist, availability, leaving = [] } = {}) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input, init) => {
      const url = new URL(input, "http://localhost")
      if (url.pathname === "/api/watchlist") {
        const movies = PAGES[url.searchParams.get("page")]
        return watchlist?.() ?? json({ movies, total: 4, lastPage: 2 })
      }
      if (url.pathname === "/api/leaving") return json({ available: true, movies: leaving })
      const { movies } = JSON.parse(init.body)
      return availability?.() ?? json({ results: movies.map(({ title }) => RESULTS[title]) })
    }),
  )
}

const availabilityCalls = () =>
  fetch.mock.calls
    .filter(([url]) => url === "/api/availability")
    .map(([, init]) => JSON.parse(init.body).movies)

const listed = () =>
  within(screen.getByRole("list"))
    .queryAllByRole("link")
    .map((a) => a.textContent)

beforeEach(() => localStorage.clear())
afterEach(() => {
  vi.unstubAllGlobals()
})

describe("WatchlistPage", () => {
  it("reúne todas las páginas y filtra por disponibilidad y plataforma", async () => {
    stubApi()
    render(<WatchlistPage username="ana" profileLoading={false} />)

    expect(await screen.findByText("1 de 3 películas en streaming")).toBeInTheDocument()
    expect(listed()).toEqual([expect.stringContaining("Duna (2021)Netflix"), "Buscar en Netflix"])

    fireEvent.click(screen.getByRole("button", { name: "Sin streaming" }))
    expect(listed()).toEqual([expect.stringContaining("Kes (1969)Sin streaming")])

    fireEvent.click(screen.getByRole("button", { name: "Todas" }))
    expect(screen.getAllByRole("listitem")).toHaveLength(3)
    expect(screen.getByText("No aparece en TMDB")).toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: /Netflix/ }))
    expect(screen.getAllByRole("listitem")).toHaveLength(1)
    expect(screen.getByRole("region", { name: "Películas en Netflix" })).toBeInTheDocument()
  })

  it("en la siguiente visita no vuelve a consultar TMDB", async () => {
    stubApi()
    const { unmount } = render(<WatchlistPage username="ana" profileLoading={false} />)
    await screen.findByText("1 de 3 películas en streaming")
    unmount()
    fetch.mockClear()

    const { container } = render(<WatchlistPage username="ana" profileLoading={false} />)
    await screen.findByText("1 de 3 películas en streaming")

    expect(availabilityCalls()).toEqual([])
    expect(container.querySelector("img").src).toContain("/n.png")
  })

  it("enlaza a la búsqueda de Netflix solo lo que está ahí", async () => {
    stubApi()
    render(<WatchlistPage username="ana" profileLoading={false} />)
    await screen.findByText("1 de 3 películas en streaming")
    fireEvent.click(screen.getByRole("button", { name: "Todas" }))

    const links = screen.getAllByRole("link", { name: /^Buscar en Netflix/ })
    expect(links.map((a) => a.href)).toEqual(["https://www.netflix.com/search?q=Duna"])
  })

  it("pasado un día actualiza con el ID guardado", async () => {
    stubApi()
    const { unmount } = render(<WatchlistPage username="ana" profileLoading={false} />)
    await screen.findByText("1 de 3 películas en streaming")
    unmount()
    fetch.mockClear()
    const now = Date.now()
    vi.spyOn(Date, "now").mockReturnValue(now + 25 * 60 * 60 * 1000)

    render(<WatchlistPage username="ana" profileLoading={false} />)
    await screen.findByText("1 de 3 películas en streaming")
    vi.mocked(Date.now).mockRestore()

    expect(
      availabilityCalls()
        .flat()
        .map(({ title, tmdbId }) => [title, tmdbId]),
    ).toEqual(
      expect.arrayContaining([
        ["Dune", 1],
        ["Kes", 2],
      ]),
    )
  })

  it("espera a que termine de cargar el perfil", () => {
    stubApi()
    render(<WatchlistPage username="ana" profileLoading />)

    expect(fetch.mock.calls.map(([url]) => url)).toEqual(["/api/leaving"])
  })

  it("explica una watchlist inaccesible y permite reintentar", async () => {
    let status = 404
    stubApi({ watchlist: () => (status === 404 ? json({}, 404) : undefined) })
    render(<WatchlistPage username="ana" profileLoading={false} />)

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No encontramos la watchlist de @ana",
    )

    status = 200
    fireEvent.click(screen.getByRole("button", { name: "Reintentar" }))
    expect(await screen.findByText("1 de 3 películas en streaming")).toBeInTheDocument()
  })

  it("avisa de una watchlist vacía", async () => {
    stubApi({ watchlist: () => json({ movies: [], total: 0, lastPage: 1 }) })
    render(<WatchlistPage username="ana" profileLoading={false} />)

    expect(await screen.findByText(/está vacía o no es pública/)).toBeInTheDocument()
  })

  it("no confunde un fallo de TMDB con no tener streaming", async () => {
    stubApi({ availability: () => json({}, 400) })
    render(<WatchlistPage username="ana" profileLoading={false} />)

    expect(await screen.findByRole("alert")).toHaveTextContent("TMDB no respondió para 3 películas")
    fireEvent.click(screen.getByRole("button", { name: "Sin streaming" }))
    expect(screen.getByText("Ninguna película en este grupo.")).toBeInTheDocument()
  })

  it("destaca lo de la watchlist que se va pronto de Netflix", async () => {
    stubApi({
      leaving: [
        { tmdbId: 1, title: "Dune", year: "2021", leavesOn: "2026-01-10", link: null },
        { tmdbId: 9, title: "Otra", year: null, leavesOn: null, link: null },
      ],
    })
    render(<WatchlistPage username="ana" profileLoading={false} />)
    await screen.findByText("1 de 3 películas en streaming")

    const mine = screen.getByRole("list", { name: "De esta watchlist" })
    expect(mine).toHaveTextContent("Dune (2021)Hasta el 10 ene 2026")
    expect(screen.getByText("Se va de Netflix el 10 ene 2026")).toBeInTheDocument()
    expect(screen.getByText("Otras que se van: 1 película")).toBeInTheDocument()
    expect(screen.getByText("Sin fecha confirmada")).toBeInTheDocument()
  })
})
