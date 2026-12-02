import { useEffect, useState } from 'react';
import { BrowserRouter, Link, Route, Routes, useNavigate } from 'react-router-dom';
import { AuthModal } from './components/AuthModal';
import { BrandLogoMark } from './components/BrandLogo';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GoalToastContainer } from './components/GoalToastContainer';
import { HymkooraRobotWidget } from './components/HymkooraRobotWidget';
import { MobileBottomNav } from './components/MobileBottomNav';
import { OfflineIndicator } from './components/OfflineIndicator';
import { RightPanel } from './components/RightPanel';
import { SearchModal } from './components/SearchModal';
import { Sidebar } from './components/Sidebar';
import { SiteAnnouncementBanner } from './components/SiteAnnouncementBanner';
import { TopNav } from './components/TopNav';
import { AuthProvider } from './context/AuthContext';
import { FavoritesProvider } from './context/FavoritesContext';
import { LiveNotificationsProvider } from './context/LiveNotificationsContext';
import { LocaleProvider, useLocale } from './context/LocaleContext';
import { LogoOverridesProvider } from './context/LogoOverridesContext';
import { SettingsProvider } from './context/SettingsContext';
import { ThemeProvider } from './context/ThemeContext';
import { useDocumentSEO } from './hooks/useDocumentSEO';
import { AccountPage } from './pages/AccountPage';
import { AdminPage } from './pages/AdminPage';
import { AssistantPage } from './pages/AssistantPage';
import { CalendarPage } from './pages/CalendarPage';
import { CommunityPage } from './pages/CommunityPage';
import { DownloadAppPage } from './pages/DownloadAppPage';
import { FavoritesPage } from './pages/FavoritesPage';
import { FreeWatchPage } from './pages/FreeWatchPage';
import HymkooraTV from './pages/HymkooraTV';
import { HomePage } from './pages/HomePage';
import { LeagueDetailPage } from './pages/LeagueDetailPage';
import { LeaguesDirectoryPage } from './pages/LeaguesDirectoryPage';
import { LineupsPage } from './pages/LineupsPage';
import { LivePage } from './pages/LivePage';
import { LiveVideoPage } from './pages/LiveVideoPage';
import { MatchDetailPage } from './pages/MatchDetailPage';
import { NationalTeamsPage } from './pages/NationalTeamsPage';
import { NewsPage } from './pages/NewsPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { PlayerDetailPage } from './pages/PlayerDetailPage';
import { PlayersPage } from './pages/PlayersPage';
import { ResultsPage } from './pages/ResultsPage';
import { RobotPage } from './pages/RobotPage';
import { SettingsPage } from './pages/SettingsPage';
import { StadiumsPage } from './pages/StadiumsPage';
import { StandingsCalculatorPage } from './pages/StandingsCalculatorPage';
import { StatsPage } from './pages/StatsPage';
import { TeamComparatorPage } from './pages/TeamComparatorPage';
import { TeamDetailPage } from './pages/TeamDetailPage';
import { TeamsDirectoryPage } from './pages/TeamsDirectoryPage';
import { TodayMatchesPage } from './pages/TodayMatchesPage';
import { TransfersPage } from './pages/TransfersPage';
import { UpcomingPage } from './pages/UpcomingPage';
import { WhereToWatchPage } from './pages/WhereToWatchPage';
import { WomensFootballPage } from './pages/WomensFootballPage';
import { WorldCountriesPage } from './pages/WorldCountriesPage';
import { WorldOverviewPage } from './pages/WorldOverviewPage';

function AppShell() {
  useDocumentSEO();
  const navigate = useNavigate();
  const { activeZone, resolvedTimeZone, t } = useLocale();
  const [searchOpen, setSearchOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    const onCustomNavigate = (e: Event) => {
      const targetUrl = (e as CustomEvent<string>).detail;
      if (typeof targetUrl === 'string' && targetUrl.startsWith('/')) {
        navigate(targetUrl);
      }
    };
    const onSwMessage = (e: MessageEvent) => {
      const payload = e.data as { type?: string; url?: string } | undefined;
      if (
        payload?.type === 'HYMKOORA_NAVIGATE' &&
        typeof payload.url === 'string' &&
        payload.url.startsWith('/')
      ) {
        navigate(payload.url);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('hymkoora:navigate', onCustomNavigate);
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', onSwMessage);
    }
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('hymkoora:navigate', onCustomNavigate);
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', onSwMessage);
      }
    };
  }, [navigate]);

  return (
    <div className="min-h-screen flex flex-col overflow-x-hidden bg-[#05080f] text-slate-100">
      <TopNav
        onOpenSearch={() => setSearchOpen(true)}
        onOpenDrawer={() => setDrawerOpen(true)}
      />

      <div className="flex-1 w-full max-w-[1440px] mx-auto flex">
        <Sidebar mobileOpen={drawerOpen} onCloseMobile={() => setDrawerOpen(false)} />

        <main className="flex-1 min-w-0 px-3 sm:px-5 lg:px-6 py-4 pb-24 lg:pb-10">
          <SiteAnnouncementBanner />

          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/partidos-hoy" element={<TodayMatchesPage />} />
            <Route path="/vista-general" element={<WorldOverviewPage />} />
            <Route path="/directo" element={<LivePage />} />
            <Route path="/proximos" element={<UpcomingPage />} />
            <Route path="/resultados" element={<ResultsPage />} />
            <Route path="/calendario" element={<CalendarPage />} />
            <Route path="/competiciones" element={<LeaguesDirectoryPage />} />
            <Route path="/ligas" element={<LeaguesDirectoryPage />} />
            <Route path="/logos-ligas" element={<LeaguesDirectoryPage />} />
            <Route
              path="/clasificaciones"
              element={<LeaguesDirectoryPage standingsMode />}
            />
            <Route path="/calculadora" element={<StandingsCalculatorPage />} />
            <Route path="/calculadora-tabla" element={<StandingsCalculatorPage />} />
            <Route path="/selecciones" element={<NationalTeamsPage />} />
            <Route path="/paises" element={<WorldCountriesPage />} />
            <Route path="/equipos" element={<TeamsDirectoryPage />} />
            <Route path="/alineaciones" element={<LineupsPage />} />
            <Route path="/alineaciones/:id" element={<LineupsPage />} />
            <Route path="/jugadores" element={<PlayersPage />} />
            <Route path="/jugador/:id" element={<PlayerDetailPage />} />
            <Route path="/estadisticas" element={<StatsPage />} />
            <Route path="/estadisticas-mundiales" element={<StatsPage />} />
            <Route path="/noticias" element={<NewsPage />} />
            <Route path="/fichajes" element={<TransfersPage />} />
            <Route path="/estadios" element={<StadiumsPage />} />
            <Route path="/futbol-femenino" element={<WomensFootballPage />} />
            <Route path="/comparador" element={<TeamComparatorPage />} />
            <Route path="/liga/:id" element={<LeagueDetailPage />} />
            <Route path="/partido/:id" element={<MatchDetailPage />} />
            <Route path="/equipo/:id" element={<TeamDetailPage />} />
            <Route path="/favoritos" element={<FavoritesPage />} />
            <Route path="/notificaciones" element={<NotificationsPage />} />
            <Route path="/robot" element={<RobotPage />} />
            <Route path="/donde-ver" element={<WhereToWatchPage />} />
            <Route path="/tv-en-directo" element={<WhereToWatchPage />} />
            <Route path="/ver-en-directo-gratis" element={<FreeWatchPage />} />
            <Route path="/ver-gratis" element={<FreeWatchPage />} />
            <Route path="/comunidad" element={<CommunityPage />} />
            <Route path="/asistente" element={<AssistantPage />} />
            <Route path="/cuenta" element={<AccountPage />} />
            <Route path="/admin" element={<AdminPage />} />
            <Route path="/video" element={<LiveVideoPage />} />
            <Route path="/hymkoora-tv" element={<HymkooraTV />} />
            <Route path="/guia-tv" element={<HymkooraTV />} />
            <Route path="/descargar-app" element={<DownloadAppPage />} />
            <Route path="/configuracion" element={<SettingsPage />} />
            <Route path="*" element={<HomePage />} />
          </Routes>

          <footer className="mt-10 p-5 rounded-xl bg-[#0a1222] border border-[#1d2c4a] flex flex-col gap-4 text-xs text-slate-300">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <BrandLogoMark className="w-7 h-7 shrink-0 ring-1 ring-[#f5c451]/60" />
                <div>
                  <span className="font-display font-extrabold text-white">
                    HYM<span className="text-[#00a3ff]">KOORA</span>
                  </span>
                  <span aria-hidden="true" className="mx-2 text-[#f5c451]">
                    ·
                  </span>
                  <span>
                    {t('footerSlogan')} · {t('scheduleAdaptedTo')}{' '}
                    {activeZone.timeZone === 'auto' ? resolvedTimeZone : activeZone.label}
                  </span>
                  <span aria-hidden="true" className="mx-2 text-slate-600">
                    ·
                  </span>
                  <a
                    href="mailto:hymkoora@gmail.com"
                    className="text-[#f5c451] hover:underline font-semibold"
                  >
                    hymkoora@gmail.com
                  </a>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-[#0066ff]/20 flex flex-wrap items-center gap-x-4 gap-y-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#00a3ff]">
                Redes oficiales HYM_YT:
              </span>
              {[
                { href: 'https://www.instagram.com/hym_yt1/', label: 'Instagram HYM_YT' },
                { href: 'https://www.tiktok.com/@hym_yt?_r=1&_t=ZN-99AkqwhztI8', label: 'TikTok HYM_YT' },
                { href: 'https://youtube.com/@hym_yt?si=Lze5uShbwS17cXrz', label: 'YouTube HYM_YT' },
                { href: 'https://linkbio.co/7121709GonuVI', label: 'Todas mis redes' },
                { href: 'https://kick.com/hym-yt', label: 'Kick en directo' },
                { href: 'https://hym-yt.ai.studio', label: 'Web oficial HYM_YT' },
                { href: 'https://hymkoora.ai.studio', label: 'Calendario HYMKOORA' },
              ].map((social) => (
                <a
                  key={social.href}
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-slate-200 hover:text-[#00a3ff] font-medium transition-colors"
                >
                  {social.label}
                </a>
              ))}
            </div>

            <div className="pt-3 border-t border-[#0066ff]/20 flex flex-wrap items-center gap-x-4 gap-y-2">
              <Link to="/" className="hover:text-[#00a3ff]">
                {t('navHome')}
              </Link>
              <Link to="/partidos-hoy" className="hover:text-[#00a3ff]">
                {t('navTodayMatches')}
              </Link>
              <Link to="/directo" className="hover:text-[#00a3ff]">
                {t('navLive')}
              </Link>
              <Link to="/calendario" className="hover:text-[#00a3ff]">
                {t('navCalendar')}
              </Link>
              <Link to="/resultados" className="hover:text-[#00a3ff]">
                {t('navResults')}
              </Link>
              <Link to="/clasificaciones" className="hover:text-[#00a3ff]">
                {t('navStandings')}
              </Link>
              <Link to="/calculadora" className="text-[#f5c451] hover:underline font-semibold">
                {t('navCalculator')}
              </Link>
              <Link to="/equipos" className="hover:text-[#00a3ff]">
                {t('navTeams')}
              </Link>
              <Link to="/alineaciones" className="text-[#00a3ff] hover:underline font-semibold">
                {t('navLineups')}
              </Link>
              <Link to="/competiciones" className="hover:text-[#00a3ff]">
                {t('navLeagues')}
              </Link>
              <Link to="/noticias" className="hover:text-[#00a3ff]">
                {t('navNews')}
              </Link>
              <Link to="/fichajes" className="text-[#00a3ff] hover:underline font-semibold">
                {t('navTransfers')}
              </Link>
              <Link to="/estadios" className="hover:text-[#00a3ff]">
                {t('navStadiums')}
              </Link>
              <Link to="/futbol-femenino" className="hover:text-[#00a3ff]">
                {t('navWomensFootball')}
              </Link>
              <Link to="/comparador" className="text-[#00a3ff] hover:underline font-semibold">
                {t('navComparator')}
              </Link>
              <Link to="/favoritos" className="hover:text-[#00a3ff]">
                {t('navFavorites')}
              </Link>
              <Link to="/jugadores" className="hover:text-[#00a3ff]">
                {t('navPlayers')}
              </Link>
              <Link to="/estadisticas-mundiales" className="hover:text-[#00a3ff]">
                {t('navStats')}
              </Link>
              <Link to="/notificaciones" className="hover:text-[#00a3ff]">
                {t('navNotifications')}
              </Link>
              <Link to="/video" className="hover:text-[#00a3ff]">
                {t('navVideos')}
              </Link>
              <Link to="/hymkoora-tv" className="text-[#00a3ff] hover:underline font-semibold">
                {t('navHymkooraTV')}
              </Link>
              <Link to="/donde-ver" className="hover:text-[#00a3ff]">
                {t('navTvLive')}
              </Link>
              <Link to="/ver-en-directo-gratis" className="text-[#00a3ff] hover:underline font-semibold">
                {t('navFreeWatch')}
              </Link>
              <Link to="/comunidad" className="text-[#00a3ff] hover:underline font-semibold">
                {t('navCommunity')}
              </Link>
              <Link to="/asistente" className="text-[#00a3ff] hover:underline font-semibold">
                {t('navRobot')}
              </Link>
              <Link to="/robot" className="hover:text-[#00a3ff]">
                {t('navLiveMonitor')}
              </Link>
              <Link to="/cuenta" className="text-[#00a3ff] hover:underline font-semibold">
                {t('navAccount')}
              </Link>
              <Link to="/configuracion" className="text-[#00a3ff] hover:underline font-semibold">
                {t('navSettings')}
              </Link>
              <Link to="/descargar-app" className="hover:text-[#00a3ff]">
                {t('navDownloadApp')}
              </Link>
            </div>
          </footer>
        </main>

        <RightPanel />
      </div>

      <MobileBottomNav />
      <SearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
      <AuthModal />
      <OfflineIndicator />
      <GoalToastContainer />
      <HymkooraRobotWidget />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <ThemeProvider>
          <LocaleProvider>
            <AuthProvider>
              <SettingsProvider>
                <FavoritesProvider>
                  <LiveNotificationsProvider>
                    <LogoOverridesProvider>
                      <AppShell />
                    </LogoOverridesProvider>
                  </LiveNotificationsProvider>
                </FavoritesProvider>
              </SettingsProvider>
            </AuthProvider>
          </LocaleProvider>
        </ThemeProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
