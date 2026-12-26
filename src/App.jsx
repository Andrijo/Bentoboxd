import { lazy, Suspense, useEffect, useEffectEvent, useRef, useState } from "react"
import AppHeader from "./components/AppHeader.jsx"
import AppFooter from "./components/AppFooter.jsx"
import SearchSection from "./components/SearchSection.jsx"
import MovieViews from "./components/MovieViews.jsx"
import ProfileOverview from "./components/ProfileOverview.jsx"
import SectionNav from "./components/SectionNav.jsx"
import DataPanels from "./components/DataPanels.jsx"
import GamesCta from "./components/GamesCta.jsx"
import EmptyLanding from "./components/EmptyLanding.jsx"
import ErrorNotice from "./components/ErrorNotice.jsx"
import YearSelect from "./components/YearSelect.jsx"
import KeepAlive from "./components/KeepAlive.jsx"
import { BentoSkeleton, PageSkeleton } from "./components/Skeleton.jsx"
import { useLetterboxdFeed } from "./hooks/useLetterboxdFeed.js"
import { useTMDBMetadata } from "./hooks/useTMDBMetadata.js"
import { useHashRoute } from "./hooks/useHashRoute.js"
import { useOverscrollColor } from "./hooks/useOverscrollColor.js"
import { usePreference } from "./hooks/usePreference.js"
import { MOVIE_VIEWS } from "./constants/movieViews.js"
import { useTheme } from "./hooks/useTheme.js"
import { forgetHistory } from "./services/feedHistory.js"
import { forgetImport, readImport, saveImport } from "./services/importStore.js"
import { mergeMetadata } from "./utils/mergeMetadata.js"
import { addRecentProfile, readRecentProfiles, saveRecentProfiles } from "./utils/recentProfiles.js"
import { readProfileParam, writeProfileParam } from "./utils/profileUrl.js"
import { watchedIn, watchedYears } from "./utils/watchedYears.js"
import { useLanguage, useMessages } from "./i18n/index.js"

// Páginas secundarias: se descargan al abrirlas, o antes, al apuntar a su pestaña.
const PAGE_LOADERS = {
  watchlist: () => import("./components/WatchlistPage/WatchlistPage.jsx"),
  quiz: () => import("./components/Quiz/Quiz.jsx"),
  "higher-lower": () => import("./HighLowGame.jsx"),
}
const WatchlistPage = lazy(PAGE_LOADERS.watchlist)
const Quiz = lazy(PAGE_LOADERS.quiz)
const HighLowGame = lazy(PAGE_LOADERS["higher-lower"])

const NO_TABS = []
const TABS = ["profile", "watchlist", "quiz", "higher-lower"]

const preloadPage = (page) => {
  // Si falla, `lazy` lo reintenta al abrir la página.
  PAGE_LOADERS[page]?.().catch(() => {})
}

export default function App() {
  const t = useMessages()
  const language = useLanguage()
  // Con un enlace compartido (?user=) el buscador arranca con ese usuario.
  const [url, setUrl] = useState(() => readProfileParam() || "")
  const [movieViewMode, setMovieViewMode] = usePreference("movies", MOVIE_VIEWS)
  const [recentProfiles, setRecentProfiles] = useState(readRecentProfiles)
  const [route, navigate] = useHashRoute()
  const [savedImport, setSavedImport] = useState(null)
  // Los juegos usan todo el historial o solo lo visto en un año.
  const [gameYear, setGameYear] = useState("")
  const mainRef = useRef(null)
  useOverscrollColor()
  const [theme, toggleTheme] = useTheme()

  const {
    movies: feedMovies,
    scope,
    reviewCount,
    loading: feedLoading,
    error,
    canRetry,
    username,
    fetchMovies: fetchFeed,
    cancelFeed,
    resetFeed,
    openImport,
  } = useLetterboxdFeed()

  const {
    genres,
    directors,
    actors,
    countries,
    platforms,
    photos,
    coverage,
    rawResults,
    progress,
    loading: metaLoading,
    error: genreError,
    fetchMetadata,
    pauseMetadata,
    resetMetadata,
  } = useTMDBMetadata()

  useEffect(() => {
    saveRecentProfiles(recentProfiles)
  }, [recentProfiles])

  useEffect(() => {
    readImport().then(setSavedImport)
  }, [])

  const loadMetadata = (list) =>
    fetchMetadata(list.map(({ title, year, tmdbId }) => ({ title, year, tmdbId })))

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

    setGameYear("")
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

  const showImport = (imported) => {
    setUrl("")
    openImport(imported)
    // Un export no se puede compartir por enlace.
    writeProfileParam(null)
    setGameYear("")
    resetMetadata()
    loadMetadata(imported.movies)
  }

  const importHistory = (imported) => {
    setSavedImport(imported)
    saveImport(imported)
    showImport(imported)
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

  const forgetSaved = async () => {
    if (scope === "export") {
      resetToStart()
      setSavedImport(null)
      await forgetImport()
      return
    }
    await forgetHistory(username)
    // Vuelve a lo que trae el feed.
    await handleFetch(username)
  }

  // Los efectos de abajo siempre usan la última versión sin re-suscribirse.
  const syncProfile = useEffectEvent(() => {
    const user = readProfileParam()
    // Un export no va en la URL.
    if (user === (scope === "export" ? null : username)) return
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
    document.title =
      username && feedMovies.length > 0 ? t.app.profileTitle(username) : t.document.title
  }, [t, username, feedMovies.length])

  const movies = rawResults ? mergeMetadata(feedMovies, rawResults) : feedMovies
  // `title` conserva el del feed, que es con el que se emparejan los metadatos.
  const displayMovies =
    language === "es" ? movies.map((m) => (m.titleEs ? { ...m, title: m.titleEs } : m)) : movies

  // Sin feed cargado (p. ej. al recargar en #quiz) solo existe el perfil.
  const hasMovies = movies.length > 0
  // La watchlist se lee de Letterboxd: un CSV suelto no dice de quién es.
  const tabs = hasMovies ? TABS.filter((tab) => username || tab !== "watchlist") : NO_TABS
  const page = tabs.includes(route) ? route : "profile"
  const profileKey = `${scope === "export" ? "export" : "feed"}:${username}`

  const years = scope === "feed" ? [] : watchedYears(displayMovies)
  const gameMovies = watchedIn(displayMovies, gameYear)
  const gameYearSelect = years.length > 1 && (
    <div className="rd-game-year">
      <YearSelect
        label={t.filters.watched}
        allLabel={t.filters.allHistory}
        years={years}
        value={gameYear}
        onChange={setGameYear}
      />
    </div>
  )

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
        tabs={tabs}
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
                scope={scope}
                loading={metaLoading && !progress}
                onForget={forgetSaved}
              />
              <SectionNav showTmdbSections={!genreError} showHistory={scope !== "feed"} />
              <DataPanels
                movies={displayMovies}
                genres={genres}
                directors={directors}
                actors={actors}
                countries={countries}
                platforms={platforms}
                photos={photos}
                coverage={coverage}
                progress={progress}
                scope={scope}
                reviewCount={reviewCount}
                loading={metaLoading}
                error={genreError}
                onRetry={() => loadMetadata(feedMovies)}
                onPause={pauseMetadata}
              >
                <MovieViews
                  key={profileKey}
                  movies={displayMovies}
                  movieViewMode={movieViewMode}
                  onViewModeChange={setMovieViewMode}
                />
              </DataPanels>
              <GamesCta onNavigate={navigate} onPreload={preloadPage} />
            </>
          )}

          <EmptyLanding
            loading={feedLoading}
            movies={feedMovies}
            error={error}
            recentProfiles={recentProfiles}
            onProfileSelect={selectProfile}
            onProfileRemove={removeRecentProfile}
            savedImport={savedImport}
            onImport={importHistory}
            onOpenSavedImport={() => showImport(savedImport)}
          />
        </div>

        {tabs.includes("watchlist") && (
          <KeepAlive key={`watchlist:${username}`} active={page === "watchlist"}>
            <Suspense fallback={<PageSkeleton />}>
              <WatchlistPage username={username} profileLoading={metaLoading} />
            </Suspense>
          </KeepAlive>
        )}

        {/* Las partidas se conservan entre pestañas y se reinician por perfil. */}
        {hasMovies && (
          <KeepAlive key={`higher-lower:${profileKey}`} active={page === "higher-lower"}>
            {gameYearSelect}
            <Suspense fallback={<PageSkeleton />}>
              <HighLowGame
                key={gameYear}
                movies={gameMovies}
                username={username}
                loading={metaLoading}
                active={page === "higher-lower"}
                onBack={() => navigate("profile")}
              />
            </Suspense>
          </KeepAlive>
        )}

        {hasMovies && (
          <KeepAlive key={`quiz:${profileKey}`} active={page === "quiz"}>
            {gameYearSelect}
            <Suspense fallback={<PageSkeleton />}>
              <Quiz
                key={gameYear}
                movies={gameMovies}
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
