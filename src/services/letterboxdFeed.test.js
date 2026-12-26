import { afterEach, describe, expect, it, vi } from "vitest"
import es from "../i18n/es.js"
import { loadFeed } from "./letterboxdFeed.js"

const { feedErrors } = es

async function failure(input, response) {
  vi.stubGlobal("fetch", vi.fn(response))
  const { describeError, retryable } = await loadFeed(input, new AbortController().signal)
  return [describeError(es), retryable]
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe.each([
  ["perfil", "ana"],
  ["enlace corto", "boxd.it/aBc1"],
])("loadFeed con un %s", (_, input) => {
  it("explica cada fallo que vale la pena reintentar", async () => {
    const offline = async () => {
      throw new TypeError("sin red")
    }
    expect(await failure(input, offline)).toEqual([feedErrors.offline, true])
    expect(await failure(input, async () => ({ ok: false, status: 429 }))).toEqual([
      feedErrors.rateLimited,
      true,
    ])
    expect(await failure(input, async () => ({ ok: false, status: 502 }))).toEqual([
      feedErrors.upstream,
      true,
    ])
  })
})

it("no ofrece reintentar un enlace corto que no es de un perfil", async () => {
  expect(await failure("boxd.it/aBc1", async () => ({ ok: false, status: 404 }))).toEqual([
    feedErrors.shortLink,
    false,
  ])
})
