import { afterEach, describe, expect, it, vi } from "vitest"
import handler from "./resolve.js"
import { usernameFromLocation } from "./_lib/shortLink.js"

function createRes() {
  const res = { headers: {} }
  res.setHeader = (name, value) => {
    res.headers[name] = value
  }
  res.status = (code) => {
    res.statusCode = code
    return res
  }
  res.json = (body) => {
    res.body = body
    return res
  }
  return res
}

const redirectTo = (location) =>
  vi.fn(async () => new Response(null, { status: 302, headers: { Location: location } }))

async function resolve(code) {
  const res = createRes()
  await handler({ method: "GET", query: { code } }, res)
  return res
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("api/resolve", () => {
  it("devuelve el usuario sin seguir la redirección", async () => {
    vi.stubGlobal("fetch", redirectTo("https://letterboxd.com/ana/"))

    const res = await resolve("aBc1")

    expect(res.statusCode).toBe(200)
    expect(res.body).toEqual({ username: "ana" })
    expect(fetch).toHaveBeenCalledWith(
      "https://boxd.it/aBc1",
      expect.objectContaining({ redirect: "manual" }),
    )
  })

  it("responde 404 si el enlace es de una película o no existe", async () => {
    vi.stubGlobal("fetch", redirectTo("https://letterboxd.com/film/dune/"))
    expect((await resolve("aBc1")).statusCode).toBe(404)

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(null, { status: 404 })),
    )
    expect((await resolve("aBc1")).statusCode).toBe(404)
  })

  it("rechaza códigos inválidos sin consultar nada", async () => {
    vi.stubGlobal("fetch", vi.fn())

    expect((await resolve("../x")).statusCode).toBe(400)
    expect((await resolve(undefined)).statusCode).toBe(400)
    expect(fetch).not.toHaveBeenCalled()
  })

  it("distingue los fallos de Letterboxd", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("red")))
    expect((await resolve("aBc1")).statusCode).toBe(502)
  })
})

describe("usernameFromLocation", () => {
  it("acepta el perfil y lo que cuelga de él", () => {
    expect(usernameFromLocation("https://letterboxd.com/ana/film/dune/")).toBe("ana")
  })

  it("ignora otros sitios, secciones y valores vacíos", () => {
    expect(usernameFromLocation("https://evil.com/ana/")).toBeNull()
    expect(usernameFromLocation("https://letterboxd.com/journal/x/")).toBeNull()
    expect(usernameFromLocation("https://letterboxd.com")).toBeNull()
    expect(usernameFromLocation(null)).toBeNull()
  })
})
