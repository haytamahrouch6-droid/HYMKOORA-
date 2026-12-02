import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Bell,
  ChevronDown,
  Lock,
  LogIn,
  Menu,
  Moon,
  Search,
  ShieldCheck,
  Sun,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLiveNotifications } from '../context/LiveNotificationsContext';
import { useLocale } from '../context/LocaleContext';
import { useTheme } from '../context/ThemeContext';
import type { TranslationKey } from '../lib/i18n';
import { BrandLogoMark, LeagueBadge } from './BrandLogo';
import { LocaleSwitcher } from './LocaleSwitcher';
import { COMPETICIONES_36, type Competition36Group } from '../lib/leagueLogos';

interface TopNavProps {
  onOpenSearch: () => void;
  onOpenDrawer: () => void;
}

const COMP_GROUPS: Competition36Group[] = [
  'Top Europa',
  'Marruecos',
  'Copas y Selecciones',
  'América',
  'Femenino',
  'Ascenso y Otras',
];

const CORE_LINKS: Array<{ to: string; key: TranslationKey; matchPaths: string[] }> = [
  { to: '/directo', key: 'navLive', matchPaths: ['/directo'] },
  { to: '/partidos-hoy', key: 'navMatches', matchPaths: ['/', '/partidos-hoy', '/calendario', '/resultados', '/proximos'] },
  { to: '/clasificaciones', key: 'navStandings', matchPaths: ['/clasificaciones', '/calculadora'] },
  { to: '/equipos', key: 'navTeams', matchPaths: ['/equipos', '/equipo', '/selecciones', '/paises'] },
  { to: '/jugadores', key: 'navPlayers', matchPaths: ['/jugadores', '/jugador'] },
];

const ALL_MENU_SECTIONS: Array<{ to: string; key: TranslationKey }> = [
  { to: '/', key: 'navHome' },
  { to: '/directo', key: 'navLive' },
  { to: '/calendario', key: 'navCalendar' },
  { to: '/competiciones', key: 'navCompetitions' },
  { to: '/clasificaciones', key: 'navStandings' },
  { to: '/equipos', key: 'navTeams' },
  { to: '/jugadores', key: 'navPlayers' },
  { to: '/alineaciones', key: 'navLineups' },
  { to: '/estadisticas-mundiales', key: 'navStats' },
  { to: '/noticias', key: 'navNews' },
  { to: '/fichajes', key: 'navTransfers' },
  { to: '/video', key: 'navVideos' },
  { to: '/hymkoora-tv', key: 'navHymkooraTV' },
  { to: '/estadios', key: 'navStadiums' },
  { to: '/futbol-femenino', key: 'navWomensFootball' },
  { to: '/favoritos', key: 'navFavorites' },
  { to: '/comparador', key: 'navComparator' },
  { to: '/comunidad', key: 'navCommunity' },
  { to: '/asistente', key: 'navRobot' },
  { to: '/cuenta', key: 'navAccount' },
  { to: '/configuracion', key: 'navSettings' },
];

export function TopNav({ onOpenSearch, onOpenDrawer }: TopNavProps) {
  const { pathname } = useLocation();
  const { user, isAdmin, pinLocked, openAuthModal } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { unreadCount } = useLiveNotifications();
  const { t } = useLocale();
  const [menuOpen, setMenuOpen] = useState(false);
  const [compsOpen, setCompsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const compsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMenuOpen(false);
    setCompsOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen && !compsOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (menuRef.current && !menuRef.current.contains(target)) {
        setMenuOpen(false);
      }
      if (compsRef.current && !compsRef.current.contains(target)) {
        setCompsOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        setCompsOpen(false);
      }
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen, compsOpen]);

  const isCompsActive =
    pathname.startsWith('/competiciones') ||
    pathname.startsWith('/ligas') ||
    pathname.startsWith('/liga/');

  return (
    <header className="sticky top-0 z-40 h-14 bg-[#05080f]/95 backdrop-blur-md border-b border-[#1d2c4a]">
      <div className="max-w-[1440px] mx-auto h-full px-3 lg:px-5 flex items-center justify-between gap-3">
        {/* Zone 1: Menu Toggle + Single-line Brand Wordmark */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenDrawer}
            className="lg:hidden min-h-[44px] min-w-[44px] -ml-1.5 flex items-center justify-center text-slate-300 hover:text-white transition-colors"
            aria-label="Abrir menú de navegación y ligas"
          >
            <Menu className="w-5 h-5" />
          </button>
          <Link
            to="/"
            className="flex items-center gap-2 text-base lg:text-[17px] font-display font-extrabold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#00a3ff] rounded"
          >
            <BrandLogoMark className="w-7 h-7 shrink-0 ring-1 ring-[#f5c451]/60" />
            <span>
              HYM<span className="text-[#00a3ff]">KOORA</span>
            </span>
          </Link>
        </div>

        {/* Zone 2: Core Single-line Links + COMPETICIONES (36) + Secciones Popover */}
        <nav
          aria-label="Navegación principal"
          className="hidden lg:flex items-center justify-center gap-1 xl:gap-1.5 text-[13px] font-semibold"
        >
          {CORE_LINKS.map((item) => {
            const active = item.matchPaths.some((p) =>
              p === '/' ? pathname === '/' : pathname === p || pathname.startsWith(`${p}/`),
            );
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`relative px-2 xl:px-2.5 py-4 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-[#00a3ff] ${
                  active ? 'text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                {t(item.key)}
                {active && (
                  <span className="absolute inset-x-2 bottom-0 h-[2.5px] rounded-full bg-gradient-to-r from-[#0066ff] via-[#00a3ff] to-[#f5c451]" />
                )}
              </Link>
            );
          })}

          {/* COMPETICIONES (36 ligas oficiales) */}
          <div ref={compsRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                setCompsOpen((v) => !v);
              }}
              aria-expanded={compsOpen}
              aria-haspopup="menu"
              className={`relative px-2.5 xl:px-3 py-2 rounded-lg text-[13px] font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
                compsOpen
                  ? 'bg-[#0066ff] text-white'
                  : isCompsActive
                    ? 'text-[#00a3ff] bg-[#0a1222]'
                    : 'text-slate-200 hover:text-white hover:bg-[#0a1222]'
              }`}
            >
              <span>COMPETICIONES</span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${compsOpen ? 'rotate-180' : ''}`} />
            </button>

            {compsOpen && (
              <div
                role="menu"
                className="fixed left-1/2 -translate-x-1/2 top-14 mt-1 w-[94vw] max-w-[920px] max-h-[80vh] overflow-y-auto rounded-xl bg-[#05080f] border border-[#0066ff]/50 shadow-2xl p-4 space-y-4 z-50"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#1d2c4a]">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#00a3ff]">
                      HYMKOORA · Todas las Ligas del Mundo
                    </div>
                    <div className="text-sm font-display font-bold text-white">
                      Competiciones Oficiales ({COMPETICIONES_36.length})
                    </div>
                  </div>
                  <Link
                    to="/competiciones"
                    onClick={() => setCompsOpen(false)}
                    className="px-3 py-1.5 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] text-white text-xs font-bold transition-colors"
                  >
                    Ver directorio mundial completo →
                  </Link>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {COMP_GROUPS.map((groupName) => {
                    const items = COMPETICIONES_36.filter((c) => c.group === groupName);
                    return (
                      <div key={groupName} className="space-y-1.5">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-[#f5c451] px-1">
                          {groupName} ({items.length})
                        </div>
                        <div className="space-y-1">
                          {items.map((comp) => {
                            const active = pathname === `/liga/${comp.id}`;
                            return (
                              <Link
                                key={comp.id}
                                to={`/liga/${comp.id}`}
                                role="menuitem"
                                onClick={() => setCompsOpen(false)}
                                className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs transition-colors ${
                                  active
                                    ? 'bg-[#0066ff] text-white font-semibold'
                                    : 'bg-[#0a1222] text-slate-200 hover:bg-[#101c33] hover:text-[#00a3ff]'
                                }`}
                              >
                                <LeagueBadge
                                  leagueId={comp.id}
                                  name={comp.name}
                                  country={comp.country}
                                  countryCode={comp.countryCode}
                                  logo={comp.logo}
                                  size="sm"
                                />
                                <span className="truncate flex-1">{comp.name}</span>
                                <span className="text-[10px] text-slate-400 shrink-0">
                                  {comp.country}
                                </span>
                              </Link>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setCompsOpen(false);
                setMenuOpen((v) => !v);
              }}
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              className={`px-2 xl:px-2.5 py-2 rounded-lg text-[13px] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
                menuOpen ? 'bg-[#0066ff] text-white' : 'text-slate-300 hover:text-white hover:bg-[#0a1222]'
              }`}
            >
              <span>{t('navSections')}</span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${menuOpen ? 'rotate-180' : ''}`} />
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="absolute left-1/2 -translate-x-1/2 top-full mt-2 w-[480px] max-w-[90vw] rounded-xl bg-[#05080f] border border-[#0066ff]/50 shadow-2xl p-3 grid grid-cols-2 sm:grid-cols-3 gap-1.5 z-50"
              >
                {ALL_MENU_SECTIONS.map((item) => {
                  const active =
                    item.to === '/'
                      ? pathname === '/'
                      : pathname === item.to || pathname.startsWith(`${item.to}/`);
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                      className={`px-2.5 py-2 rounded-lg text-xs transition-colors truncate ${
                        active
                          ? 'bg-[#0066ff] text-white font-semibold'
                          : 'bg-[#0a1222] text-slate-200 hover:bg-[#101c33] hover:text-[#00a3ff]'
                      }`}
                    >
                      {t(item.key)}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          <Link
            to="/cuenta"
            className={`relative px-2 xl:px-2.5 py-4 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-[#00a3ff] ${
              pathname === '/cuenta' ? 'text-white' : 'text-slate-300 hover:text-white'
            }`}
          >
            {t('navAccount')}
            {pathname === '/cuenta' && (
              <span className="absolute inset-x-2 bottom-0 h-[2.5px] rounded-full bg-gradient-to-r from-[#0066ff] via-[#00a3ff] to-[#ffffff]" />
            )}
          </Link>
        </nav>

        {/* Zone 3: Search (Ctrl+K), Locale, Alerts, Theme, Admin, Account */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenSearch}
            className="min-h-[38px] px-2.5 sm:px-3 py-1 rounded-lg bg-[#0a1222] hover:bg-[#101c33] border border-[#1d2c4a] hover:border-[#00a3ff]/60 text-xs font-medium text-slate-200 hover:text-white flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
            aria-label={t('navSearch')}
          >
            <Search className="w-3.5 h-3.5 text-[#00a3ff] shrink-0" />
            <span className="hidden sm:inline">{t('searchButton')}</span>
            <kbd className="hidden xl:inline-block px-1.5 py-0.5 rounded bg-[#05080f] border border-[#1d2c4a] font-mono text-[10px] text-slate-400">
              Ctrl+K
            </kbd>
          </button>

          <div className="hidden sm:block shrink-0">
            <LocaleSwitcher variant="compact" />
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            className="min-h-[38px] min-w-[38px] rounded-lg bg-[#0a1222] hover:bg-[#101c33] border border-[#1d2c4a] hover:border-[#00a3ff]/60 text-slate-200 hover:text-[#f5c451] flex items-center justify-center transition-colors shrink-0"
            title={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
            aria-label={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <Link
            to="/notificaciones"
            className="relative min-h-[38px] min-w-[38px] rounded-lg bg-[#0a1222] hover:bg-[#101c33] border border-[#1d2c4a] hover:border-[#00a3ff]/60 text-slate-200 hover:text-[#f5c451] flex items-center justify-center transition-colors shrink-0"
            title={t('navNotifications')}
            aria-label={t('navNotifications')}
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#f5c451] text-[#05080f] font-mono text-[10px] font-bold flex items-center justify-center">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </Link>

          {isAdmin && (
            <Link
              to="/admin"
              className="hidden sm:inline-flex min-h-[38px] px-2.5 py-1 rounded-lg bg-[#f5c451]/15 border border-[#f5c451]/50 text-[#f5c451] text-xs font-bold items-center gap-1 whitespace-nowrap shrink-0"
              title="Panel de administrador"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Admin</span>
            </Link>
          )}

          {user ? (
            pinLocked ? (
              <button
                type="button"
                onClick={() => openAuthModal('pin')}
                className="min-h-[38px] px-2.5 py-1 rounded-lg bg-[#0a1222] hover:bg-[#101c33] border border-[#f5c451]/60 text-xs font-semibold text-[#f5c451] flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                title="Desbloquear Mi cuenta con PIN HYMKOORA"
              >
                <Lock className="w-3.5 h-3.5 shrink-0" />
                <span>PIN</span>
              </button>
            ) : (
              <Link
                to="/cuenta"
                className="min-h-[38px] pl-1.5 pr-2.5 py-1 rounded-lg bg-[#0a1222] hover:bg-[#101c33] border border-[#1d2c4a] hover:border-[#00a3ff]/60 text-xs font-medium text-white flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
                title={t('account')}
              >
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || t('account')}
                    referrerPolicy="no-referrer"
                    className="w-6 h-6 rounded-full object-cover border border-[#f5c451]"
                  />
                ) : (
                  <span className="w-6 h-6 rounded-full bg-[#0066ff]/25 text-[#00a3ff] flex items-center justify-center">
                    <UserIcon className="w-3.5 h-3.5" />
                  </span>
                )}
                <span className="hidden sm:inline max-w-[96px] truncate">
                  {user.displayName?.split(' ')[0] || t('account')}
                </span>
              </Link>
            )
          ) : (
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="min-h-[38px] px-3 py-1 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <LogIn className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">{t('login')}</span>
              <span className="sm:hidden">{t('enter')}</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
