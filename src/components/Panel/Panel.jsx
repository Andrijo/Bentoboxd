import { useContext } from "react"
import { CoverageContext } from "./coverageContext.js"

export default function Panel({
  id,
  usesTmdb = false,
  area,
  title,
  subtitle,
  actions,
  style,
  bodyStyle,
  children,
}) {
  const coverageNote = useContext(CoverageContext)

  return (
    <section
      aria-labelledby={id}
      style={{
        gridArea: area,
        display: "flex",
        flexDirection: "column",
        border: "1px solid rgb(var(--fg-rgb) / 0.07)",
        borderRadius: "var(--radius-lg)",
        background: "var(--c-surface)",
        overflow: "hidden",
        ...style,
      }}
    >
      <div
        style={{
          padding: "16px 24px",
          borderBottom: "1px solid rgb(var(--fg-rgb) / 0.06)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "12px",
        }}
      >
        <div>
          <h2 id={id} className="rd-panel-title">
            {title}
          </h2>
          {subtitle && (
            <div
              style={{
                fontSize: "var(--fs-xs)",
                color: "var(--c-text-muted)",
                letterSpacing: "0.5px",
                marginTop: "4px",
                fontFamily: "var(--font-mono)",
              }}
            >
              {subtitle}
            </div>
          )}
          {usesTmdb && coverageNote && <p className="rd-panel-coverage">{coverageNote}</p>}
        </div>
        {actions}
      </div>

      <div style={{ flex: 1, padding: "24px", ...bodyStyle }}>{children}</div>
    </section>
  )
}
