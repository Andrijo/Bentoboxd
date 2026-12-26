import { useState } from "react"

const STORAGE_KEY = "bentoboxd_views:v1"

function readPreferences() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}") || {}
  } catch {
    return {}
  }
}

function savePreference(name, value) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...readPreferences(), [name]: value }))
  } catch {
    // Almacenamiento no disponible: la elección solo dura esta sesión.
  }
}

/**
 * Estado que se recuerda entre visitas, limitado a `options`. La primera es el
 * valor por defecto, también si lo guardado ya no existe.
 *
 * @param {string} name
 * @param {string[]} options
 */
export function usePreference(name, options) {
  const [value, setValue] = useState(() => {
    const saved = readPreferences()[name]
    return options.includes(saved) ? saved : options[0]
  })

  const choose = (next) => {
    setValue(next)
    savePreference(name, next)
  }

  return [value, choose]
}
