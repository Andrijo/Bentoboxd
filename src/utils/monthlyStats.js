/** Un diario espaciado no debe dejar columnas demasiado angostas para tocarlas. */
export const MAX_MONTHS = 24

/** A partir de aquí se lee mejor por año. */
export const LONG_RANGE_MONTHS = 18

const pad = (month) => String(month).padStart(2, "0")

/** Meses de `first` a `last` ("AAAA-MM"), ambos incluidos. */
function monthRange(first, last) {
  const months = []
  let [year, month] = first.split("-").map(Number)

  for (let key = first; key <= last; key = `${year}-${pad(month)}`) {
    months.push(key)
    month += 1
    if (month > 12) {
      month = 1
      year += 1
    }
  }

  return months
}

/** Años de `first` a `last` ("AAAA"), ambos incluidos. */
function yearRange(first, last) {
  return Array.from({ length: Number(last) - Number(first) + 1 }, (_, i) =>
    String(Number(first) + i),
  )
}

/** Cuenta y nota media por los primeros `keyLength` caracteres de `watchedDate`. */
function computeStats(movies, keyLength, range) {
  const periods = new Map()

  for (const { watchedDate, rating } of movies) {
    if (!watchedDate) continue
    const key = watchedDate.slice(0, keyLength)
    const period = periods.get(key) || { count: 0, ratings: [] }
    period.count += 1
    if (rating) period.ratings.push(rating)
    periods.set(key, period)
  }

  if (periods.size === 0) return []

  const keys = [...periods.keys()].sort()

  return range(keys[0], keys[keys.length - 1])
    .slice(-MAX_MONTHS)
    .map((key) => {
      const { count = 0, ratings = [] } = periods.get(key) || {}
      return {
        key,
        count,
        average: ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : null,
      }
    })
}

/**
 * Películas y nota media de cada mes según `watchedDate`, incluidos los meses
 * sin películas. `average` es null si en ese mes nada tiene calificación.
 *
 * @param {import("../types.js").Movie[]} movies
 */
export function computeMonthlyStats(movies) {
  return computeStats(movies, "AAAA-MM".length, monthRange)
}

/**
 * Lo mismo por año.
 * @param {import("../types.js").Movie[]} movies
 */
export function computeYearlyStats(movies) {
  return computeStats(movies, "AAAA".length, yearRange)
}
