import { lazy, Suspense, useEffect, useEffectEvent, useRef, useState } from "react"
import WatchlistPage from "./components/WatchlistPage/WatchlistPage.jsx"
import AppHeader from "./components/AppHeader.jsx"
import AppFooter from "./components/AppFooter.jsx"
import SearchSection from "./components/SearchSection.jsx"
import MovieViews from "./components/MovieViews.jsx"
import ProfileOverview from "./components/ProfileOverview.jsx"
import SectionNav from "./components/SectionNav.jsx"
import DataPanels from "./components/DataPanels.jsx"
import EmptyLanding from "./components/EmptyLanding.jsx"
import ErrorNotice from "./components/ErrorNotice.jsx"
import KeepAlive from "./components/KeepAlive.jsx"
import { BentoSkeleton, PageSkeleton } from "./components/Skeleton.jsx"
import { useLetterboxdFeed } from "./hooks/useLetterboxdFeed.js"
import { useTMDBMetadata } from "./hooks/useTMDBMetadata.js"
import { useHashRoute } from "./hooks/useHashRoute.js"
import { useOverscrollColor } from "./hooks/useOverscrollColor.js"
import { useTheme } from "./hooks/useTheme.js"
import { mergeMetadata } from "./utils/mergeMetadata.js"
import { addRecentProfile, readRecentProfiles, saveRecentProfiles } from "./utils/recentProfiles.js"
import { readProfileParam, writeProfileParam } from "./utils/profileUrl.js"
import { useLanguage, useMessages } from "./i18n/index.js"

// Páginas secundarias: se descargan al abrirlas, o antes, al apuntar a su pestaña.
const PAGE_LOADERS = {
  quiz: () => import("./components/Quiz/Quiz.jsx"),
  "higher-lower": () => import("./HighLowGame.jsx"),
}
const Quiz = lazy(PAGE_LOADERS.quiz)
const HighLowGame = lazy(PAGE_LOADERS["higher-lower"])

const preloadPage = (page) => {
  // Si falla, `lazy` lo reintenta al abrir la página.
  PAGE_LOADERS[page]?.().catch(() => {})
}

export default function App() {
  const t = useMessages()
  const language = useLanguage()
  // Con un enlace compartido (?user=) el buscador arranca con ese usuario.
  const [url, setUrl] = useState(() => readProfileParam() || "")
  const [movieViewMode, setMovieViewMode] = useState("bento")
  const [recentProfiles, setRecentProfiles] = useState(readRecentProfiles)
  const [route, navigate] = useHashRoute()
  const mainRef = useRef(null)
  useOverscrollColor()
  const [theme, toggleTheme] = useTheme()

  const {
    movies,
    loading: feedLoading,
    error,
    canRetry,
    username,
    fetchMovies: fetchFeed,
    cancelFeed,
    resetFeed,
    setMovies,
  } = useLetterboxdFeed()

  const {
    genres,
    directors,
    actors,
    countries,
    platforms,
    photos,
    coverage,
    loading: metaLoading,
    error: genreError,
    fetchMetadata,
    resetMetadata,
  } = useTMDBMetadata()

  useEffect(() => {
    saveRecentProfiles(recentProfiles)
  }, [recentProfiles])

  const loadMetadata = async (feedMovies) => {
    // Null si falló o si otra carga la reemplazó.
    const metadata = await fetchMetadata(
      feedMovies.map(({ title, year, tmdbId }) => ({ title, year, tmdbId })),
    )
    if (metadata) setMovies((prev) => mergeMetadata(prev, metadata.rawResults))
  }

  const handleFetch = async (input) => {
    // SearchSection llama con el evento del click; los perfiles con un string.
    const target = (typeof input === "string" ? input : url).trim()

    // Null si falló o fue reemplazada: el perfil anterior sigue intacto.
    const feed = await fetchFeed(target)
    if (!feed) return

    // Solo se recuerdan perfiles cuyo feed cargó.
    setRecentProfiles((prev) => addRecentProfile(prev, feed.username))
    // También solo entonces va a la URL, para poder compartirla o recargar.
    writeProfileParam(feed.username)

    resetMetadata()
    await loadMetadata(feed.movies)
  }

  const selectProfile = (user) => {
    setUrl(user)
    handleFetch(user)
  }

  const removeRecentProfile = (user) => {
    setRecentProfiles((prev) => prev.filter((profile) => profile !== user))
  }

  const clearProfile = () => {
    setUrl("")
    resetFeed()
    resetMetadata()
  }

  const resetToStart = () => {
    navigate("profile")
    // navigate conserva el query; aquí el usuario sobra.
    writeProfileParam(null, { replace: true })
    clearProfile()
  }

  // Los efectos de abajo siempre usan la última versión sin re-suscribirse.
  const syncProfile = useEffectEvent(() => {
    const user = readProfileParam()
    if (user === username) return
    if (user) selectProfile(user)
    else clearProfile()
  })

  // Carga el perfil de la URL (enlace compartido o recarga, incluso en #quiz)
  // y sigue a atrás/adelante: solo cambia algo si cambió el usuario, no al
  // moverse entre pestañas del mismo perfil.
  useEffect(() => {
    const sync = () => syncProfile()
    sync()
    window.addEventListener("popstate", sync)
    return () => window.removeEventListener("popstate", sync)
  }, [])

  useEffect(() => {
    document.title = username && movies.length > 0 ? t.app.profileTitle(username) : t.document.title
  }, [t, username, movies.length])

  // `title` conserva el del feed, que es con el que se emparejan los metadatos.
  const displayMovies =
    language === "es" ? movies.map((m) => (m.titleEs ? { ...m, title: m.titleEs } : m)) : movies

  const showGenrePanel = movies.length > 0 || metaLoading
  // Sin feed cargado (p. ej. al recargar en #quiz) solo existe el perfil.
  const hasMovies = movies.length > 0
  const page = hasMovies ? route : "profile"

  return (
    <div
      className="rd-app"
      style={{
        color: "var(--c-text)",
        fontFamily: "var(--font-mono)",
        padding: "0",
      }}
    >
      {/* Sin cambiar el hash: useHashRoute lo usa para la página activa. */}
      <a
        href="#contenido"
        className="rd-skip-link"
        onClick={(e) => {
          e.preventDefault()
          mainRef.current?.focus()
        }}
      >
        {t.app.skipToContent}
      </a>

      <AppHeader
        page={page}
        showTabs={hasMovies}
        theme={theme}
        onNavigate={navigate}
        onPreload={preloadPage}
        onReset={resetToStart}
        onToggleTheme={toggleTheme}
      />

      <main ref={mainRef} id="contenido" tabIndex={-1} style={{ outline: "none", flex: 1 }}>
        {/* El perfil solo se oculta para conservar su estado entre pestañas. */}
        <div hidden={page !== "profile"}>
          <SearchSection
            url={url}
            loading={feedLoading}
            compact={hasMovies}
            recentProfiles={recentProfiles.filter((p) => p !== username)}
            onUrlChange={setUrl}
            onFetch={handleFetch}
            onCancel={cancelFeed}
            onProfileSelect={selectProfile}
            onProfileRemove={removeRecentProfile}
          />

          {error && (
            <ErrorNotice message={error} onRetry={canRetry ? () => handleFetch(url) : undefined} />
          )}

          {feedLoading && !hasMovies && <BentoSkeleton />}

          {hasMovies && (
            <>
              <ProfileOverview
                movies={displayMovies}
                genres={genres}
                username={username}
                loading={metaLoading}
              />
              <SectionNav showTmdbSections={!genreError} />
              <MovieViews
                key={username}
                movies={displayMovies}
                movieViewMode={movieViewMode}
                username={username}
                onViewModeChange={setMovieViewMode}
              />
            </>
          )}

          <DataPanels
            showGenrePanel={showGenrePanel}
            movies={displayMovies}
            genres={genres}
            directors={directors}
            actors={actors}
            countries={countries}
            platforms={platforms}
            photos={photos}
            coverage={coverage}
            loadingGenres={metaLoading}
            genreError={genreError}
            onRetryMetadata={() => loadMetadata(movies)}
          />

          <EmptyLanding
            loading={feedLoading}
            movies={movies}
            error={error}
            recentProfiles={recentProfiles}
            onProfileSelect={selectProfile}
            onProfileRemove={removeRecentProfile}
          />
        </div>

        {hasMovies && (
          <KeepAlive key={`watchlist:${username}`} active={page === "watchlist"}>
            <WatchlistPage username={username} profileLoading={metaLoading} />
          </KeepAlive>
        )}

        {/* Las partidas se conservan entre pestañas y se reinician por perfil. */}
        {hasMovies && (
          <KeepAlive key={`higher-lower:${username}`} active={page === "higher-lower"}>
            <Suspense fallback={<PageSkeleton />}>
              <HighLowGame
                movies={displayMovies}
                username={username}
                loading={metaLoading}
                active={page === "higher-lower"}
                onBack={() => navigate("profile")}
              />
            </Suspense>
          </KeepAlive>
        )}

        {hasMovies && (
          <KeepAlive key={`quiz:${username}`} active={page === "quiz"}>
            <Suspense fallback={<PageSkeleton />}>
              <Quiz
                movies={displayMovies}
                username={username}
                loading={metaLoading}
                onBack={() => navigate("profile")}
              />
            </Suspense>
          </KeepAlive>
        )}
      </main>

      <AppFooter />
    </div>
  )
}
