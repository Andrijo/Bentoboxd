import CountryDatalog from "./CountryDatalog.jsx"
import { PanelSkeleton } from "../Skeleton.jsx"
import Panel from "../Panel/Panel.jsx"
import { useMessages } from "../../i18n/index.js"

export default function CountriesPanel({ countries, movies, loading }) {
  const t = useMessages()

  const hasData = Object.keys(countries || {}).length > 0

  return (
    <Panel
      id="rd-panel-paises"
      usesTmdb
      area="countries"
      title={t.countriesPanel.title}
      bodyStyle={{ minHeight: "150px" }}
    >
      {loading && <PanelSkeleton variant="rows" label={t.countriesPanel.loading} />}

      {!loading && hasData && <CountryDatalog countries={countries} movies={movies} />}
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
          {t.countriesPanel.empty}
        </div>
      )}
    </Panel>
  )
}
