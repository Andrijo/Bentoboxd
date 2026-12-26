import { describe, it, expect, vi, afterEach } from "vitest"
import { renderHook, act } from "@testing-library/react"
import { useLetterboxdFeed } from "./useLetterboxdFeed.js"
import { FEED_LIMIT } from "../services/letterboxdFeed.js"

const RSS = `<?xml version="1.0" encoding="UTF-8"?>
<rss xmlns:letterboxd="https://letterboxd.com" xmlns:tmdb="https://themoviedb.org" version="2.0">
  <channel>
    <item>
      <title>Inception, 2010 - ★★★★½</title>
      <link>https://letterboxd.com/user/film/inception/</link>
      <description><![CDATA[<p><img src="https://a.ltrbxd.com/inception.jpg" /></p><p><strong>Inception</strong><br>rated</p>]]></description>
      <letterboxd:filmTitle>Inception</letterboxd:filmTitle>
      <letterboxd:filmYear>2010</letterboxd:filmYear>
      <letterboxd:memberRating>4.5</letterboxd:memberRating>
      <letterboxd:watchedDate>2024-05-12</letterboxd:watchedDate>
      <letterboxd:rewatch>Yes</letterboxd:rewatch>
      <letterboxd:memberLike>Yes</letterboxd:memberLike>
      <tmdb:movieId>27205</tmdb:movieId>
    </item>
    <item>
      <title>Dune, 2021</title>
      <link>https://letterboxd.com/user/film/dune/</link>
      <description><![CDATA[<p><img src="https://a.ltrbxd.com/dune.jpg" /></p><p><strong>Dune</strong><br>rated</p>]]></description>
      <letterboxd:filmTitle>Dune</letterboxd:filmTitle>
      <letterboxd:filmYear>2021</letterboxd:filmYear>
    </item>
  </channel>
</rss>`

const EMPTY_RSS = `<?xml version="1.0" encoding="UTF-8"?>
<rss xmlns:letterboxd="https://letterboxd.com" version="2.0"><channel></channel></rss>`

function rssWith(title) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss xmlns:letterboxd="https://letterboxd.com" version="2.0">
  <channel>
    <item>
      <title>${title}, 2020</title>
      <link>https://letterboxd.com/user/film/x/</link>
      <description><![CDATA[<p><strong>${title}</strong><br>rated</p>]]></description>
      <letterboxd:filmTitle>${title}</letterboxd:filmTitle>
      <letterboxd:filmYear>2020</letterboxd:filmYear>
    </item>
  </channel>
</rss>`
}

function hangingFetch(_, { signal }) {
  return new Promise((_, reject) => {
    signal.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")))
  })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("useLetterboxdFeed", () => {
  it("parsea el feed y normaliza el usuario", async () => {
    const fetchMock = vi.fn(() => Promise.resolve({ ok: true, text: async () => RSS }))
    vi.stubGlobal("fetch", fetchMock)

    const { result } = renderHook(() => useLetterboxdFeed())

    await act(async () => {
      await result.current.fetchMovies("https://letterboxd.com/user/")
    })

    expect(fetchMock).toHaveBeenCalledWith("/rss-proxy/user/rss/", {
      signal: expect.anything(),
    })
    expect(result.current.username).toBe("user")
    expect(result.current.error).toBeNull()
    expect(result.current.loading).toBe(false)
    expect(result.current.movies).toHaveLength(2)
    expect(result.current.movies[0]).toMatchObject({
      title: "Inception",
      poster: "https://a.ltrbxd.com/inception.jpg",
      rating: 4.5,
      year: "2010",
      watchedDate: "2024-05-12",
      liked: true,
      rewatch: true,
      tmdbId: 27205,
    })
    expect(result.current.movies[1]).toMatchObject({
      title: "Dune",
      tmdbId: null,
      rating: null,
      year: "2021",
      watchedDate: null,
      liked: false,
      rewatch: false,
    })
  })

  it("ignora las listas y limita el feed a FEED_LIMIT películas", async () => {
    const listItem = `<item>
      <title>Mis favoritas</title>
      <link>https://letterboxd.com/user/list/favs/</link>
      <guid isPermaLink="false">letterboxd-list-1</guid>
      <description><![CDATA[<p>Una lista</p>]]></description>
    </item>`
    const filmItem = (n) => `<item>
      <title>Film ${n}, 2020</title>
      <link>https://letterboxd.com/user/film/film-${n}/</link>
      <description><![CDATA[<p><strong>Film ${n}</strong><br>rated</p>]]></description>
      <letterboxd:filmTitle>Film ${n}</letterboxd:filmTitle>
      <letterboxd:filmYear>2020</letterboxd:filmYear>
    </item>`
    const films = Array.from({ length: FEED_LIMIT + 10 }, (_, n) => filmItem(n))
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss xmlns:letterboxd="https://letterboxd.com" version="2.0"><channel>
${listItem}${films.join("")}${listItem}
</channel></rss>`

    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve({ ok: true, text: async () => xml })),
    )

    const { result } = renderHook(() => useLetterboxdFeed())

    await act(async () => {
      await result.current.fetchMovies("user")
    })

    expect(result.current.movies).toHaveLength(FEED_LIMIT)
    expect(result.current.movies[0].title).toBe("Film 0")
    expect(result.current.movies.some((m) => m.title === "Mis favoritas")).toBe(false)
  })

  it("muestra un error si el feed solo trae listas", async () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss xmlns:letterboxd="https://letterboxd.com" version="2.0"><channel>
<item><title>Mis favoritas</title><link>https://letterboxd.com/user/list/favs/</link></item>
</channel></rss>`

    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve({ ok: true, text: async () => xml })),
    )

    const { result } = renderHook(() => useLetterboxdFeed())

    await act(async () => {
      await result.current.fetchMovies("user")
    })

    expect(result.current.error).toMatch(/No se encontraron películas/)
  })

  it("rechaza un usuario inválido sin hacer la petición", async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal("fetch", fetchMock)

    const { result } = renderHook(() => useLetterboxdFeed())

    await act(async () => {
      await result.current.fetchMovies("dos palabras")
    })

    expect(fetchMock).not.toHaveBeenCalled()
    expect(result.current.error).toMatch(/Usuario inválido/)
    expect(result.current.username).toBeNull()
  })

  it("avisa que el usuario no existe cuando el feed responde 404", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve({ ok: false, status: 404 })),
    )

    const { result } = renderHook(() => useLetterboxdFeed())

    await act(async () => {
      await result.current.fetchMovies("user")
    })

    expect(result.current.error).toMatch(/No encontramos a @user/)
    expect(result.current.movies).toEqual([])
  })

  it("avisa que Letterboxd falló cuando el feed responde con otro error", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve({ ok: false, status: 502 })),
    )

    const { result } = renderHook(() => useLetterboxdFeed())

    await act(async () => {
      await result.current.fetchMovies("user")
    })

    expect(result.current.error).toMatch(/Letterboxd no responde/)
  })

  it("avisa de un problema de conexión cuando fetch falla", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.reject(new TypeError("Failed to fetch"))),
    )

    const { result } = renderHook(() => useLetterboxdFeed())

    await act(async () => {
      await result.current.fetchMovies("user")
    })

    expect(result.current.error).toMatch(/Sin conexión/)
  })

  it("expone un error cuando el feed no trae películas", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve({ ok: true, text: async () => EMPTY_RSS })),
    )

    const { result } = renderHook(() => useLetterboxdFeed())

    await act(async () => {
      await result.current.fetchMovies("user")
    })

    expect(result.current.error).toMatch(/No se encontraron películas/)
  })

  it("conserva el perfil cargado si la siguiente búsqueda falla", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce({ ok: true, text: async () => RSS })
        .mockResolvedValueOnce({ ok: false, status: 404 }),
    )

    const { result } = renderHook(() => useLetterboxdFeed())

    await act(async () => {
      await result.current.fetchMovies("user")
    })
    await act(async () => {
      await result.current.fetchMovies("no valido")
    })

    expect(result.current.error).toMatch(/Usuario inválido/)
    expect(result.current.movies).toHaveLength(2)

    await act(async () => {
      await result.current.fetchMovies("otro")
    })

    expect(result.current.error).toMatch(/No encontramos a @otro/)
    expect(result.current.movies).toHaveLength(2)
    expect(result.current.username).toBe("user")
  })

  it("solo permite reintentar los errores que pueden cambiar", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce({ ok: false, status: 404 })
        .mockResolvedValueOnce({ ok: false, status: 502 }),
    )

    const { result } = renderHook(() => useLetterboxdFeed())

    await act(async () => {
      await result.current.fetchMovies("user")
    })
    expect(result.current.canRetry).toBe(false)

    await act(async () => {
      await result.current.fetchMovies("user")
    })
    expect(result.current.canRetry).toBe(true)
  })

  it("agota el tiempo de espera y permite reintentar", async () => {
    vi.useFakeTimers()
    vi.stubGlobal("fetch", vi.fn(hangingFetch))

    const { result } = renderHook(() => useLetterboxdFeed())

    act(() => {
      result.current.fetchMovies("user")
    })
    expect(result.current.loading).toBe(true)

    await act(async () => {
      await vi.advanceTimersByTimeAsync(15000)
    })
    vi.useRealTimers()

    expect(result.current.loading).toBe(false)
    expect(result.current.error).toMatch(/tardó demasiado/)
    expect(result.current.canRetry).toBe(true)
  })

  it("cancelFeed detiene la búsqueda sin mostrar un error", async () => {
    const fetchMock = vi.fn(hangingFetch)
    vi.stubGlobal("fetch", fetchMock)

    const { result } = renderHook(() => useLetterboxdFeed())

    let request
    act(() => {
      request = result.current.fetchMovies("user")
    })
    await act(async () => {
      result.current.cancelFeed()
      await request
    })

    expect(fetchMock.mock.calls[0][1].signal.aborted).toBe(true)
    expect(result.current.loading).toBe(false)
    expect(result.current.error).toBeNull()
  })

  it("resetFeed limpia el estado", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve({ ok: true, text: async () => RSS })),
    )

    const { result } = renderHook(() => useLetterboxdFeed())

    await act(async () => {
      await result.current.fetchMovies("user")
    })
    expect(result.current.movies).toHaveLength(2)

    act(() => {
      result.current.resetFeed()
    })

    expect(result.current.movies).toEqual([])
    expect(result.current.username).toBeNull()
    expect(result.current.error).toBeNull()
  })

  it("ignora la respuesta de una búsqueda anterior", async () => {
    let resolveFirst
    const firstResponse = new Promise((resolve) => {
      resolveFirst = () => resolve({ ok: true, text: async () => rssWith("First Movie") })
    })

    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockImplementationOnce(() => firstResponse)
        .mockImplementationOnce(() =>
          Promise.resolve({
            ok: true,
            text: async () => rssWith("Second Movie"),
          }),
        ),
    )

    const { result } = renderHook(() => useLetterboxdFeed())

    let firstRequest
    act(() => {
      firstRequest = result.current.fetchMovies("first")
    })

    await act(async () => {
      await result.current.fetchMovies("second")
    })

    expect(result.current.movies[0].title).toBe("Second Movie")

    // La primera respuesta llega tarde y no debe pisar la segunda.
    await act(async () => {
      resolveFirst()
      await firstRequest
    })

    expect(result.current.movies[0].title).toBe("Second Movie")
    expect(result.current.loading).toBe(false)
  })
})
