import { useState } from "react"
import ErrorNotice from "../ErrorNotice.jsx"
import SegmentedControl from "../Panel/SegmentedControl.jsx"
import PlatformTile from "../PlatformsPanel/PlatformTile.jsx"
import LeavingSoon from "./LeavingSoon.jsx"
import WatchlistMovies from "./WatchlistMovies.jsx"
import { useLeavingSoon } from "../../hooks/useLeavingSoon.js"
import { useWatchlist } from "../../hooks/useWatchlist.js"
import { countPlatforms, filterWatchlist } from "../../utils/watchlistFilters.js"
import { useMessages } from "../../i18n/index.js"

const TOP_PLATFORMS = 8

export default function WatchlistPage({ username, profileLoading }) {
  const t = useMessages()
  const [group, setGroup] = useState("available")
  const [platform, setPlatform] = useState(null)
  const [showAllPlatforms, setShowAllPlatforms] = useState(false)
  // Espera a los datos del perfil para no competir por el límite de peticiones.
  const { movies, logos, total, done, describeError, retry } = useWatchlist(username, {
    enabled: !profileLoading,
  })

  const leaving = useLeavingSoon()

  const available = filterWatchlist(movies, { group: "available" }).length
  const platforms = countPlatforms(movies)
  const visiblePlatforms = platforms.filter(
    ([name], i) => showAllPlatforms || i < TOP_PLATFORMS || name === platform,
  )
  const failed = movies.filter((movie) => movie.status === "failed").length
  const summary = t.watchlist.summary(available, total)

  const selectGroup = (next) => {
    setGroup(next)
    setPlatform(null)
  }

  return (
    <section className="rd-page" aria-labelledby="rd-watchlist-title">
      <div className="rd-watchlist">
        <div>
          <h2 id="rd-watchlist-title" className="rd-panel-title">
            {t.watchlist.title}
          </h2>
          <p className="rd-game-profile">@{username}</p>
          <p className="rd-watchlist-text">{t.watchlist.subtitle}</p>
        </div>

        {describeError && <ErrorNotice message={describeError(t)} onRetry={retry} />}

        <p className="rd-watchlist-text" role="status">
          {!describeError && total === null && t.watchlist.loadingList}
          {total === 0 && t.watchlist.empty(username)}
          {total > 0 && done && summary}
        </p>

        {total > 0 && !done && (
          <div className="rd-watchlist-text">
            <span id="rd-watchlist-progress">{t.watchlist.progress(movies.length, total)}</span>
            <progress
              className="rd-watchlist-progress"
              aria-labelledby="rd-watchlist-progress"
              value={movies.length}
              max={total}
            />
          </div>
        )}

        {done && failed > 0 && (
          <ErrorNotice message={t.watchlist.failedCount(failed)} onRetry={retry} />
        )}

        <LeavingSoon movies={leaving} watchlist={movies} watchlistReady={done} />

        {movies.length > 0 && (
          <>
            <div role="group" aria-label={t.watchlist.platforms} className="rd-watchlist-platforms">
              {visiblePlatforms.map(([name, count]) => (
                <PlatformTile
                  key={name}
                  name={name}
                  logo={logos[name]}
                  count={count}
                  selected={platform === name}
                  onClick={() => setPlatform((current) => (current === name ? null : name))}
                />
              ))}
            </div>
            {platforms.length > TOP_PLATFORMS && (
              <button
                type="button"
                className="rd-btn-outline"
                aria-expanded={showAllPlatforms}
                onClick={() => setShowAllPlatforms((shown) => !shown)}
              >
                {showAllPlatforms
                  ? t.watchlist.showTopPlatforms
                  : t.watchlist.showAllPlatforms(platforms.length)}
              </button>
            )}
            <SegmentedControl
              label={t.watchlist.filterLabel}
              options={Object.entries(t.watchlist.filters).map(([key, label]) => ({ key, label }))}
              value={platform ? null : group}
              onChange={selectGroup}
            />
            <WatchlistMovies
              label={platform ? t.common.moviesOn(platform) : t.watchlist.filters[group]}
              movies={filterWatchlist(movies, { group, platform })}
              leaving={leaving}
            />
          </>
        )}
      </div>
    </section>
  )
}
