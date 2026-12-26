import Panel from "./Panel/Panel.jsx"
import StarRating from "./StarRating.jsx"
import StatTile from "./StatsSummary/StatTile.jsx"
import { formatWatchedDate } from "../utils/formatters.js"
import { computeHistoryStats } from "../utils/historyStats.js"
import { useMessages } from "../i18n/index.js"

function streakPeriod({ from, to }) {
  const first = formatWatchedDate(from)
  return from === to ? first : `${first} – ${formatWatchedDate(to)}`
}

export default function HistoryPanel({ movies, reviewCount }) {
  const t = useMessages()
  const { streak, first, tags, best } = computeHistoryStats(movies)

  return (
    <Panel
      id="rd-panel-historial"
      title={t.history.title}
      subtitle={t.history.subtitle}
      style={{ gridColumn: "1 / -1" }}
    >
      <div className="rd-history-tiles">
        {streak && (
          <StatTile
            label={t.history.streak}
            value={t.history.days(streak.days)}
            detail={streakPeriod(streak)}
          />
        )}
        {first && (
          <StatTile
            label={t.history.first}
            value={first.title}
            detail={formatWatchedDate(first.watchedDate)}
          />
        )}
        {reviewCount !== null && <StatTile label={t.history.reviews} value={reviewCount} />}
      </div>

      {best.length > 0 && (
        <>
          <h3 className="rd-history-heading">{t.history.best}</h3>
          <ol className="rd-history-best">
            {best.map((movie) => (
              <li key={`${movie.title}::${movie.year}`}>
                <a href={movie.link} target="_blank" rel="noopener noreferrer">
                  <span>
                    {movie.title}
                    {movie.year && ` (${movie.year})`}
                  </span>
                  <StarRating rating={movie.rating} />
                  <span className="rd-sr-only">{t.common.opensInLetterboxd}</span>
                </a>
              </li>
            ))}
          </ol>
        </>
      )}

      {tags.length > 0 && (
        <>
          <h3 className="rd-history-heading">{t.history.tags}</h3>
          <ul className="rd-landing-features rd-history-tags">
            {tags.map(([tag, count]) => (
              <li key={tag}>
                {tag} · {count}
              </li>
            ))}
          </ul>
        </>
      )}
    </Panel>
  )
}
