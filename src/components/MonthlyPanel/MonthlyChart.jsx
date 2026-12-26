import { useState } from "react"
import { formatMonth, formatMonthYear, formatMovieCount } from "../../utils/formatters.js"
import { useMessages } from "../../i18n/index.js"

const MAX_RATING = 5
const MAX_AXIS_LABELS = 7
// Alto de la barra mayor; `.rd-monthly-bars` deja encima lugar para su cifra.
const BAR_AREA = 76

const columnCenter = (index, total) => ((index + 0.5) / total) * 100
const ratingTop = (rating) => (1 - rating / MAX_RATING) * 100

/** Tramos de meses seguidos con nota: un mes sin nota corta la línea. */
function lineSegments(months) {
  const segments = []
  let current = []

  months.forEach((month, i) => {
    if (month.average === null) {
      if (current.length) segments.push(current)
      current = []
      return
    }
    current.push(`${columnCenter(i, months.length)},${ratingTop(month.average)}`)
  })
  if (current.length) segments.push(current)

  return segments.filter((segment) => segment.length > 1)
}

const isYear = (key) => key.length === 4
const periodName = (key) => (isYear(key) ? key : formatMonthYear(key))
const axisLabel = (key) => (isYear(key) ? key : formatMonth(key))

function monthSummary({ monthly }, { key, count, average }) {
  const rating = average === null ? monthly.noRating : monthly.averageRating(average.toFixed(1))
  return `${periodName(key)}: ${formatMovieCount(count)}, ${rating}`
}

/**
 * Dos gráficos alineados por mes (o por año), no uno de doble eje: películas y nota tienen
 * escalas distintas. Cada columna es un botón que comparte una sola lectura.
 */
export default function MonthlyChart({ months, label }) {
  const t = useMessages()
  const [activeKey, setActiveKey] = useState(null)
  const lastIndex = months.length - 1
  const maxCount = Math.max(...months.map((m) => m.count))
  const peak = months.find((m) => m.count === maxCount)
  const active = months.find((m) => m.key === activeKey) || months[lastIndex]
  const labelEvery = Math.ceil(months.length / MAX_AXIS_LABELS)
  const lastRated = months.findLast((m) => m.average !== null)

  return (
    <figure style={{ margin: 0 }}>
      <figcaption className="rd-monthly-readout">
        <span className="rd-monthly-readout-values">
          {formatMovieCount(active.count)}
          {active.average !== null && ` · ${active.average.toFixed(1)}★`}
        </span>
        <span>{periodName(active.key)}</span>
      </figcaption>

      <div className="rd-monthly-plot">
        <div aria-hidden="true">
          <div className="rd-monthly-label">{t.common.movies}</div>
          <div className="rd-monthly-bars">
            {months.map((month) => {
              const lit = month === active || month === peak
              return (
                <div key={month.key}>
                  {lit && month.count > 0 && <span>{month.count}</span>}
                  <i
                    data-lit={lit ? "" : undefined}
                    style={{
                      height: month.count
                        ? `${Math.max(4, (month.count / maxCount) * BAR_AREA)}px`
                        : 0,
                    }}
                  />
                </div>
              )
            })}
          </div>

          <div className="rd-monthly-label">{t.monthly.averageLabel}</div>
          <div className="rd-monthly-line">
            <span className="rd-monthly-tick" style={{ top: 0 }}>
              {MAX_RATING}★
            </span>
            <span className="rd-monthly-tick" style={{ top: "100%" }}>
              0
            </span>
            <svg viewBox="0 0 100 100" preserveAspectRatio="none">
              {lineSegments(months).map((points) => (
                <polyline
                  key={points[0]}
                  points={points.join(" ")}
                  vectorEffect="non-scaling-stroke"
                />
              ))}
            </svg>
            {months.map(
              (month, i) =>
                month.average !== null && (
                  <i
                    key={month.key}
                    className="rd-monthly-dot"
                    data-lit={month === active ? "" : undefined}
                    style={{
                      left: `${columnCenter(i, months.length)}%`,
                      top: `${ratingTop(month.average)}%`,
                    }}
                  />
                ),
            )}
            {lastRated && (
              <span
                className="rd-monthly-end"
                style={{
                  left: `${columnCenter(months.indexOf(lastRated), months.length)}%`,
                  top: `${ratingTop(lastRated.average)}%`,
                }}
              >
                {lastRated.average.toFixed(1)}
              </span>
            )}
          </div>

          <div className="rd-monthly-axis">
            {months.map((month, i) => (
              <span key={month.key}>
                {(lastIndex - i) % labelEvery === 0 ? axisLabel(month.key) : ""}
              </span>
            ))}
          </div>
        </div>

        <div role="group" aria-label={label} className="rd-monthly-hits">
          {months.map((month) => (
            <button
              key={month.key}
              type="button"
              aria-label={monthSummary(t, month)}
              data-active={month === active ? "" : undefined}
              onPointerEnter={() => setActiveKey(month.key)}
              onFocus={() => setActiveKey(month.key)}
              onClick={() => setActiveKey(month.key)}
            />
          ))}
        </div>
      </div>
    </figure>
  )
}
