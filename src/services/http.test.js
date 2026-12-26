import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { createPacer, fetchWithRetry, sleep } from "./http.js"

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

describe("sleep", () => {
  it("se interrumpe al abortar, antes o durante la espera", async () => {
    const controller = new AbortController()
    const pause = sleep(1000, controller.signal)
    controller.abort()

    await expect(pause).rejects.toMatchObject({ name: "AbortError" })
    await expect(sleep(1000, controller.signal)).rejects.toMatchObject({ name: "AbortError" })
    expect(vi.getTimerCount()).toBe(0)
  })
})

describe("fetchWithRetry", () => {
  it("cancela también la petición en curso", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (_, { signal }) =>
          new Promise((_resolve, reject) => {
            signal.addEventListener("abort", () => reject(signal.reason))
          }),
      ),
    )
    const controller = new AbortController()
    const request = fetchWithRetry("/x", { signal: controller.signal })
    controller.abort()

    await expect(request).rejects.toMatchObject({ name: "AbortError" })
    expect(fetch).toHaveBeenCalledTimes(1)
    vi.unstubAllGlobals()
  })
})

describe("createPacer", () => {
  it("reparte los turnos sin pasar del ritmo pedido", async () => {
    const waitTurn = createPacer(10)
    const turns = []
    for (let i = 0; i < 5; i += 1) waitTurn().then(() => turns.push(i))

    await vi.advanceTimersByTimeAsync(0)
    expect(turns).toEqual([0])
    await vi.advanceTimersByTimeAsync(200)
    expect(turns).toEqual([0, 1, 2])
    await vi.advanceTimersByTimeAsync(200)
    expect(turns).toEqual([0, 1, 2, 3, 4])
  })
})
