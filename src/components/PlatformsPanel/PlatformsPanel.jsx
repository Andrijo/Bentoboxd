import { useState } from "react"
import { PanelSkeleton } from "../Skeleton.jsx"
import Panel from "../Panel/Panel.jsx"
import MovieDrilldown from "../MovieDrilldown.jsx"
import PlatformTile from "./PlatformTile.jsx"
import { moviesWith } from "../../utils/movieFilters.js"
import { useMessages } from "../../i18n/index.js"

export default function PlatformsPanel({ platformsData, movies, loading }) {
  const t = useMessages()
  const [selectedPlatform, setSelectedPlatform] = useState(null)
  const { counts, logos } = platformsData || { counts: {}, logos: {} }

  const topPlatforms = Object.entries(counts || {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)

  return (
    <Panel
      id="rd-panel-streaming"
      usesTmdb
      area="platforms"
      title={t.platformsPanel.title}
      subtitle={t.platformsPanel.subtitle}
      actions={
        selectedPlatform && (
          <button
            onClick={() => setSelectedPlatform(null)}
            type="button"
            className="rd-btn-ghost"
            style={{
              fontSize: "var(--fs-xs)",
              padding: "4px 10px",
              borderRadius: "var(--radius-sm)",
            }}
          >
            <span aria-hidden="true">✕</span> {t.platformsPanel.clearFilter}
          </button>
        )
      }
      style={{ fontFamily: "var(--font-mono)" }}
    >
      {loading ? (
        <PanelSkeleton variant="tiles" label={t.platformsPanel.loading} />
      ) : topPlatforms.length === 0 ? (
        <div
          style={{
            textAlign: "center",
            fontSize: "var(--fs-xs)",
            color: "var(--c-text-muted)",
            fontFamily: "var(--font-mono)",
          }}
        >
          {t.platformsPanel.empty}
        </div>
      ) : (
        <>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
              gap: "12px",
            }}
          >
            {topPlatforms.map(([name, count]) => (
              <PlatformTile
                key={name}
                name={name}
                logo={logos[name]}
                count={count}
                selected={selectedPlatform === name}
                onClick={() => setSelectedPlatform((p) => (p === name ? null : name))}
              />
            ))}
          </div>

          {selectedPlatform && (
            <MovieDrilldown
              label={t.common.moviesOn(selectedPlatform)}
              movies={moviesWith(movies, "platforms", selectedPlatform)}
            />
          )}
        </>
      )}
    </Panel>
  )
}
