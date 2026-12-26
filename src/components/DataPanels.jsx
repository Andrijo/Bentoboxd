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
import ErrorNotice from "./ErrorNotice.jsx"
import { useMessages } from "../i18n/index.js"

function coverageMessage({ coverage: messages }, { total, matched, failed }) {
  const base = messages.base(matched, total)
  return failed > 0 ? messages.failed(base, failed) : messages.missing(base)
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
  loading,
  error,
  onRetry,
  children,
}) {
  const t = useMessages()
  const partial = coverage && coverage.matched < coverage.total
  const panelNote = partial ? t.coverage.panel(coverage.matched, coverage.total) : null

  // Sin TMDB solo el resumen tiene datos: el resto mostraría vacíos engañosos.
  return (
    <CoverageContext.Provider value={panelNote}>
      {error && <ErrorNotice message={error} onRetry={onRetry} />}
      {partial && coverage.failed > 0 && (
        <ErrorNotice message={coverageMessage(t, coverage)} onRetry={onRetry} />
      )}
      {partial && coverage.failed === 0 && (
        <p className="rd-coverage-note">{coverageMessage(t, coverage)}</p>
      )}

      <div className="rd-panels rd-panels-top" data-partial={error ? "" : undefined}>
        <StatsSummary movies={movies} />
        <MonthlyPanel movies={movies} />
        {!error && (
          <GenrePanel
            genres={genres}
            movieCount={coverage?.matched || movies.length}
            movies={movies}
            loadingGenres={loading}
          />
        )}
      </div>

      {children}

      {!error && (
        <div className="rd-panels rd-panels-rest">
          <OpinionsPanel movies={movies} loading={loading} />
          <TopRatedPanel movies={movies} photos={photos} loading={loading} />
          <CountriesPanel countries={countries} movies={movies} loading={loading} />
          <DirectorsPanel directors={directors} movies={movies} photos={photos} loading={loading} />
          <ActorsPanel actors={actors} movies={movies} photos={photos} loading={loading} />
          <PlatformsPanel platformsData={platforms} movies={movies} loading={loading} />
        </div>
      )}
    </CoverageContext.Provider>
  )
}
