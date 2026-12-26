import { staggerDelay } from "../../utils/stagger.js"

const rankColors = [
  "var(--ramp-1)",
  "var(--ramp-3)",
  "var(--ramp-5)",
  "var(--ramp-7)",
  "var(--ramp-9)",
]

export default function DirectorHologram({ ranking }) {
  const max = Math.max(...ranking.map((d) => d[1]), 1)

  return (
    <div
      style={{
        display: "flex",
        justifyContent: "space-evenly",
        alignItems: "flex-end",
        height: "200px",
        padding: "20px 0",
      }}
    >
      {ranking.map(([name, count], i) => {
        const color = rankColors[i] || rankColors[0]
        const heightPct = (count / max) * 100

        return (
          <div
            key={name}
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "12px",
              width: "60px",
              animation: "fadeSlideIn 0.6s ease both",
              animationDelay: staggerDelay(i, 80),
            }}
          >
            <div
              style={{
                fontSize: "var(--fs-md)",
                fontFamily: "var(--font-display)",
                color: color,
              }}
            >
              {count}
            </div>
            <div
              style={{
                width: "30px",
                height: `${Math.max(heightPct, 15)}px`,
                background: `linear-gradient(to top, transparent, color-mix(in srgb, ${color} 56%, transparent))`,
                borderTop: `3px solid ${color}`,
                borderRadius: "2px 2px 0 0",
                position: "relative",
              }}
            >
              <div
                style={{
                  position: "absolute",
                  bottom: 0,
                  left: "50%",
                  transform: "translateX(-50%)",
                  width: "1px",
                  height: "100%",
                  background: "rgb(var(--fg-rgb) / 0.3)",
                }}
              />
            </div>
            <div
              style={{
                fontSize: "var(--fs-xs)",
                textAlign: "center",
                color: "rgb(var(--fg-rgb) / 0.7)",
                letterSpacing: "1px",
                height: "30px",
              }}
            >
              {name.split(" ").map((word) => (
                <div key={word}>{word}</div>
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}
