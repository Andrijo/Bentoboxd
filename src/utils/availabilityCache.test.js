import { describe, it, expect, beforeEach } from "vitest"
import { readAvailability, saveAvailability } from "./availabilityCache.js"

const HOUR = 60 * 60 * 1000
const film = (slug, status = "found") => ({ slug, status, platforms: ["Netflix"], titleEs: null })

beforeEach(() => localStorage.clear())

describe("availabilityCache", () => {
  it("acumula lotes y logos, sin guardar los fallos", () => {
    saveAvailability([film("dune"), film("kes", "failed")], { Netflix: "/n.png" }, 0)
    saveAvailability([film("up")], { MUBI: "/m.png" }, HOUR)

    const { films, logos } = readAvailability(HOUR)
    expect(Object.keys(films)).toEqual(["dune", "up"])
    expect(logos).toEqual({ Netflix: "/n.png", MUBI: "/m.png" })
  })

  it("descarta lo guardado hace un día o más", () => {
    saveAvailability([film("dune")], {}, 0)

    expect(readAvailability(24 * HOUR).films).toEqual({})
  })

  it("conserva 90 días el ID de TMDB, aunque lo demás caduque", () => {
    saveAvailability([{ ...film("dune"), tmdbId: 7 }], {}, 0)
    saveAvailability([film("up")], {}, 48 * HOUR)

    expect(readAvailability(48 * HOUR).ids).toEqual({ dune: 7 })
    expect(readAvailability(90 * 24 * HOUR).ids).toEqual({})
  })

  it("ignora datos corruptos", () => {
    localStorage.setItem("bentoboxd_availability:v1", "{")

    expect(readAvailability()).toEqual({ films: {}, ids: {}, logos: {} })
  })
})
