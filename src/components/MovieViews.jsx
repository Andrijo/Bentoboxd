import { useRef, useState } from "react"
import MovieCard from "./BentoGrid/MovieCard.jsx"
import MovieFilters from "./MovieFilters.jsx"
import SegmentedControl from "./Panel/SegmentedControl.jsx"
import StarRating from "./StarRating.jsx"
import PosterImage from "./PosterImage.jsx"
import { generateBentoLayout, VISIBLE_MOVIES } from "./BentoGrid/bentoPatterns.js"
import { useGridColumns, rowHeight } from "../hooks/useGridColumns.js"
import { formatWatchedDate } from "../utils/formatters.js"
import { NO_FILTERS, filterMovies } from "../utils/movieFilters.js"
import { MOVIE_PAGE_SIZE, MOVIE_VIEWS } from "../constants/movieViews.js"
import { useMessages } from "../i18n/index.js"
import { staggerDelay } from "../utils/stagger.js"

export default function MovieViews({ movies: allMovies, movieViewMode, onViewModeChange }) {
  const t = useMessages()
  const [showAll, setShowAll] = useState(false)
  const [filters, setFilters] = useState(NO_FILTERS)
  const [limit, setLimit] = useState(MOVIE_PAGE_SIZE)
  const listTopRef = useRef(null)
  const canShowAll = allMovies.length > VISIBLE_MOVIES
  const matching = showAll ? filterMovies(allMovies, filters) : allMovies
  const movies = matching.slice(0, showAll ? limit : VISIBLE_MOVIES)
  const [gridRef, columns, compact] = useGridColumns()

  const changeFilters = (next) => {
    setFilters(next)
    setLimit(MOVIE_PAGE_SIZE)
  }

  const showRecent = () => {
    setShowAll(false)
    changeFilters(NO_FILTERS)
    listTopRef.current?.scrollIntoView()
  }

  const bentoLayout = generateBentoLayout(columns, movies.length, { compact })
  return (
    <section aria-labelledby="rd-section-peliculas" style={{ padding: "8px var(--gutter) 32px" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "16px",
          marginBottom: "24px",
        }}
      >
        <div
          ref={listTopRef}
          id="rd-section-peliculas"
          className="rd-section-anchor"
          aria-live="polite"
          style={{
            fontSize: "var(--fs-xs)",
            letterSpacing: "0.5px",
            color: "var(--c-text-bright)",
          }}
        >
          {showAll
            ? t.movieViews.filteredCount(matching.length, allMovies.length)
            : t.movieViews.recentCount(movies.length, allMovies.length)}
        </div>

        <SegmentedControl
          label={t.movieViews.label}
          options={MOVIE_VIEWS.map((key) => ({ key, label: t.movieViews.options[key] }))}
          value={movieViewMode}
          onChange={onViewModeChange}
        />
      </div>

      {showAll && <MovieFilters movies={allMovies} filters={filters} onChange={changeFilters} />}

      {movies.length === 0 && <p className="rd-movies-empty">{t.movieViews.noMatches}</p>}

      {movieViewMode === "bento" && movies.length > 0 && (
        <div
          ref={gridRef}
          style={{
            display: "grid",
            gridTemplateColumns: `repeat(${bentoLayout.columns}, 1fr)`,
            gridAutoRows: rowHeight(compact),
            gap: "8px",
          }}
        >
          {movies.map((movie, i) => (
            <MovieCard
              key={`${movie.link}::${movie.watchedDate}`}
              movie={movie}
              size={bentoLayout.sizes[i] || 1}
              index={i}
            />
          ))}
        </div>
      )}

      {movieViewMode === "timeline" && movies.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          {movies.map((movie, i) => (
            <a
              href={movie.link}
              target="_blank"
              rel="noopener noreferrer"
              key={`${movie.link}::${movie.watchedDate}`}
              className="rd-timeline-row"
              style={{
                textDecoration: "none",
                color: "inherit",
                animation: "fadeSlideIn 0.4s ease both",
                animationDelay: staggerDelay(i, 40),
              }}
            >
              <div
                aria-hidden="true"
                className="rd-timeline-index"
                style={{
                  fontFamily: "var(--font-display)",
                  fontSize: "var(--fs-2xl)",
                  color: "rgb(var(--fg-rgb) / 0.1)",
                  width: "40px",
                  textAlign: "center",
                }}
              >
                {String(i + 1).padStart(2, "0")}
              </div>

              <div
                style={{
                  position: "relative",
                  width: "50px",
                  height: "75px",
                  flexShrink: 0,
                  background: "var(--c-inset-strong)",
                  borderRadius: "var(--radius-sm)",
                  overflow: "hidden",
                }}
              >
                {movie.poster ? (
                  <PosterImage
                    src={movie.poster}
                    alt=""
                    style={{
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                    }}
                  />
                ) : (
                  <div
                    aria-hidden="true"
                    style={{
                      width: "100%",
                      height: "100%",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "var(--fs-lg)",
                    }}
                  >
                    🎬
                  </div>
                )}
              </div>

              <div style={{ flex: 1, minWidth: 0 }}>
                <div
                  style={{
                    fontFamily: "var(--font-display)",
                    fontSize: "clamp(1.1rem, 4vw, 1.8rem)",
                    color: "var(--c-text-bright)",
                    letterSpacing: "1px",
                    lineHeight: 1,
                    marginBottom: "4px",
                  }}
                >
                  {movie.title}
                </div>
                <div
                  style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}
                >
                  {movie.year && (
                    <span
                      style={{
                        fontSize: "var(--fs-xs)",
                        color: "var(--c-text-muted)",
                        fontFamily: "var(--font-mono)",
                      }}
                    >
                      {movie.year}
                    </span>
                  )}
                  <StarRating rating={movie.rating} />
                  {movie.liked && (
                    <span
                      role="img"
                      aria-label={t.common.liked}
                      style={{ color: "var(--c-text-bright)", fontSize: "var(--fs-xs)" }}
                    >
                      ♥
                    </span>
                  )}
                  {movie.rewatch && (
                    <span
                      style={{
                        fontSize: "var(--fs-xs)",
                        letterSpacing: "1px",
                        color: "var(--c-text-muted)",
                        border: "1px solid rgb(var(--fg-rgb) / 0.2)",
                        borderRadius: "var(--radius-sm)",
                        padding: "1px 6px",
                      }}
                    >
                      {t.movieViews.rewatched}
                    </span>
                  )}
                </div>
                {formatWatchedDate(movie.watchedDate) && (
                  <div
                    style={{
                      marginTop: "4px",
                      fontSize: "var(--fs-xs)",
                      color: "var(--c-text-muted)",
                      fontFamily: "var(--font-mono)",
                    }}
                  >
                    {t.movieViews.watchedOn(formatWatchedDate(movie.watchedDate))}
                  </div>
                )}
              </div>

              <div
                aria-hidden="true"
                style={{
                  color: "var(--c-accent)",
                  fontSize: "var(--fs-md)",
                  padding: "0 10px",
                  opacity: 0.5,
                }}
              >
                ↗
              </div>
              <span className="rd-sr-only">{t.common.opensInLetterboxd}</span>
            </a>
          ))}
        </div>
      )}

      {canShowAll && (
        <div className="rd-movies-more">
          {showAll && movies.length < matching.length && (
            <button
              type="button"
              className="rd-btn-outline"
              onClick={() => setLimit((shown) => shown + MOVIE_PAGE_SIZE)}
            >
              {t.movieViews.showMore(Math.min(MOVIE_PAGE_SIZE, matching.length - movies.length))}
            </button>
          )}
          <button
            type="button"
            className="rd-btn-outline"
            onClick={showAll ? showRecent : () => setShowAll(true)}
          >
            {showAll ? t.movieViews.showRecent : t.movieViews.showAll(allMovies.length)}
          </button>
        </div>
      )}
    </section>
  )
}
