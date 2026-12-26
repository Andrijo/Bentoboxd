import { afterEach, describe, expect, it, vi } from "vitest"
import { act, renderHook } from "@testing-library/react"
import { usePreference } from "./usePreference.js"

const OPTIONS = ["bento", "timeline"]
const render = (name = "movies") => renderHook(() => usePreference(name, OPTIONS))

afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
})

describe("usePreference", () => {
  it("conserva la elección al volver, sin pisar las demás", () => {
    const { result } = render()
    expect(result.current[0]).toBe("bento")

    act(() => result.current[1]("timeline"))
    expect(result.current[0]).toBe("timeline")

    expect(render().result.current[0]).toBe("timeline")
    expect(render("otra").result.current[0]).toBe("bento")
  })

  it("ignora opciones que ya no existen y datos dañados", () => {
    localStorage.setItem("bentoboxd_views:v1", JSON.stringify({ movies: "terminal" }))
    expect(render().result.current[0]).toBe("bento")

    localStorage.setItem("bentoboxd_views:v1", "{")
    expect(render().result.current[0]).toBe("bento")
  })

  it("funciona sin localStorage", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("bloqueado")
    })
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("bloqueado")
    })
    const { result } = render()

    act(() => result.current[1]("timeline"))

    expect(result.current[0]).toBe("timeline")
  })
})
