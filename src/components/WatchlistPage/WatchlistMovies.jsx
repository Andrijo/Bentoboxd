import { formatMovieCount, formatWatchedDate } from "../../utils/formatters.js"
import { isOnNetflix, netflixSearchUrl } from "../../utils/netflix.js"
import { useLanguage, useMessages } from "../../i18n/index.js"

function availabilityText({ watchlist }, { status, platforms }) {
  if (status !== "found") return watchlist[status]
  return platforms.length > 0 ? platforms.join(" · ") : watchlist.noStreaming
}

function leavingText({ leaving }, { leavesOn }) {
  return leavesOn ? leaving.leavesNetflixOn(formatWatchedDate(leavesOn)) : leaving.leavesNetflixSoon
}

function WatchlistMovie({ movie, leaving }) {
  const t = useMessages()
  const language = useLanguage()
  const title = (language === "es" && movie.titleEs) || movie.title

  return (
    <li>
      <a href={movie.link} target="_blank" rel="noopener noreferrer">
        <span className="rd-drilldown-name">
          {title}
          {movie.year && ` (${movie.year})`}
        </span>
        <span className="rd-drilldown-meta">
          {availabilityText(t, movie)}
          {leaving && <strong className="rd-leaving-badge">{leavingText(t, leaving)}</strong>}
        </span>
        <span className="rd-sr-only">{t.common.opensInLetterboxd}</span>
      </a>
      {isOnNetflix(movie) && (
        <a
          href={netflixSearchUrl(title)}
          target="_blank"
          rel="noopener noreferrer"
          className="rd-watchlist-search"
          aria-label={`${t.watchlist.searchTitleOnNetflix(title)} ${t.common.opensInNewTab}`}
        >
          {t.watchlist.searchOnNetflix}
        </a>
      )}
    </li>
  )
}

export default function WatchlistMovies({ label, movies, leaving }) {
  const t = useMessages()
  const leavingById = new Map(leaving.map((movie) => [movie.tmdbId, movie]))
  const hasNetflix = movies.some(isOnNetflix)

  return (
    <div
      role="region"
      aria-label={label}
      className={`rd-drilldown${hasNetflix ? " rd-watchlist-netflix" : ""}`}
    >
      <div className="rd-drilldown-title">
        {label} · {formatMovieCount(movies.length)}
      </div>
      {movies.length === 0 && <p className="rd-movies-empty">{t.watchlist.noMatches}</p>}
      <ul>
        {movies.map((movie) => (
          <WatchlistMovie key={movie.slug} movie={movie} leaving={leavingById.get(movie.tmdbId)} />
        ))}
      </ul>
    </div>
  )
}
