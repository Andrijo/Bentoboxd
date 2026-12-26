/** Solo en producción: en desarrollo serviría archivos viejos. */
export function registerServiceWorker() {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return
  window.addEventListener("load", () => {
    // Sin service worker la app funciona igual, solo que no sin conexión.
    navigator.serviceWorker.register("/sw.js").catch(() => {})
  })
}
