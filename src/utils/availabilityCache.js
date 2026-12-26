const STORAGE_KEY = "bentoboxd_availability:v1"
const DAY_MS = 24 * 60 * 60 * 1000
const MAX_AGE_MS = DAY_MS
/** El ID de TMDB no cambia: sirve para actualizar sin volver a buscar. */
const MAX_ID_AGE_MS = 90 * DAY_MS

function read(now) {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null")
    const films = Object.entries(saved?.films || {}).filter(
      ([, film]) => now - film.savedAt < MAX_ID_AGE_MS,
    )
    return { films: Object.fromEntries(films), logos: saved?.logos || {} }
  } catch {
    return { films: {}, logos: {} }
  }
}

/** `films` tiene menos de un día; `ids` son los de TMDB ya conocidos, por slug. */
export function readAvailability(now = Date.now()) {
  const { films, logos } = read(now)
  const entries = Object.entries(films)
  return {
    films: Object.fromEntries(entries.filter(([, film]) => now - film.savedAt < MAX_AGE_MS)),
    ids: Object.fromEntries(
      entries.filter(([, film]) => film.tmdbId).map(([slug, film]) => [slug, film.tmdbId]),
    ),
    logos,
  }
}

/** Guarda un lote; los fallos no, para que se reintenten en la próxima visita. */
export function saveAvailability(movies, logos, now = Date.now()) {
  const saved = read(now)
  for (const { slug, status, platforms, titleEs, tmdbId } of movies) {
    if (status !== "failed") {
      saved.films[slug] = { savedAt: now, status, platforms, titleEs, tmdbId }
    }
  }
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ films: saved.films, logos: { ...saved.logos, ...logos } }),
    )
  } catch {
    // Almacenamiento no disponible o lleno: solo se pierde el atajo.
  }
}
