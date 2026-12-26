import { formatMovieCount } from "../../utils/formatters.js"

export default function PlatformTile({ name, logo, count, selected, onClick }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      style={{
        font: "inherit",
        color: "inherit",
        textAlign: "left",
        display: "flex",
        alignItems: "center",
        gap: "12px",
        background: selected ? "rgb(var(--fg-rgb) / 0.06)" : "var(--c-inset-strong)",
        padding: "10px",
        borderRadius: "var(--radius-md)",
        border: `1px solid ${selected ? "rgb(var(--fg-rgb) / 0.3)" : "rgb(var(--fg-rgb) / 0.05)"}`,
        cursor: "pointer",
        transition: "background 0.2s, border-color 0.2s",
      }}
    >
      <img
        src={logo}
        alt=""
        loading="lazy"
        decoding="async"
        style={{
          width: "30px",
          height: "30px",
          borderRadius: "var(--radius-sm)",
          border: "1px solid rgb(var(--fg-rgb) / 0.1)",
        }}
      />
      <div style={{ overflow: "hidden" }}>
        <div
          style={{
            fontSize: "var(--fs-xs)",
            color: "var(--c-text)",
            fontWeight: "bold",
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {name}
        </div>
        <div style={{ fontSize: "var(--fs-xs)", color: "var(--c-text-muted)" }}>
          {formatMovieCount(count)}
        </div>
      </div>
    </button>
  )
}
