import DirectorCards from "./DirectorCards.jsx"
import { PanelSkeleton } from "../Skeleton.jsx"
import Panel from "../Panel/Panel.jsx"
import { topDirectors } from "../../utils/topDirectors.js"
import { useMessages } from "../../i18n/index.js"

export default function DirectorsPanel({ directors, movies, photos, loading }) {
  const t = useMessages()

  const ranking = topDirectors(directors)
  const hasData = ranking.length > 0
  const hasDirectors = Object.keys(directors || {}).length > 0

  return (
    <Panel
      id="rd-panel-directores"
      usesTmdb
      area="directors"
      title={t.directorsPanel.title}
      subtitle={hasData && !loading && t.directorsPanel.subtitle}
      bodyStyle={{ minHeight: "220px" }}
    >
      {loading && <PanelSkeleton variant="rows" label={t.directorsPanel.loading} />}

      {!loading && hasData && <DirectorCards ranking={ranking} movies={movies} photos={photos} />}

      {!loading && !hasData && (
        <div
          style={{
            textAlign: "center",
            fontSize: "var(--fs-xs)",
            color: "var(--c-text-muted)",
            marginTop: "20px",
            fontFamily: "var(--font-mono)",
          }}
        >
          {hasDirectors ? t.directorsPanel.noneRepeated : t.directorsPanel.empty}
        </div>
      )}
    </Panel>
  )
}
