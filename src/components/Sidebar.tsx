import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowRightLeft,
  BarChart3,
  Bell,
  BellOff,
  BellRing,
  Bot,
  Building2,
  Calculator,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  Film,
  Globe2,
  Goal,
  KeyRound,
  ListOrdered,
  Lock,
  LogIn,
  LogOut,
  Newspaper,
  Radio,
  Scale,
  Settings,
  Shield,
  ShieldCheck,
  Sparkles,
  Star,
  Trophy,
  Tv,
  User as UserIcon,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useFavorites } from '../context/FavoritesContext';
import { useLiveNotifications } from '../context/LiveNotificationsContext';
import { useLocale } from '../context/LocaleContext';
import { fetchAllTeams } from '../lib/api';
import { getLiveMatchClock, useLiveClockNow } from '../lib/liveClock';
import type { TeamSummary } from '../types/football';
import { BrandLogoMark, LeagueBadge, TeamBadge } from './BrandLogo';
import { LocaleSwitcher } from './LocaleSwitcher';
import { PWAInstallButton } from './PWAInstallButton';

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const ALL_KNOWN_LEAGUES = [
  { id: 200, name: 'Botola Pro', country: 'Marruecos', countryCode: 'MA' },
  { id: 201, name: 'Botola 2', country: 'Marruecos', countryCode: 'MA' },
  { id: 202, name: 'Copa de Marruecos', country: 'Marruecos', countryCode: 'MA' },
  { id: 140, name: 'LaLiga', country: 'España', countryCode: 'ES' },
  { id: 141, name: 'LaLiga Hypermotion', country: 'España', countryCode: 'ES' },
  { id: 39, name: 'Premier League', country: 'Inglaterra', countryCode: 'GB' },
  { id: 40, name: 'EFL Championship', country: 'Inglaterra', countryCode: 'GB' },
  { id: 61, name: 'Ligue 1', country: 'Francia', countryCode: 'FR' },
  { id: 62, name: 'Ligue 2', country: 'Francia', countryCode: 'FR' },
  { id: 135, name: 'Serie A', country: 'Italia', countryCode: 'IT' },
  { id: 136, name: 'Serie B', country: 'Italia', countryCode: 'IT' },
  { id: 2, name: 'Champions League', country: 'Europa', countryCode: 'EU' },
  { id: 3, name: 'Europa League', country: 'Europa', countryCode: 'EU' },
  { id: 848, name: 'Conference League', country: 'Europa', countryCode: 'EU' },
  { id: 78, name: 'Bundesliga', country: 'Alemania', countryCode: 'DE' },
  { id: 12, name: 'CAF Champions League', country: 'África', countryCode: 'AF' },
  { id: 20, name: 'CAF Confederación', country: 'África', countryCode: 'AF' },
  { id: 288, name: 'Liga Sudáfrica (PSL)', country: 'Sudáfrica', countryCode: 'ZA' },
  { id: 17, name: 'AFC Champions League', country: 'Asia', countryCode: 'AS' },
  { id: 98, name: 'J1 League Japón', country: 'Japón', countryCode: 'JP' },
  { id: 307, name: 'Saudi Pro League', country: 'Arabia Saudí', countryCode: 'SA' },
  { id: 13, name: 'Copa Libertadores', country: 'Sudamérica', countryCode: 'INT' },
  { id: 128, name: 'Liga Profesional Argentina', country: 'Argentina', countryCode: 'AR' },
  { id: 71, name: 'Brasileirão Serie A', country: 'Brasil', countryCode: 'BR' },
  { id: 253, name: 'MLS', country: 'Estados Unidos', countryCode: 'US' },
  { id: 262, name: 'Liga MX', country: 'México', countryCode: 'MX' },
  { id: 1, name: 'Copa Mundial FIFA', country: 'Mundial', countryCode: 'INT' },
  { id: 5, name: 'UEFA Nations League', country: 'Europa', countryCode: 'EU' },
  { id: 143, name: 'Copa del Rey', country: 'España', countryCode: 'ES' },
  { id: 94, name: 'Liga Portugal', country: 'Portugal', countryCode: 'PT' },
  { id: 88, name: 'Eredivisie', country: 'Países Bajos', countryCode: 'NL' },
  { id: 702, name: 'Liga F Femenina', country: 'España', countryCode: 'ES' },
  { id: 906, name: 'A-League Women', country: 'Australia', countryCode: 'AU' },
  { id: 901, name: 'National League (Regional)', country: 'Inglaterra', countryCode: 'GB' },
  { id: 902, name: 'Serie C (Regional)', country: 'Italia', countryCode: 'IT' },
  { id: 903, name: 'Mundial Sub-20 FIFA (Juvenil)', country: 'Mundial', countryCode: 'INT' },
  { id: 904, name: 'Mundial Sub-17 FIFA (Juvenil)', country: 'Mundial', countryCode: 'INT' },
];

const QUICK_TEAM_NAMES: Record<number, string> = {
  86: 'Real Madrid',
  83: 'FC Barcelona',
  1068: 'Atlético de Madrid',
  93: 'Athletic Club',
  364: 'Liverpool',
  359: 'Arsenal',
  382: 'Manchester City',
  132: 'Bayern Múnich',
  110: 'Inter de Milán',
  160: 'Paris Saint-Germain',
  541: 'Real Madrid',
  529: 'FC Barcelona',
  530: 'Atlético de Madrid',
  40: 'Liverpool',
  42: 'Arsenal',
  50: 'Manchester City',
  157: 'Bayern Múnich',
  505: 'Inter de Milán',
  85: 'Paris Saint-Germain',
  9: 'Selección España',
  26: 'Selección Argentina',
};

export function Sidebar({ mobileOpen, onCloseMobile }: SidebarProps) {
  const { pathname } = useLocation();
  const { t } = useLocale();
  const { user, isAdmin, pinEnabled, pinLocked, openAuthModal, lockWithPin, signOutUser } = useAuth();
  const { favoriteTeamIds, favoriteLeagueIds, favoriteMatchIds } = useFavorites();
  const [teamById, setTeamById] = useState<Map<number, TeamSummary>>(new Map());

  useEffect(() => {
    let cancelled = false;
    fetchAllTeams()
      .then((res) => {
        if (cancelled) return;
        const map = new Map<number, TeamSummary>();
        for (const t of res.data) map.set(t.id, t);
        setTeamById(map);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const {
    notifications,
    watchedMatches,
    unreadCount,
    soundEnabled,
    leagueAlertsEnabled,
    pushSupported,
    pushPermission,
    pushEnabled,
    pushStatusMessage,
    toggleSound,
    toggleLeagueAlerts,
    togglePushNotifications,
    clearPushStatusMessage,
    markAsRead,
    markAllRead,
    clearNotifications,
    triggerTestAlert,
  } = useLiveNotifications();

  const navLinkClass = (active: boolean) =>
    `flex items-center gap-2.5 px-2.5 py-2 min-h-[36px] rounded-md text-[13px] transition-colors whitespace-nowrap ${
      active
        ? 'bg-[#0066ff]/20 text-[#00a3ff] font-semibold border border-[#00a3ff]/35'
        : 'text-slate-300 hover:bg-[#141e30] hover:text-white'
    }`;

  const pinnedLeagues = ALL_KNOWN_LEAGUES.filter((l) => favoriteLeagueIds.includes(l.id));
  const topLeagues = ALL_KNOWN_LEAGUES.slice(0, 15);
  const otherLeagues = ALL_KNOWN_LEAGUES.slice(15);

  const liveOrFinishedFavorites = watchedMatches.filter((m) =>
    ['LIVE', '1H', 'HT', '2H', 'ET', 'P', 'FT', 'AET', 'PEN'].includes(m.statusShort),
  );
  const hasLiveFavorites = liveOrFinishedFavorites.some((m) =>
    ['LIVE', '1H', 'HT', '2H', 'ET', 'P'].includes(m.statusShort),
  );
  const nowMs = useLiveClockNow(hasLiveFavorites);

  const content = (
    <div className="flex flex-col gap-5 py-3 px-2.5">
      <LocaleSwitcher variant="panel" />

      {/* Compact Account Sync Card */}
      <div className="rounded-lg border border-[#29374c] bg-[#141e30] p-2.5 space-y-2">
        {user ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Link
                to="/cuenta"
                onClick={onCloseMobile}
                className="flex items-center gap-2 min-w-0 flex-1 hover:opacity-90"
              >
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'Cuenta'}
                    referrerPolicy="no-referrer"
                    className="w-7 h-7 rounded-full object-cover border border-[#00a3ff] shrink-0"
                  />
                ) : (
                  <span className="w-7 h-7 rounded-full bg-[#0066ff]/20 text-[#00a3ff] flex items-center justify-center shrink-0">
                    <UserIcon className="w-3.5 h-3.5" />
                  </span>
                )}
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white truncate">
                    {user.displayName || 'Mi cuenta'}
                  </div>
                  <div className="text-[10px] text-[#00a3ff] truncate">
                    {pinLocked ? 'Bloqueada con PIN' : 'Favoritos sincronizados'}
                  </div>
                </div>
              </Link>
              <button
                type="button"
                onClick={() => void signOutUser()}
                className="p-1.5 rounded-md text-slate-400 hover:text-red-300 hover:bg-[#101c33] transition-colors shrink-0"
                title="Cerrar sesión"
                aria-label="Cerrar sesión"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
            {pinEnabled && (
              <button
                type="button"
                onClick={() => {
                  if (pinLocked) {
                    onCloseMobile();
                    openAuthModal('pin');
                  } else {
                    lockWithPin();
                  }
                }}
                className="w-full min-h-[30px] px-2 rounded-md bg-[#05080f] hover:bg-[#101c33] border border-[#1d2c4a] text-[11px] font-semibold text-[#f5c451] inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                {pinLocked ? <KeyRound className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                <span>{pinLocked ? 'Desbloquear PIN HYMKOORA' : 'Bloquear con PIN'}</span>
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            <div className="text-[11px] text-slate-300 leading-snug">
              <strong className="text-white">Partidos abiertos siempre.</strong> Guarda tus equipos con Google o Facebook:
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onCloseMobile();
                  openAuthModal('login');
                }}
                className="min-h-[32px] px-2 rounded-md bg-[#0066ff] hover:bg-[#00a3ff] text-white text-[11px] font-bold inline-flex items-center justify-center gap-1 transition-colors"
              >
                <LogIn className="w-3 h-3" />
                <span>Entrar</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onCloseMobile();
                  openAuthModal('register');
                }}
                className="min-h-[32px] px-2 rounded-md bg-[#05080f] hover:bg-[#101c33] border border-[#1d2c4a] text-white text-[11px] font-semibold transition-colors"
              >
                Regístrate
              </button>
            </div>
            <Link
              to="/cuenta"
              onClick={onCloseMobile}
              className="w-full min-h-[30px] px-2 rounded-md bg-[#05080f]/80 hover:bg-[#101c33] border border-[#0066ff]/35 text-[11px] font-semibold text-[#00a3ff] inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <UserIcon className="w-3 h-3" />
              <span>Ir a pestaña CUENTA</span>
            </Link>
          </div>
        )}
      </div>

      {/* Real-time Favorite Goal & Final Match Notifications Panel */}
      <div className="rounded-lg border border-[#1d2c4a] bg-[#05080f] p-2.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <Bell className={`w-3.5 h-3.5 shrink-0 ${unreadCount > 0 ? 'text-[#f5c451]' : 'text-slate-400'}`} />
            <span className="text-[11px] font-semibold text-white truncate">
              Alertas en directo
            </span>
            {unreadCount > 0 && (
              <span className="px-1.5 py-0.5 rounded bg-[#f5c451] text-[#05080f] font-mono text-[10px] font-bold tabular-nums">
                {unreadCount}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={toggleSound}
              className={`p-1 rounded transition-colors ${
                soundEnabled ? 'text-[#00a3ff]' : 'text-slate-500 hover:text-slate-300'
              }`}
              title={soundEnabled ? 'Silenciar aviso de gol' : 'Activar sonido de gol'}
              aria-label={soundEnabled ? 'Silenciar aviso de gol' : 'Activar sonido de gol'}
            >
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => triggerTestAlert('goal')}
              className="text-[10px] font-medium text-[#00a3ff] hover:underline"
              title="Probar notificación visual de gol"
            >
              Probar gol
            </button>
            <span className="text-slate-600 text-[10px]">·</span>
            <button
              type="button"
              onClick={() => triggerTestAlert('fulltime')}
              className="text-[10px] font-medium text-slate-300 hover:text-[#f5c451]"
              title="Probar notificación de final del partido"
            >
              Final
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10px] text-slate-400">
          <span>
            {favoriteMatchIds.length} partidos · {favoriteLeagueIds.length} ligas
          </span>
          <div className="flex items-center gap-1">
            {pushSupported && (
              <button
                type="button"
                onClick={() => void togglePushNotifications()}
                className={`px-1.5 py-0.5 rounded border inline-flex items-center gap-1 transition-colors ${
                  pushEnabled && pushPermission === 'granted'
                    ? 'bg-[#0066ff]/15 border-[#00a3ff]/50 text-[#00a3ff]'
                    : pushPermission === 'denied'
                      ? 'bg-red-500/10 border-red-500/40 text-red-300'
                      : 'bg-[#0a1222] border-[#1d2c4a] text-slate-300 hover:text-white'
                }`}
                title="Activar o pausar notificaciones push del navegador"
              >
                {pushEnabled && pushPermission === 'granted' ? (
                  <BellRing className="w-2.5 h-2.5" />
                ) : (
                  <BellOff className="w-2.5 h-2.5" />
                )}
                <span>
                  {pushEnabled && pushPermission === 'granted'
                    ? 'Push: ON'
                    : pushPermission === 'denied'
                      ? 'Push bloqueado'
                      : 'Activar Push'}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={toggleLeagueAlerts}
              className={`px-1.5 py-0.5 rounded border transition-colors ${
                leagueAlertsEnabled
                  ? 'bg-[#0066ff]/15 border-[#00a3ff]/50 text-[#00a3ff]'
                  : 'bg-[#0a1222] border-[#1d2c4a] text-slate-400'
              }`}
            >
              {leagueAlertsEnabled ? 'Ligas: ON' : 'Ligas: OFF'}
            </button>
          </div>
        </div>

        {pushStatusMessage && (
          <div className="rounded bg-[#0a1222] border border-[#1d2c4a] px-2 py-1.5 text-[10px] text-slate-300 flex items-start justify-between gap-1.5">
            <span>{pushStatusMessage}</span>
            <button
              type="button"
              onClick={clearPushStatusMessage}
              className="text-slate-400 hover:text-white shrink-0"
              aria-label="Cerrar aviso push"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        )}

        {notifications.length === 0 ? (
          <p className="text-[11px] text-slate-400 leading-relaxed">
            Recibe avisos automáticos de goles, inicio y final de tus partidos y de tus {favoriteLeagueIds.length} ligas seguidas.
          </p>
        ) : (
          <div className="space-y-1.5 max-h-48 overflow-y-auto pr-0.5">
            {notifications.slice(0, 5).map((item) => {
              const isGoal = item.kind === 'goal';
              const kindBadge =
                item.kind === 'goal'
                  ? 'GOL'
                  : item.kind === 'kickoff'
                    ? 'INICIO'
                    : item.kind === 'halftime'
                      ? 'DESCANSO'
                      : item.kind === 'red_card'
                        ? 'ROJA'
                        : item.kind === 'second_half'
                          ? '2.ª PARTE'
                          : item.kind === 'extra_time'
                            ? 'PRÓRROGA'
                            : item.kind === 'penalties'
                              ? 'PENALTIS'
                              : 'FINAL';
              return (
                <Link
                  key={item.id}
                  to={`/partido/${item.matchId}`}
                  onClick={() => {
                    markAsRead(item.id);
                    onCloseMobile();
                  }}
                  className={`block rounded-md p-2 border transition-colors ${
                    item.read
                      ? 'bg-[#0a1222]/60 border-[#1d2c4a] hover:border-[#2a3f6b]'
                      : 'bg-[#0066ff]/10 border-[#00a3ff]/60 hover:bg-[#0066ff]/15'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#f5c451] truncate">
                      {isGoal ? <Goal className="w-3 h-3 shrink-0" /> : <CheckCircle2 className="w-3 h-3 shrink-0" />}
                      <span className="truncate">{kindBadge}</span>
                    </span>
                    <span className="font-mono text-[10px] font-bold text-white tabular-nums shrink-0">
                      {item.score} ({item.minuteLabel})
                    </span>
                  </div>
                  <div className="text-[11px] font-medium text-slate-100 truncate mt-0.5">
                    {item.subtitle}
                  </div>
                  {item.scorer && (
                    <div className="text-[10px] text-slate-400 truncate">
                      {item.scorer}
                    </div>
                  )}
                </Link>
              );
            })}
            <div className="flex items-center justify-between pt-1 text-[10px]">
              <button
                type="button"
                onClick={markAllRead}
                className="text-slate-400 hover:text-[#00a3ff]"
              >
                Marcar leídas
              </button>
              <button
                type="button"
                onClick={clearNotifications}
                className="text-slate-400 hover:text-red-400"
              >
                Limpiar
              </button>
            </div>
          </div>
        )}

        {liveOrFinishedFavorites.length > 0 && (
          <div className="pt-2 border-t border-[#1d2c4a] space-y-1">
            <div className="text-[10px] font-semibold text-slate-400">
              Seguimiento en vivo y final ({liveOrFinishedFavorites.length})
            </div>
            {liveOrFinishedFavorites.slice(0, 4).map((m) => {
              const clock = getLiveMatchClock(m, nowMs);
              return (
                <Link
                  key={m.id}
                  to={`/partido/${m.id}`}
                  onClick={onCloseMobile}
                  className="flex items-center justify-between gap-1.5 px-1.5 py-1 rounded hover:bg-[#0a1222] text-[11px]"
                >
                  <span className="text-slate-200 truncate">
                    {m.homeTeam.shortCode} - {m.awayTeam.shortCode}
                  </span>
                  <span className="font-mono font-semibold tabular-nums shrink-0 text-[#00a3ff]">
                    {m.homeScore ?? 0}-{m.awayScore ?? 0}{' '}
                    <span className="text-[10px] text-slate-400">
                      {clock.shortText}
                    </span>
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </div>

      {/* Flashscore-style Pinned Leagues ("Mis Ligas") at the top */}
      <div>
        <div className="px-2.5 mb-1.5 flex items-center justify-between">
          <span className="text-[11px] font-semibold text-slate-400">Mis Ligas</span>
          <Link
            to="/competiciones"
            onClick={onCloseMobile}
            className="text-[11px] text-[#00a3ff] hover:underline"
          >
            Ver todas
          </Link>
        </div>
        {pinnedLeagues.length === 0 ? (
          <p className="px-2.5 text-xs text-slate-500">
            Fija competiciones con la estrella para acceso directo.
          </p>
        ) : (
          <div className="flex flex-col gap-0.5">
            {pinnedLeagues.map((league) => (
              <Link
                key={league.id}
                to={`/liga/${league.id}`}
                onClick={onCloseMobile}
                className={navLinkClass(pathname === `/liga/${league.id}`)}
              >
                <LeagueBadge leagueId={league.id} name={league.name} country={league.country} countryCode={league.countryCode} size="sm" />
                <span className="truncate">{league.name}</span>
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Pinned Teams ("Mis Equipos") */}
      <div className="border-t border-[#1d2c4a] pt-3.5">
        <div className="px-2.5 mb-1.5 flex items-center justify-between">
          <span className="text-[11px] font-semibold text-slate-400">Mis Equipos</span>
          <Link
            to="/equipos"
            onClick={onCloseMobile}
            className="text-[11px] text-[#00a3ff] hover:underline"
          >
            Todos
          </Link>
        </div>
        {favoriteTeamIds.length === 0 ? (
          <p className="px-2.5 text-xs text-slate-500">Sin equipos fijados aún.</p>
        ) : (
          <div className="flex flex-col gap-0.5">
            {favoriteTeamIds.slice(0, 6).map((tid) => {
              const info = teamById.get(tid);
              const label = info?.name ?? QUICK_TEAM_NAMES[tid] ?? `Equipo #${tid}`;
              return (
                <Link
                  key={tid}
                  to={`/equipo/${tid}`}
                  onClick={onCloseMobile}
                  className={navLinkClass(pathname === `/equipo/${tid}`)}
                >
                  <TeamBadge
                    name={label}
                    shortCode={info?.shortCode}
                    logo={info?.logo}
                    primaryColor={info?.primaryColor}
                    size="sm"
                  />
                  <span className="truncate">{label}</span>
                </Link>
              );
            })}
          </div>
        )}
      </div>

      {/* Top Competitions */}
      <div className="border-t border-[#1d2c4a] pt-3.5">
        <div className="px-2.5 mb-1.5 text-[11px] font-semibold text-slate-400">
          Ligas Populares
        </div>
        <div className="flex flex-col gap-0.5">
          {topLeagues.map((league) => (
            <Link
              key={league.id}
              to={`/liga/${league.id}`}
              onClick={onCloseMobile}
              className={navLinkClass(pathname === `/liga/${league.id}`)}
            >
              <LeagueBadge leagueId={league.id} name={league.name} country={league.country} countryCode={league.countryCode} size="sm" />
              <span className="truncate">{league.name}</span>
            </Link>
          ))}
        </div>
      </div>

      {/* World Cup, Nations & Other Leagues */}
      <div className="border-t border-[#1d2c4a] pt-3.5">
        <div className="px-2.5 mb-1.5 flex items-center justify-between">
          <span className="text-[11px] font-semibold text-slate-400">
            Países y Selecciones
          </span>
          <Link
            to="/paises"
            onClick={onCloseMobile}
            className="text-[11px] text-[#00a3ff] hover:underline"
          >
            Todos
          </Link>
        </div>
        <div className="flex flex-col gap-0.5">
          <Link
            to="/paises"
            onClick={onCloseMobile}
            className={navLinkClass(pathname === '/paises')}
          >
            <Globe2 className="w-4 h-4 shrink-0 text-[#00a3ff]" />
            <span className="truncate">Todos los países del mundo</span>
          </Link>
          <Link
            to="/selecciones"
            onClick={onCloseMobile}
            className={navLinkClass(pathname === '/selecciones')}
          >
            <Globe2 className="w-4 h-4 shrink-0 text-[#f5c451]" />
            <span className="truncate">Portal Selecciones</span>
          </Link>
          {[
            { id: 164, name: 'España', code: 'ESP' },
            { id: 448, name: 'Inglaterra', code: 'ENG' },
            { id: 481, name: 'Alemania', code: 'GER' },
            { id: 162, name: 'Italia', code: 'ITA' },
            { id: 478, name: 'Francia', code: 'FRA' },
            { id: 202, name: 'Argentina', code: 'ARG' },
            { id: 205, name: 'Brasil', code: 'BRA' },
            { id: 2869, name: 'Marruecos', code: 'MAR' },
            { id: 627, name: 'Japón', code: 'JPN' },
          ].map((c) => {
            const info = teamById.get(c.id);
            return (
              <Link
                key={c.id}
                to={`/equipo/${c.id}`}
                onClick={onCloseMobile}
                className={navLinkClass(pathname === `/equipo/${c.id}`)}
              >
                <TeamBadge
                  name={c.name}
                  shortCode={c.code}
                  logo={info?.logo}
                  primaryColor={info?.primaryColor}
                  size="sm"
                />
                <span className="truncate">{c.name}</span>
              </Link>
            );
          })}
          {otherLeagues.map((league) => (
            <Link
              key={league.id}
              to={`/liga/${league.id}`}
              onClick={onCloseMobile}
              className={navLinkClass(pathname === `/liga/${league.id}`)}
            >
              <LeagueBadge leagueId={league.id} name={league.name} country={league.country} countryCode={league.countryCode} size="sm" />
              <span className="truncate">{league.name}</span>
            </Link>
          ))}
        </div>
      </div>

      {/* Professional 18-Section HYMKOORA 2.0 Menu + Existing Tools */}
      <div className="border-t border-[#1d2c4a] pt-3.5">
        <div className="px-2.5 mb-1.5 text-[11px] font-semibold text-[#00a3ff]">
          Menú HYMKOORA 2.0
        </div>
        <nav className="flex flex-col gap-0.5">
          <Link to="/" onClick={onCloseMobile} className={navLinkClass(pathname === '/')}>
            <Trophy className="w-3.5 h-3.5 shrink-0 text-[#00a3ff]" />
            <span className="truncate">{t('navHome')}</span>
          </Link>
          <Link to="/directo" onClick={onCloseMobile} className={navLinkClass(pathname === '/directo')}>
            <Radio className="w-3.5 h-3.5 shrink-0 text-[#00a3ff]" />
            <span className="truncate">{t('navLive')}</span>
          </Link>
          <Link to="/calendario" onClick={onCloseMobile} className={navLinkClass(pathname === '/calendario')}>
            <Calendar className="w-3.5 h-3.5 shrink-0 text-slate-300" />
            <span className="truncate">{t('navCalendar')}</span>
          </Link>
          <Link to="/competiciones" onClick={onCloseMobile} className={navLinkClass(pathname === '/competiciones')}>
            <Globe2 className="w-3.5 h-3.5 shrink-0 text-[#00a3ff]" />
            <span className="truncate">{t('navCompetitions')}</span>
          </Link>
          <Link to="/clasificaciones" onClick={onCloseMobile} className={navLinkClass(pathname === '/clasificaciones')}>
            <ListOrdered className="w-3.5 h-3.5 shrink-0 text-slate-300" />
            <span className="truncate">{t('navStandings')}</span>
          </Link>
          <Link to="/equipos" onClick={onCloseMobile} className={navLinkClass(pathname === '/equipos')}>
            <Shield className="w-3.5 h-3.5 shrink-0 text-[#00a3ff]" />
            <span className="truncate">{t('navTeams')}</span>
          </Link>
          <Link to="/jugadores" onClick={onCloseMobile} className={navLinkClass(pathname === '/jugadores' || pathname.startsWith('/jugador/'))}>
            <Users className="w-3.5 h-3.5 shrink-0 text-white" />
            <span className="truncate">{t('navPlayers')}</span>
          </Link>
          <Link to="/alineaciones" onClick={onCloseMobile} className={navLinkClass(pathname === '/alineaciones' || pathname.startsWith('/alineaciones/'))}>
            <Users className="w-3.5 h-3.5 shrink-0 text-[#00a3ff]" />
            <span className="truncate">{t('navLineups')}</span>
          </Link>
          <Link
            to="/estadisticas-mundiales"
            onClick={onCloseMobile}
            className={navLinkClass(pathname === '/estadisticas-mundiales' || pathname === '/estadisticas')}
          >
            <BarChart3 className="w-3.5 h-3.5 shrink-0 text-[#00a3ff]" />
            <span className="truncate">{t('navStats')}</span>
          </Link>
          <Link to="/noticias" onClick={onCloseMobile} className={navLinkClass(pathname === '/noticias')}>
            <Newspaper className="w-3.5 h-3.5 shrink-0 text-[#00a3ff]" />
            <span className="truncate">{t('navNews')}</span>
          </Link>
          <Link to="/fichajes" onClick={onCloseMobile} className={navLinkClass(pathname === '/fichajes')}>
            <ArrowRightLeft className="w-3.5 h-3.5 shrink-0 text-[#00a3ff]" />
            <span className="truncate">{t('navTransfers')}</span>
          </Link>
          <Link to="/video" onClick={onCloseMobile} className={navLinkClass(pathname === '/video')}>
            <Film className="w-3.5 h-3.5 shrink-0 text-[#00a3ff]" />
            <span className="truncate">{t('navVideos')}</span>
          </Link>
          <Link to="/hymkoora-tv" onClick={onCloseMobile} className={navLinkClass(pathname === '/hymkoora-tv' || pathname === '/guia-tv')}>
            <Tv className="w-3.5 h-3.5 shrink-0 text-[#00a3ff]" />
            <span className="truncate">{t('navHymkooraTV')}</span>
          </Link>
          <Link to="/estadios" onClick={onCloseMobile} className={navLinkClass(pathname === '/estadios')}>
            <Building2 className="w-3.5 h-3.5 shrink-0 text-[#00a3ff]" />
            <span className="truncate">{t('navStadiums')}</span>
          </Link>
          <Link to="/futbol-femenino" onClick={onCloseMobile} className={navLinkClass(pathname === '/futbol-femenino')}>
            <Trophy className="w-3.5 h-3.5 shrink-0 text-[#00a3ff]" />
            <span className="truncate">{t('navWomensFootball')}</span>
          </Link>
          <Link to="/favoritos" onClick={onCloseMobile} className={navLinkClass(pathname === '/favoritos')}>
            <Star className="w-3.5 h-3.5 shrink-0 text-[#f5c451]" />
            <span className="truncate">{t('navFavorites')}</span>
          </Link>
          <Link to="/comparador" onClick={onCloseMobile} className={navLinkClass(pathname === '/comparador')}>
            <Scale className="w-3.5 h-3.5 shrink-0 text-[#00a3ff]" />
            <span className="truncate">{t('navComparator')}</span>
          </Link>
          <Link to="/comunidad" onClick={onCloseMobile} className={navLinkClass(pathname === '/comunidad')}>
            <Users className="w-3.5 h-3.5 shrink-0 text-[#00a3ff]" />
            <span className="truncate">{t('navCommunity')}</span>
          </Link>
          <Link to="/asistente" onClick={onCloseMobile} className={navLinkClass(pathname === '/asistente')}>
            <Sparkles className="w-3.5 h-3.5 shrink-0 text-[#00a3ff]" />
            <span className="truncate">{t('navRobot')}</span>
          </Link>
          <Link to="/configuracion" onClick={onCloseMobile} className={navLinkClass(pathname === '/configuracion')}>
            <Settings className="w-3.5 h-3.5 shrink-0 text-[#00a3ff]" />
            <span className="truncate">{t('navSettings')}</span>
          </Link>
        </nav>

        <div className="px-2.5 mt-4 mb-1.5 text-[11px] font-semibold text-slate-400">
          {t('moreTools')}
        </div>
        <nav className="flex flex-col gap-0.5">
          <Link to="/partidos-hoy" onClick={onCloseMobile} className={navLinkClass(pathname === '/partidos-hoy')}>
            <Calendar className="w-3.5 h-3.5 shrink-0 text-[#00a3ff]" />
            <span className="truncate">{t('navTodayMatches')}</span>
          </Link>
          <Link to="/proximos" onClick={onCloseMobile} className={navLinkClass(pathname === '/proximos')}>
            <Clock className="w-3.5 h-3.5 shrink-0 text-slate-400" />
            <span className="truncate">{t('navUpcoming')}</span>
          </Link>
          <Link to="/resultados" onClick={onCloseMobile} className={navLinkClass(pathname === '/resultados')}>
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-[#00a3ff]" />
            <span className="truncate">{t('navResults')}</span>
          </Link>
          <Link
            to="/calculadora"
            onClick={onCloseMobile}
            className={navLinkClass(pathname === '/calculadora' || pathname === '/calculadora-tabla')}
          >
            <Calculator className="w-3.5 h-3.5 shrink-0 text-[#f5c451]" />
            <span className="truncate">{t('navCalculator')}</span>
          </Link>
          <Link to="/notificaciones" onClick={onCloseMobile} className={navLinkClass(pathname === '/notificaciones')}>
            <Bell className="w-3.5 h-3.5 shrink-0 text-[#f5c451]" />
            <span className="truncate">{t('navNotifications')}</span>
          </Link>
          <Link to="/robot" onClick={onCloseMobile} className={navLinkClass(pathname === '/robot')}>
            <Bot className="w-3.5 h-3.5 shrink-0 text-[#00a3ff]" />
            <span className="truncate">{t('navLiveMonitor')}</span>
          </Link>
          <Link to="/vista-general" onClick={onCloseMobile} className={navLinkClass(pathname === '/vista-general')}>
            <Globe2 className="w-3.5 h-3.5 shrink-0 text-[#00a3ff]" />
            <span className="truncate">{t('navWorldOverview')}</span>
          </Link>
          <Link to="/donde-ver" onClick={onCloseMobile} className={navLinkClass(pathname === '/donde-ver' || pathname === '/tv-en-directo')}>
            <Tv className="w-3.5 h-3.5 shrink-0 text-[#00a3ff]" />
            <span className="truncate">{t('navTvLive')}</span>
          </Link>
          <Link to="/ver-en-directo-gratis" onClick={onCloseMobile} className={navLinkClass(pathname === '/ver-en-directo-gratis' || pathname === '/ver-gratis')}>
            <Tv className="w-3.5 h-3.5 shrink-0 text-[#f5c451]" />
            <span className="truncate">{t('navFreeWatch')}</span>
          </Link>
          <Link to="/cuenta" onClick={onCloseMobile} className={navLinkClass(pathname === '/cuenta')}>
            <UserIcon className="w-3.5 h-3.5 shrink-0 text-[#00a3ff]" />
            <span className="truncate">{t('account')}</span>
          </Link>
          <Link to="/admin" onClick={onCloseMobile} className={navLinkClass(pathname === '/admin')}>
            <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-[#f5c451]" />
            <span className="truncate">
              {isAdmin ? 'Panel de administrador' : 'Admin'}
            </span>
          </Link>
          <Link to="/descargar-app" onClick={onCloseMobile} className={navLinkClass(pathname === '/descargar-app')}>
            <Download className="w-3.5 h-3.5 shrink-0 text-[#00a3ff]" />
            <span className="truncate">{t('navDownloadApp')}</span>
          </Link>
        </nav>
      </div>

      <PWAInstallButton variant="card" />
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-[236px] shrink-0 border-r border-[#1d2c4a] bg-[#0a1222]">
        <div className="sticky top-14 max-h-[calc(100vh-3.5rem)] overflow-y-auto">
          {content}
        </div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[280px] max-w-[85vw] bg-[#0a1222] border-r border-[#1d2c4a] h-full overflow-y-auto">
            <div className="flex items-center justify-between px-4 h-14 border-b border-[#1d2c4a]">
              <div className="flex items-center gap-2">
                <BrandLogoMark className="w-7 h-7 ring-1 ring-[#f5c451]/60" />
                <span className="font-display font-extrabold text-white">
                  HYM<span className="text-[#00a3ff]">KOORA</span>
                </span>
              </div>
              <button
                type="button"
                onClick={onCloseMobile}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-white"
                aria-label="Cerrar menú"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {content}
          </aside>
        </div>
      )}
    </>
  );
}
