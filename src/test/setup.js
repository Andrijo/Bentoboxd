import "@testing-library/jest-dom/vitest"
import { afterEach, beforeEach } from "vitest"

// Los tests de lógica pura corren en Node: sin DOM no hay idioma que fijar ni
// componentes que limpiar, y cargar Testing Library solo los haría más lentos.
if (typeof document !== "undefined") {
  const { setLanguage } = await import("../i18n/index.js")
  const { cleanup } = await import("@testing-library/react")

  // jsdom simula un navegador en inglés; los textos esperados están en español.
  beforeEach(() => {
    setLanguage("es")
  })

  // Limpieza explícita del DOM entre tests (RTL no auto-registra sin globals).
  afterEach(() => {
    cleanup()
  })
}
