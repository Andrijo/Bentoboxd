<div align="center">

# BENTOBOXD

**Dashboard analítico visual para Letterboxd**

![React](https://img.shields.io/badge/React-000000?style=for-the-badge&logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-000000?style=for-the-badge&logo=vite&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-000000?style=for-the-badge&logo=opensourceinitiative&logoColor=white)

</div>

## Descripción

Bentoboxd es una aplicación web que convierte el feed de Letterboxd de cualquier usuario en un panel de visualización interactivo con una estética editorial minimalista de paleta restringida. Ingresa un usuario y obtén métricas, gráficos y vistas alternativas de su actividad cinematográfica reciente.

Nace como un experimento personal para explorar visualización de datos, integración de APIs y animaciones CSS, todo en una interfaz sobria de cinco tonos. Sin frameworks de UI, sin TypeScript, sin dependencias pesadas — solo React, Vite y CSS.

## Características

- **Feed RSS de Letterboxd** — Ingresa un usuario, la URL de su perfil o un enlace corto `boxd.it` y obtén sus últimas 50 películas vistas (las listas del feed se ignoran). Las entradas se acumulan en el navegador entre visitas y se pueden borrar
- **Historial completo** — Suelta el ZIP del export de Letterboxd (*Settings → Data*), sin descomprimirlo, o un `diary.csv`/`watched.csv` suelto. Se lee en el navegador y los datos de TMDB llegan de forma progresiva, con avance y opción de detener y continuar
- **2 vistas de películas**, con «Ver todas» por partes y filtros por me gusta, nota, estreno y año en que se vio:
  - **Bento** — Cuadrícula dinámica sin huecos con tarjetas 1x1, 2x1, 1x2 y 2x2 (en móvil, 3 columnas sin 1x2)
  - **Línea de tiempo** — Lista cronológica con pósters, calificaciones y fechas
- **Datos clave del perfil** — Una frase generada con su ritmo, género principal y notas, seguida de promedio, tiempo viendo, comparación con el público (TMDB) y películas por semana
- **Paneles de análisis** (con un índice fijo para saltar entre ellos):
  - **Resumen** — Me gusta, vistas otra vez, día más activo, década más vista y distribución de calificaciones
  - **Evolución** — Películas y nota media por mes, o por año si el historial pasa de 18 meses
  - **Historial** — Racha más larga, primera película, reseñas, mejor calificadas y etiquetas (con export o entradas acumuladas)
  - **Opiniones impopulares** — Las películas con mayor diferencia frente al público (TMDB), a favor y en contra, con «Cómo se calcula»
  - **Mejor calificados** — Géneros y directores con el mejor promedio de calificaciones del perfil (mínimo 2 películas)
  - **Géneros** — Dona o barras
  - **Directores** — Quienes tienen al menos 2 películas, con foto
  - **Reparto** — Cuadrícula con fotos
  - **Países de producción** — Lista con banderas
  - **Plataformas de streaming** — Disponibilidad en México (datos de JustWatch)
- **Watchlist** (`#watchlist`) — Todas las películas de la watchlist pública y en qué plataformas por suscripción están en México, con filtros por plataforma y un enlace para buscar en Netflix las que están ahí. Se carga al abrir la pestaña y muestra los resultados conforme llegan
- **Se van pronto de Netflix** — En la watchlist, qué películas dejan Netflix México en los próximos 31 días y hasta cuándo están. Opcional: necesita `STREAMING_AVAILABILITY_API_KEY`
- **Explorar los datos** — Al pulsar un género, director, actor, país o plataforma se despliegan sus películas, enlazadas a Letterboxd
- **Juegos** (páginas propias, enlazables y compatibles con el botón atrás):
  - **Mayor o menor** (`#higher-lower`) — Adivina si la siguiente película tiene mayor/menor rating, popularidad o año (en popularidad solo se muestra cuál gana)
  - **Quiz** (`#quiz`) — 5 preguntas sobre calificación, año de estreno, dirección o póster
- **PWA** — Se instala como aplicación y abre sin conexión. El historial importado también se puede ver así, con los datos ya cargados
- **Skeleton loading** mientras cargan el feed y los metadatos de TMDB
- **Tema claro y oscuro** — Botón de cambio en la cabecera; respeta `prefers-color-scheme` en la primera visita y recuerda tu elección en localStorage (sin parpadeo al cargar)
- **Español e inglés** — Selector ES/EN en la cabecera; usa el idioma del navegador en la primera visita, recuerda tu elección en localStorage y muestra los títulos en español cuando TMDB los tiene
- **Paleta de cinco tonos** — Todos los colores salen de tokens CSS (tintas y crema); los gráficos usan rampas derivadas de ellos
- **Diseño responsive** con layout adaptado a móvil
- **Accesibilidad** — Etiquetas ARIA, anuncios en vivo para los juegos y enlaces externos señalados para lectores de pantalla
- **Enlaces compartibles** — El perfil va en la URL (`?user=<usuario>`, combinable con `#quiz` o `#higher-lower`): se puede compartir con «Copiar enlace», recargar y navegar con atrás/adelante entre perfiles
- **Persistencia** — Últimos 3 perfiles y las vistas elegidas en localStorage, disponibles también desde la búsqueda, y el streaming de la watchlist durante 24 horas

## Stack

| Tecnología           | Versión                 |
| -------------------- | ----------------------- |
| React                | 19                      |
| Vite                 | 8                       |
| ESLint (flat config) | 9                       |
| CSS                  | Vanilla + design tokens |
| Tipografías          | Milker, DM Sans (autoalojadas) |
| Tests                | Vitest 5 + Testing Library |
| APIs                 | Letterboxd RSS, TMDB v3 |

## Requisitos

- Node.js (LTS recomendada)
- npm

## Instalación

```bash
git clone https://github.com/Andrijo/Bentoboxd.git
cd Bentoboxd
npm install
```

## Configuración

Copia `.env.example` a `.env` y completa las variables:

```env
TMDB_API_KEY=tu_api_key_de_tmdb
# Solo producción (ver Despliegue)
# VITE_RSS_PROXY_URL=/api/rss
```

La key de TMDB **nunca llega al navegador**: el cliente llama a `/api/tmdb/...` y el proxy (Vite en local, `api/tmdb.js` en producción) la añade del lado del servidor. Solo se permiten los endpoints que usa la app (`search/movie` y `movie/<id>`).

Obtén una API key gratuita en [themoviedb.org](https://www.themoviedb.org/settings/api).

Para «Se van pronto de Netflix», añade `STREAMING_AVAILABILITY_API_KEY` con una key gratuita de [Streaming Availability API](https://www.movieofthenight.com/about/api). También se queda en el servidor; sin ella, la sección no aparece.

## Uso

```bash
npm run dev        # Servidor de desarrollo → http://localhost:5173
npm run build      # Build de producción → dist/
npm run preview    # Previsualizar build
npm run lint       # Ejecutar ESLint
npm run format     # Dar formato con Prettier
npm run typecheck  # Revisar tipos JSDoc (utils, services y api)
npm run test       # Ejecutar tests (Vitest, modo watch)
npm run test:run   # Ejecutar tests una vez
npm run test:coverage # Tests con umbrales de cobertura (CI)
```

Los tests usan Vitest + Testing Library: jsdom para componentes y Node para la lógica pura (`NODE_TESTS` en `vitest.config.js`), y viven junto al código que prueban (`*.test.js`/`*.test.jsx`).

## CI

GitHub Actions (`.github/workflows/ci.yml`) ejecuta `lint`, `format:check`, `typecheck`, `test:coverage` y `build` con Node 22 en cada push a `main` y en cada pull request.

## Despliegue (Vercel)

El RSS de Letterboxd **no permite CORS** y la key de TMDB no debe ir en el bundle, así que en producción la app usa funciones serverless listas para Vercel: `api/rss.js`, `api/resolve.js`, `api/watchlist.js`, `api/availability.js`, `api/leaving.js` y `api/tmdb.js` (enrutada por `vercel.json`).

1. Importa el repositorio en Vercel (detecta Vite automáticamente).
2. En **Settings → Environment Variables** define:
   - `TMDB_API_KEY` — tu key de TMDB. Si antes usabas `VITE_TMDB_API_KEY`, bórrala: ya no se usa y el prefijo `VITE_` la expondría.
   - `STREAMING_AVAILABILITY_API_KEY` — **opcional**: películas que se van pronto de Netflix.
   - `VITE_RSS_PROXY_URL` — **opcional**: en producción se usa `/api/rss` por defecto. Solo cámbialo si usas otro proxy.
3. Deploy. La app llamará a `/api/rss?user=<usuario>` y a `/api/tmdb/...`.

> **Si ves un error 401 de TMDB**, la variable `TMDB_API_KEY` no está definida (o es inválida) en el entorno de las funciones de Vercel. Corrígela y haz **Redeploy**.

En local solo necesitas `TMDB_API_KEY` en `.env`: `npm run dev` usa los proxies de `vite.config.js` (`/rss-proxy` y `/api/tmdb`).

> Como la key ya no se compila en el bundle, rótala en TMDB si la versión anterior estuvo publicada.

> En otro hosting, apunta `VITE_RSS_PROXY_URL` a tu propio proxy. Por defecto se le pasa `?user=<usuario>`; si la URL contiene `{user}`, se usa en modo path-style.

### Seguridad

- **Cabeceras** (`vercel.json`): CSP estricta (solo scripts propios; imágenes de Letterboxd, TMDB y flagcdn), `frame-ancestors 'none'`, `nosniff`, `Referrer-Policy` y `Permissions-Policy`. El script que aplica el tema vive en `public/theme-init.js` para no necesitar `'unsafe-inline'`.
- **API** (`api/*`): las respuestas llevan `Content-Security-Policy: default-src 'none'; sandbox` y un límite de peticiones por IP (20/min en el RSS, 120/min en la watchlist, 60 lotes/min en su disponibilidad, 20/min en enlaces cortos, 10/min en lo que se va de Netflix, 1500/min en TMDB para que quepa un historial importado). El límite es en memoria por instancia: para algo estricto, añade una regla de rate limit en el firewall de Vercel.
- **CORS**: `/api/rss` solo responde al mismo origen. Si sirves el frontend desde otro dominio, define `RSS_ALLOWED_ORIGIN` con ese origen.
- Si mueves algún proxy a otro dominio (`VITE_RSS_PROXY_URL` o `VITE_TMDB_PROXY_URL` absolutos), añádelo a `connect-src` en la CSP de `vercel.json`.

### Privacidad

- El export de Letterboxd se lee en el navegador y no se sube. A TMDB solo se le consultan, a través del proxy, los títulos y años.
- En IndexedDB quedan el historial importado, las entradas acumuladas de cada feed y los datos de TMDB. «Olvidar datos importados» borra el historial y los datos de TMDB; «Borrar lo acumulado», las entradas de ese perfil.
- El service worker solo guarda los archivos de la app, nunca respuestas de las API.

## Decisiones de diseño

- **Menos vistas** — Se retiraron la vista Terminal, los gráficos de matriz y medidores, el holograma de directores y los sectores de países: repetían los mismos datos con peor lectura.
- **Orden del perfil** — Resumen, evolución y géneros van antes de las películas; el índice sigue el orden de la página.

## Estructura

```
api/
├── rss.js                   # Proxy serverless del RSS (Vercel)
├── tmdb.js                  # Proxy serverless de TMDB (Vercel)
├── availability.js          # Streaming de un lote de películas (Vercel)
├── watchlist.js             # Watchlist pública en JSON, por páginas (Vercel)
├── resolve.js               # Usuario de un enlace boxd.it (Vercel)
├── leaving.js               # Lo que se va de Netflix (Vercel)
└── _lib/
    ├── apiHeaders.js        # Cabeceras de seguridad y respuesta 429
    ├── rateLimit.js         # Límite de peticiones por IP
    ├── availability.js      # Consulta un lote en TMDB (prod y dev)
    ├── leaving.js           # Consulta Streaming Availability API (prod y dev)
    ├── shortLink.js         # Resuelve boxd.it (prod y dev)
    ├── tmdbUpstream.js      # Rutas permitidas de TMDB (prod y dev)
    └── watchlistPage.js     # Lee una página de la watchlist (prod y dev)

pwa/
├── sw.js                    # Plantilla del service worker
└── serviceWorkerPlugin.js   # Lo genera en cada build

src/
├── App.jsx                  # Componente principal
├── HighLowGame.jsx          # Página Mayor o menor (#higher-lower)
├── main.jsx                 # Punto de entrada
├── index.css                # Estilos globales
├── components/              # Componentes React
│   ├── AppHeader.jsx        # Cabecera y navegación
│   ├── AppFooter.jsx        # Pie con atribución (Letterboxd, TMDB)
│   ├── SearchSection.jsx    # Búsqueda de usuario
│   ├── RecentProfiles.jsx   # Perfiles recientes
│   ├── EmptyLanding.jsx     # Pantalla inicial sin perfil
│   ├── ImportHistory.jsx    # Importar el export de Letterboxd
│   ├── LoadProgress.jsx     # Avance de una carga larga
│   ├── HistoryPanel.jsx     # Datos de historiales largos
│   ├── GamesCta.jsx         # Accesos a los juegos
│   ├── ProfileOverview.jsx  # Titular, datos clave y «Copiar enlace»
│   ├── SectionNav.jsx       # Índice fijo de secciones
│   ├── Panel/               # Panel y SegmentedControl compartidos
│   ├── MovieViews.jsx       # Bento / Línea de tiempo
│   ├── MovieFilters.jsx     # Filtros de «Ver todas»
│   ├── MovieDrilldown.jsx   # Películas de un género, persona, país o plataforma
│   ├── DataPanels.jsx       # Contenedor de paneles de análisis
│   ├── HowCalculated.jsx    # Explicación desplegable «Cómo se calcula»
│   ├── Skeleton.jsx         # Placeholders de carga
│   ├── PosterImage.jsx      # Póster con carga diferida
│   ├── PersonAvatar.jsx     # Foto o iniciales de una persona
│   ├── StarRating.jsx       # Calificación en estrellas
│   ├── KeepAlive.jsx        # Conserva el estado de los juegos entre pestañas
│   ├── ErrorBoundary.jsx    # Pantalla de error inesperado
│   ├── ErrorNotice.jsx      # Aviso de error con reintento
│   ├── BentoGrid/           # Cuadrícula bento
│   ├── StatsSummary/        # Resumen e histograma de calificaciones
│   ├── MonthlyPanel/        # Evolución por mes o año
│   ├── GenrePanel/          # Gráficos de géneros
│   ├── DirectorsPanel/      # Paneles de directores
│   ├── ActorsPanel/         # Paneles de actores
│   ├── CountriesPanel/      # Paneles de países
│   ├── PlatformsPanel/      # Plataformas de streaming
│   ├── TopRatedPanel/       # Mejor calificados del perfil
│   ├── OpinionsPanel/       # Opiniones impopulares (vs TMDB)
│   ├── WatchlistPage/       # Streaming de la watchlist (#watchlist)
│   └── Quiz/                # Página de quiz (#quiz)
├── hooks/                   # Custom hooks
│   ├── useLetterboxdFeed.js # Fetch y parse de RSS
│   ├── useTMDBMetadata.js   # Fetch de metadatos TMDB
│   ├── useWatchlist.js      # Watchlist con sus plataformas
│   ├── useLeavingSoon.js    # Lo que se va de Netflix
│   ├── useActiveSection.js  # Sección que se está leyendo
│   ├── usePreference.js     # Vistas elegidas, en localStorage
│   ├── useHashRoute.js      # Páginas por hash (#watchlist, #quiz, #higher-lower)
│   ├── useGridColumns.js    # Columnas según el ancho disponible
│   ├── useTheme.js          # Tema claro/oscuro con persistencia
│   └── useOverscrollColor.js # Color del rebote de overscroll
├── services/                # Servicios API
│   ├── http.js              # Reintentos y concurrencia compartidos
│   ├── letterboxd.js        # Usuarios, enlaces y contenido del feed
│   ├── letterboxdFeed.js    # Carga y parseo del RSS
│   ├── letterboxdExport.js  # Lectura del export (ZIP o CSV)
│   ├── localStore.js        # Almacén sobre IndexedDB
│   ├── metadataStore.js     # Datos de TMDB guardados
│   ├── feedHistory.js       # Entradas acumuladas del feed
│   ├── importStore.js       # Historial importado
│   ├── leaving.js           # Cliente de lo que se va de Netflix
│   ├── watchlist.js         # Cliente de la watchlist
│   └── tmdb.js              # Cliente TMDB
├── constants/               # Constantes y mapeos
├── i18n/                    # Idioma activo y diccionarios (es, en)
├── test/setup.js            # Setup de Vitest (jest-dom)
└── utils/                   # Utilidades
```

## Licencia

El código se publica bajo la licencia MIT.

La tipografía Milker (`public/fonts/Milker.woff2`) no está incluida en esa licencia. Es © 2023 Brandsemut, conserva sus propios términos y su autor la ofrece gratis solo para uso personal: el uso comercial o promocional requiere [una licencia aparte](https://brandsemut.com/product/milker/).
