import StatsSummary from "./StatsSummary/StatsSummary.jsx"
import MonthlyPanel from "./MonthlyPanel/MonthlyPanel.jsx"
import PlatformsPanel from "./PlatformsPanel/PlatformsPanel.jsx"
import OpinionsPanel from "./OpinionsPanel/OpinionsPanel.jsx"
import TopRatedPanel from "./TopRatedPanel/TopRatedPanel.jsx"
import GenrePanel from "./GenrePanel/GenrePanel.jsx"
import DirectorsPanel from "./DirectorsPanel/DirectorsPanel.jsx"
import ActorsPanel from "./ActorsPanel/ActorsPanel.jsx"
import CountriesPanel from "./CountriesPanel/CountriesPanel.jsx"
import { CoverageContext } from "./Panel/coverageContext.js"
import HistoryPanel from "./HistoryPanel.jsx"
import LoadProgress from "./LoadProgress.jsx"
import ErrorNotice from "./ErrorNotice.jsx"
import { useMessages } from "../i18n/index.js"

function coverageMessage({ coverage: messages }, { total, matched, failed }) {
  const base = messages.base(matched, total)
  return failed > 0 ? messages.failed(base, failed) : messages.missing(base)
}

function UnmatchedMovies({ movies }) {
  const t = useMessages()

  return (
    <details className="rd-coverage-unmatched">
      <summary>{t.coverage.showUnmatched(movies.length)}</summary>
      <ul>
        {movies.map(({ title, year }) => (
          <li key={`${title}::${year}`}>
            {title}
            {year && ` (${year})`}
          </li>
        ))}
      </ul>
    </details>
  )
}

/**
 * Paneles de análisis. Los más usados van antes de las películas (`children`)
 * y el resto después, en el orden del índice de secciones.
 */
export default function DataPanels({
  movies,
  genres,
  directors,
  actors,
  countries,
  platforms,
  photos,
  coverage,
  progress,
  scope,
  reviewCount,
  loading,
  error,
  onRetry,
  onPause,
  children,
}) {
  const t = useMessages()
  const partial = coverage && coverage.matched < coverage.total
  const unmatched = coverage?.unmatched || []
  let panelNote = null
  if (progress) panelNote = t.coverage.panel(progress.done, progress.total)
  else if (partial) panelNote = t.coverage.panel(coverage.matched, coverage.total)
  // Con avances que mostrar, los paneles se van llenando en vez de esperar.
  const waiting = loading && !progress

  // Sin TMDB solo el resumen tiene datos: el resto mostraría vacíos engañosos.
  return (
    <CoverageContext.Provider value={panelNote}>
      {error && <ErrorNotice message={error} onRetry={onRetry} />}
      {progress && (
        <LoadProgress progress={progress} loading={loading} onPause={onPause} onResume={onRetry} />
      )}
      {partial && coverage.failed > 0 && (
        <ErrorNotice message={coverageMessage(t, coverage)} onRetry={onRetry} />
      )}
      {partial && coverage.failed === 0 && (
        <p className="rd-coverage-note">{coverageMessage(t, coverage)}</p>
      )}
      {unmatched.length > 0 && <UnmatchedMovies movies={unmatched} />}

      <div className="rd-panels rd-panels-top" data-partial={error ? "" : undefined}>
        <StatsSummary movies={movies} />
        <MonthlyPanel movies={movies} scope={scope} />
        {!error && (
          <GenrePanel
            genres={genres}
            movieCount={progress?.done || coverage?.matched || movies.length}
            movies={movies}
            loadingGenres={waiting}
          />
        )}
        {scope !== "feed" && <HistoryPanel movies={movies} reviewCount={reviewCount} />}
      </div>

      {children}

      {!error && (
        <div className="rd-panels rd-panels-rest">
          <OpinionsPanel movies={movies} loading={waiting} />
          <TopRatedPanel movies={movies} photos={photos} loading={waiting} />
          <CountriesPanel countries={countries} movies={movies} loading={waiting} />
          <DirectorsPanel directors={directors} movies={movies} photos={photos} loading={waiting} />
          <ActorsPanel actors={actors} movies={movies} photos={photos} loading={waiting} />
          <PlatformsPanel platformsData={platforms} movies={movies} loading={waiting} />
        </div>
      )}
    </CoverageContext.Provider>
  )
}
