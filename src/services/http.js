const REQUEST_TIMEOUT_MS = 6000
const MAX_RETRIES = 2
const BASE_BACKOFF_MS = 400
const MAX_RETRY_DELAY_MS = 5000

/** Cubre la ventana de un minuto del límite de los proxies, para cargas largas. */
export const RATE_LIMIT_WAIT_MS = 60_000

/** Error con un `code` que los hooks traducen a un aviso. */
export function codedError(message, code) {
  return Object.assign(new Error(message), { code })
}

function createAbortError() {
  const error = new Error("Aborted")
  error.name = "AbortError"
  return error
}

function createTimeoutError() {
  const error = new Error("El servidor tardó demasiado en responder")
  error.name = "TimeoutError"
  return error
}

export function sleep(ms, signal) {
  if (signal?.aborted) {
    return Promise.reject(signal.reason || createAbortError())
  }

  /** @type {Promise<void>} */
  const pause = new Promise((resolve, reject) => {
    const id = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort)
      resolve()
    }, ms)

    function onAbort() {
      clearTimeout(id)
      reject(signal.reason || createAbortError())
    }

    signal?.addEventListener("abort", onAbort, { once: true })
  })
  return pause
}

/**
 * Hace una petición con timeout propio, combinado con la señal externa.
 * El timeout se limpia siempre para no dejar timers colgando.
 */
async function fetchWithTimeout(url, signal, timeout, init) {
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(createTimeoutError()), timeout)

  const onAbort = () => controller.abort(signal.reason || createAbortError())
  if (signal) {
    if (signal.aborted) onAbort()
    else signal.addEventListener("abort", onAbort, { once: true })
  }

  try {
    return await fetch(url, { ...init, signal: controller.signal })
  } finally {
    clearTimeout(timeoutId)
    signal?.removeEventListener("abort", onAbort)
  }
}

function isRetryableStatus(status) {
  return status === 429 || status >= 500
}

/**
 * Reintenta con backoff exponencial los errores transitorios (429, 5xx,
 * red). Un `Retry-After` se respeta hasta `maxRetryDelay`.
 *
 * @param {string | URL} url
 * @param {import("../types.js").RequestOptions} [options]
 */
export async function fetchWithRetry(
  url,
  { signal, timeout = REQUEST_TIMEOUT_MS, maxRetryDelay = MAX_RETRY_DELAY_MS, init } = {},
) {
  let attempt = 0

  while (true) {
    let res

    try {
      res = await fetchWithTimeout(url, signal, timeout, init)
    } catch (error) {
      // Si el usuario canceló, no reintentes.
      if (signal?.aborted) throw signal.reason || error

      // Un timeout ya consumió el presupuesto de espera: no lo repitas.
      if (error.name === "TimeoutError") throw error

      if (attempt < MAX_RETRIES) {
        await sleep(BASE_BACKOFF_MS * 2 ** attempt, signal)
        attempt += 1
        continue
      }

      throw error
    }

    if (res.ok) return res

    if (!isRetryableStatus(res.status) || attempt >= MAX_RETRIES) {
      return res
    }

    const retryAfterHeader = res.headers?.get?.("Retry-After")
    const retryAfter = retryAfterHeader ? Number(retryAfterHeader) : NaN
    const delay = Number.isFinite(retryAfter)
      ? Math.min(retryAfter * 1000, maxRetryDelay)
      : BASE_BACKOFF_MS * 2 ** attempt

    await sleep(delay, signal)
    attempt += 1
  }
}

/**
 * Reparte las peticiones de una carga larga para no topar con el límite del
 * proxy. Devuelve una función que espera su turno.
 * @param {number} perSecond
 */
export function createPacer(perSecond) {
  const interval = 1000 / perSecond
  let nextTurn = 0

  /** @param {AbortSignal} [signal] */
  return async function waitTurn(signal) {
    const now = Date.now()
    const turn = Math.max(now, nextTurn)
    nextTurn = turn + interval
    if (turn > now) await sleep(turn - now, signal)
  }
}

/** Ejecuta `mapper` sobre `items` con un máximo de `limit` en paralelo. */
export async function mapWithConcurrency(items, limit, mapper) {
  const results = new Array(items.length)
  let nextIndex = 0

  async function worker() {
    while (true) {
      const index = nextIndex
      nextIndex += 1
      if (index >= items.length) return
      results[index] = await mapper(items[index])
    }
  }

  const workers = Array.from({ length: Math.min(limit, items.length) }, () => worker())

  await Promise.all(workers)
  return results
}
