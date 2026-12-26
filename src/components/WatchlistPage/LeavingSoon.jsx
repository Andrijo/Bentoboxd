import { formatMovieCount, formatWatchedDate } from "../../utils/formatters.js"
import { netflixSearchUrl } from "../../utils/netflix.js"
import { useMessages } from "../../i18n/index.js"

function LeavingList({ label, movies }) {
  const t = useMessages()

  return (
    <ul aria-label={label}>
      {movies.map(({ tmdbId, title, year, leavesOn, link }) => (
        <li key={tmdbId}>
          <a href={link || netflixSearchUrl(title)} target="_blank" rel="noopener noreferrer">
            <span className="rd-drilldown-name">
              {title}
              {year && ` (${year})`}
            </span>
            <span className="rd-drilldown-meta">
              {leavesOn ? t.leaving.leavesOn(formatWatchedDate(leavesOn)) : t.leaving.noDate}
            </span>
            <span className="rd-sr-only"> {t.common.opensInNewTab}</span>
          </a>
        </li>
      ))}
    </ul>
  )
}

/** `movies` son todas las que se van; `watchlist`, las de la persona. */
export default function LeavingSoon({ movies, watchlist, watchlistReady }) {
  const t = useMessages()
  if (movies.length === 0) return null

  const wanted = new Map(watchlist.map((movie) => [movie.tmdbId, movie]))
  const mine = movies.filter(({ tmdbId }) => wanted.has(tmdbId))
  const others = movies.filter(({ tmdbId }) => !wanted.has(tmdbId))

  return (
    <section aria-labelledby="rd-leaving-title" className="rd-drilldown">
      <h3 id="rd-leaving-title" className="rd-drilldown-title">
        {t.leaving.title}
      </h3>
      {mine.length > 0 && <LeavingList label={t.leaving.fromWatchlist} movies={mine} />}
      {mine.length === 0 && watchlistReady && (
        <p className="rd-watchlist-text">{t.leaving.noneFromWatchlist}</p>
      )}
      {others.length > 0 && (
        <details className="rd-leaving-others">
          <summary>{t.leaving.others(formatMovieCount(others.length))}</summary>
          <LeavingList label={t.leaving.allLabel} movies={others} />
        </details>
      )}
      <p className="rd-watchlist-text">
        {t.leaving.source}{" "}
        <a
          href="https://www.movieofthenight.com/about/api"
          target="_blank"
          rel="noopener noreferrer"
          className="rd-leaving-source"
        >
          Streaming Availability API
          <span className="rd-sr-only"> {t.common.opensInNewTab}</span>
        </a>
      </p>
    </section>
  )
}
