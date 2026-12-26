import { useMessages } from "../i18n/index.js"

/** Avance de una carga larga, que se puede detener y retomar sin perder lo cargado. */
export default function LoadProgress({ progress, loading, onPause, onResume }) {
  const t = useMessages()
  const { done, total } = progress

  return (
    <div className="rd-load-progress">
      <span id="rd-load-progress">
        {loading ? t.loadProgress.running(done, total) : t.loadProgress.paused(done, total)}
      </span>
      <progress aria-labelledby="rd-load-progress" value={done} max={total} />
      <button type="button" className="rd-btn-outline" onClick={loading ? onPause : onResume}>
        {loading ? t.loadProgress.pause : t.loadProgress.resume}
      </button>
    </div>
  )
}
