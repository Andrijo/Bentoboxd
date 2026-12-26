import { useMessages } from "../i18n/index.js"

const GAMES = ["quiz", "higher-lower"]

export default function GamesCta({ onNavigate, onPreload }) {
  const t = useMessages()

  return (
    <section aria-labelledby="rd-games-title" className="rd-games-cta">
      <h2 id="rd-games-title" className="rd-games-title">
        {t.gamesCta.title}
      </h2>
      <p>{t.gamesCta.lead}</p>
      <div className="rd-games-actions">
        {GAMES.map((game) => (
          <button
            key={game}
            type="button"
            className="rd-btn-solid"
            onClick={() => onNavigate(game)}
            onPointerEnter={() => onPreload(game)}
            onFocus={() => onPreload(game)}
          >
            {t.header.tabs[game]}
          </button>
        ))}
      </div>
    </section>
  )
}
