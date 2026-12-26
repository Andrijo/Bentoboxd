import { describe, it, expect } from "vitest"
import {
  isValidUsername,
  parseShortLink,
  parseUsername,
  buildRssUrl,
  extractPoster,
  extractRating,
  safeFilmLink,
  safePosterUrl,
} from "./letterboxd.js"

describe("parseShortLink", () => {
  it("extrae el código de un enlace boxd.it", () => {
    expect(parseShortLink("https://boxd.it/aBc1")).toBe("aBc1")
    expect(parseShortLink(" boxd.it/aBc1/ ")).toBe("aBc1")
  })

  it("devuelve null para lo demás", () => {
    expect(parseShortLink("ana")).toBeNull()
    expect(parseShortLink("https://letterboxd.com/ana")).toBeNull()
    expect(parseShortLink("https://boxd.it/../x")).toBeNull()
    expect(parseShortLink(undefined)).toBeNull()
  })
})

describe("parseUsername", () => {
  it("extrae el usuario de una URL completa de Letterboxd", () => {
    expect(parseUsername("https://letterboxd.com/andrijo/")).toBe("andrijo")
  })

  it("extrae el usuario de una URL sin protocolo", () => {
    expect(parseUsername("letterboxd.com/andrijo/rss/")).toBe("andrijo")
  })

  it("quita el prefijo @ de un nombre de usuario", () => {
    expect(parseUsername("@andrijo")).toBe("andrijo")
  })

  it("recorta espacios y devuelve el usuario tal cual", () => {
    expect(parseUsername("  andrijo  ")).toBe("andrijo")
  })

  it("devuelve cadena vacía para entradas vacías o nulas", () => {
    expect(parseUsername("")).toBe("")
    expect(parseUsername(null)).toBe("")
    expect(parseUsername(undefined)).toBe("")
  })
})

describe("buildRssUrl", () => {
  it("usa el proxy de desarrollo cuando no se configura ninguno", () => {
    // En el entorno de test (no PROD) cae en el proxy de Vite.
    expect(buildRssUrl("andrijo", "")).toBe("/rss-proxy/andrijo/rss/")
  })

  it("añade ?user= cuando se configura una URL base", () => {
    expect(buildRssUrl("andrijo", "https://proxy.example/api/rss")).toBe(
      "https://proxy.example/api/rss?user=andrijo",
    )
  })

  it("no duplica la barra final de la base", () => {
    expect(buildRssUrl("andrijo", "https://proxy.example/api/rss/")).toBe(
      "https://proxy.example/api/rss?user=andrijo",
    )
  })

  it("sustituye {user} en modo path-style", () => {
    expect(buildRssUrl("andrijo", "https://proxy.example/{user}/rss/")).toBe(
      "https://proxy.example/andrijo/rss/",
    )
  })

  it("codifica el nombre de usuario", () => {
    expect(buildRssUrl("a b", "https://proxy.example/api/rss")).toBe(
      "https://proxy.example/api/rss?user=a%20b",
    )
  })
})

describe("extractPoster", () => {
  it("obtiene la URL del póster desde el HTML de la descripción", () => {
    const desc = '<p><img src="https://a.ltrbxd.com/poster.jpg" /></p>'
    expect(extractPoster(desc)).toBe("https://a.ltrbxd.com/poster.jpg")
  })

  it("devuelve null si no hay imagen", () => {
    expect(extractPoster("<p>sin imagen</p>")).toBeNull()
    expect(extractPoster(undefined)).toBeNull()
  })

  it("descarta imágenes fuera del CDN de Letterboxd", () => {
    expect(extractPoster('<img src="https://evil.example/x.jpg" />')).toBeNull()
  })
})

describe("safeFilmLink", () => {
  it("acepta enlaces https de letterboxd.com", () => {
    const link = "https://letterboxd.com/user/film/dune/"
    expect(safeFilmLink(link)).toBe(link)
  })

  it("rechaza otros protocolos, dominios y valores inválidos", () => {
    expect(safeFilmLink("javascript:alert(1)")).toBeNull()
    expect(safeFilmLink("http://letterboxd.com/user/film/dune/")).toBeNull()
    expect(safeFilmLink("https://letterboxd.com.evil.example/")).toBeNull()
    expect(safeFilmLink("https://evil.example/letterboxd.com")).toBeNull()
    expect(safeFilmLink("no es una url")).toBeNull()
    expect(safeFilmLink(undefined)).toBeNull()
  })
})

describe("safePosterUrl", () => {
  it("acepta subdominios de ltrbxd.com", () => {
    const url = "https://a.ltrbxd.com/resized/film-poster/1.jpg?v=abc"
    expect(safePosterUrl(url)).toBe(url)
  })

  it("rechaza dominios que solo se parecen", () => {
    expect(safePosterUrl("https://evilltrbxd.com/x.jpg")).toBeNull()
    expect(safePosterUrl("https://ltrbxd.com.evil.example/x.jpg")).toBeNull()
    expect(safePosterUrl("data:image/png;base64,AAAA")).toBeNull()
  })
})

describe("extractRating", () => {
  it("convierte estrellas llenas a número", () => {
    expect(extractRating("Rated: ★★★★")).toBe(4)
  })

  it("suma media estrella", () => {
    expect(extractRating("Rated: ★★★½")).toBe(3.5)
  })

  it("devuelve null cuando no hay calificación", () => {
    expect(extractRating("sin rating")).toBeNull()
    expect(extractRating(undefined)).toBeNull()
  })
})

describe("isValidUsername", () => {
  it("acepta usuarios con letras, números, guiones y guiones bajos", () => {
    expect(isValidUsername("andrijo")).toBe(true)
    expect(isValidUsername("user_name-2")).toBe(true)
  })

  it("rechaza vacíos, espacios, rutas y nombres demasiado largos", () => {
    expect(isValidUsername("")).toBe(false)
    expect(isValidUsername("dos palabras")).toBe(false)
    expect(isValidUsername("../etc")).toBe(false)
    expect(isValidUsername("a".repeat(61))).toBe(false)
  })
})
