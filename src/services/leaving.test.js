import { afterEach, expect, it, vi } from "vitest"
import { fetchLeaving } from "./leaving.js"

afterEach(() => {
  vi.unstubAllGlobals()
})

it("si el servidor falla o no responde, no hay lista ni error", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ ok: false, status: 400 })),
  )
  expect(await fetchLeaving()).toEqual([])

  const aborted = AbortSignal.abort()
  expect(await fetchLeaving({ signal: aborted })).toEqual([])
})
