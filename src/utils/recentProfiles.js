const STORAGE_KEY = "letterboxd_recent_profiles:v1"
const MAX_PROFILES = 3

export function readRecentProfiles() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]")
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

/** @param {string[]} profiles */
export function saveRecentProfiles(profiles) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profiles))
  } catch {
    // Almacenamiento no disponible (modo privado o cuota llena)
  }
}

/** @param {string[]} profiles @param {string} user */
export function addRecentProfile(profiles, user) {
  return [user, ...profiles.filter((profile) => profile !== user)].slice(0, MAX_PROFILES)
}
