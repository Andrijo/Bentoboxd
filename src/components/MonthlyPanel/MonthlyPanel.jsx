import { useState } from "react"
import MonthlyChart from "./MonthlyChart.jsx"
import Panel from "../Panel/Panel.jsx"
import YearSelect from "../YearSelect.jsx"
import { FEED_LIMIT } from "../../services/letterboxdFeed.js"
import {
  computeMonthlyStats,
  computeYearlyStats,
  LONG_RANGE_MONTHS,
} from "../../utils/monthlyStats.js"
import { watchedIn, watchedYears } from "../../utils/watchedYears.js"
import { useMessages } from "../../i18n/index.js"

function rangeNote({ monthly }, scope, total) {
  if (scope === "accumulated") return monthly.accumulatedNote
  // El feed corta en FEED_LIMIT entradas: el mes más antiguo puede llegar a medias.
  return scope === "feed" && total >= FEED_LIMIT ? monthly.firstMonthNote(FEED_LIMIT) : null
}

export default function MonthlyPanel({ movies, scope = "feed" }) {
  const t = useMessages()
  // Vacío: todos los años.
  const [year, setYear] = useState("")
  const allMonths = computeMonthlyStats(movies)
  const isLong = allMonths.length > LONG_RANGE_MONTHS
  const byYear = isLong && !year
  const periods = byYear
    ? computeYearlyStats(movies)
    : isLong
      ? computeMonthlyStats(watchedIn(movies, year))
      : allMonths
  const hasTrend = allMonths.length > 1
  const note = rangeNote(t, scope, movies.length)

  return (
    <Panel
      id="rd-panel-evolucion"
      area="monthly"
      title={t.monthly.title}
      subtitle={hasTrend && t.monthly.subtitle}
      actions={
        isLong && (
          <YearSelect
            label={t.monthly.period}
            allLabel={t.monthly.byYear}
            years={watchedYears(movies)}
            value={year}
            onChange={setYear}
          />
        )
      }
    >
      {hasTrend ? (
        <>
          <MonthlyChart
            key={year}
            months={periods}
            label={byYear ? t.monthly.perYear : t.monthly.perMonth}
          />
          {note && <p className="rd-monthly-note">{note}</p>}
        </>
      ) : (
        <div
          style={{
            textAlign: "center",
            fontSize: "var(--fs-xs)",
            color: "var(--c-text-muted)",
            fontFamily: "var(--font-mono)",
          }}
        >
          {t.monthly.notEnough}
        </div>
      )}
    </Panel>
  )
}
