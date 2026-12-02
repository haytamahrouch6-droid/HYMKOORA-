import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  BellOff,
  BellRing,
  CheckCheck,
  ClipboardList,
  Clock,
  Download,
  Flag,
  Goal,
  Loader2,
  Newspaper,
  Play,
  Search,
  Send,
  Shield,
  Smartphone,
  Star,
  Timer,
  Trash2,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { LeagueBadge, TeamBadge } from '../components/BrandLogo';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { useFavorites } from '../context/FavoritesContext';
import {
  useLiveNotifications,
  type AlertKind,
  type FavoriteMatchNotification,
} from '../context/LiveNotificationsContext';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { fetchAllTeams, fetchLeagues, fetchPlayersDirectory } from '../lib/api';
import type { League, NotificationPreferences, TeamSummary, WorldPlayerItem } from '../types/football';

interface PrefConfigItem {
  key: keyof Pick<
    NotificationPreferences,
    | 'preMatch15'
    | 'kickoff'
    | 'minuteUpdates'
    | 'halftime'
    | 'secondHalf'
    | 'goals'
    | 'varAlerts'
    | 'yellowCards'
    | 'redCards'
    | 'important'
    | 'postponedAlerts'
    | 'fulltime'
    | 'leagueAlerts'
    | 'lineups'
    | 'newsAlerts'
  >;
  title: string;
  description: string;
  accent?: 'blue' | 'gold' | 'yellow' | 'red';
}

const EVENT_TOGGLES: PrefConfigItem[] = [
  {
    key: 'preMatch15',
    title: '15 minutos antes',
    description: 'Recordatorio previo 15 min antes del inicio en horario de España.',
    accent: 'gold',
  },
  {
    key: 'kickoff',
    title: 'Inicio del partido',
    description: 'Aviso inmediato en el momento que rueda el balón.',
    accent: 'blue',
  },
  {
    key: 'minuteUpdates',
    title: 'Minuto de juego en directo',
    description: 'Avisos clave en minutos 15\', 30\', 60\' y 75\' con marcador actualizado.',
    accent: 'blue',
  },
  {
    key: 'secondHalf',
    title: 'Inicio 2.ª parte',
    description: 'Notificación al comenzar la segunda mitad tras el descanso.',
    accent: 'blue',
  },
  {
    key: 'halftime',
    title: 'Descanso',
    description: 'Marcador parcial cuando el árbitro pita el intermedio.',
    accent: 'gold',
  },
  {
    key: 'goals',
    title: 'Goles en directo',
    description: 'Goleador, foto, tipo de gol (penalti, cabeza, falta) y marcador al instante.',
    accent: 'blue',
  },
  {
    key: 'varAlerts',
    title: 'Gol anulado por el VAR',
    description: 'Aviso inmediato si el VAR anula un tanto y rectifica el marcador.',
    accent: 'gold',
  },
  {
    key: 'yellowCards',
    title: 'Tarjetas amarillas',
    description: 'Aviso cuando un jugador ve tarjeta amarilla con equipo y minuto.',
    accent: 'yellow',
  },
  {
    key: 'redCards',
    title: 'Expulsiones (2.ª amarilla y roja)',
    description: 'Alerta inmediata de segunda amarilla o tarjeta roja directa con minuto.',
    accent: 'red',
  },
  {
    key: 'fulltime',
    title: 'Final del partido',
    description: 'Resultado definitivo con resumen de goleadores y tarjetas del partido.',
    accent: 'gold',
  },
  {
    key: 'important',
    title: 'Prórroga y penaltis',
    description: 'Avisos especiales si el partido llega a tiempo extra o tanda de penaltis.',
    accent: 'blue',
  },
  {
    key: 'postponedAlerts',
    title: 'Retraso o aplazamiento',
    description: 'Aviso si un encuentro seguido sufre retraso, suspensión o aplazamiento.',
    accent: 'gold',
  },
  {
    key: 'leagueAlerts',
    title: 'Alertas de ligas seguidas',
    description: 'Recibe avisos de todos los partidos de tus competiciones suscritas.',
    accent: 'gold',
  },
  {
    key: 'lineups',
    title: 'Alineaciones confirmadas',
    description: 'Aviso inmediato cuando se publican los onces oficiales del partido.',
    accent: 'blue',
  },
  {
    key: 'newsAlerts',
    title: 'Noticias y fichajes favoritos',
    description: 'Novedades oficiales y traspasos de tus clubes y selecciones favoritas.',
    accent: 'gold',
  },
];

function getHistoryBadge(
  kind: AlertKind,
  cardKind?: FavoriteMatchNotification['cardKind'],
): { label: string; className: string } {
  switch (kind) {
    case 'goal':
      return { label: 'GOL', className: 'bg-[#0066ff] text-white' };
    case 'var_disallowed':
      return { label: 'VAR ANULADO', className: 'bg-[#f5c451] text-[#05080f]' };
    case 'yellow_card':
      return { label: 'AMARILLA', className: 'bg-[#f5c451] text-[#05080f]' };
    case 'red_card':
      return {
        label: cardKind === 'second_yellow' ? '2.ª AMARILLA' : 'ROJA',
        className: 'bg-red-500 text-white',
      };
    case 'pre_match_15':
      return { label: '-15 MIN', className: 'bg-[#f5c451]/20 text-[#f5c451] border border-[#f5c451]/50' };
    case 'kickoff':
      return { label: 'INICIO', className: 'bg-[#00a3ff]/20 text-[#00a3ff] border border-[#00a3ff]/40' };
    case 'minute_update':
      return { label: 'MINUTO', className: 'bg-[#0066ff]/20 text-[#00a3ff] border border-[#00a3ff]/40' };
    case 'second_half':
      return { label: '2.ª PARTE', className: 'bg-[#00a3ff]/20 text-[#00a3ff] border border-[#00a3ff]/40' };
    case 'halftime':
      return { label: 'DESCANSO', className: 'bg-[#16233d] text-slate-200 border border-[#293a59]' };
    case 'fulltime':
      return { label: 'FINAL', className: 'bg-[#f5c451] text-[#05080f]' };
    case 'extra_time':
      return { label: 'PRÓRROGA', className: 'bg-[#0066ff]/30 text-white' };
    case 'penalties':
      return { label: 'PENALTIS', className: 'bg-[#f5c451]/25 text-[#f5c451]' };
    case 'postponed_delayed':
      return { label: 'APLAZADO', className: 'bg-[#f5c451]/20 text-[#f5c451] border border-[#f5c451]/50' };
    case 'lineup':
      return { label: 'ALINEACIÓN', className: 'bg-[#00a3ff]/20 text-[#00a3ff] border border-[#00a3ff]/40' };
    case 'news':
      return { label: 'NOTICIA', className: 'bg-[#0066ff]/25 text-white border border-[#00a3ff]/40' };
  }
}

export function NotificationsPage() {
  const {
    favoriteMatchIds,
    favoriteTeamIds,
    favoriteLeagueIds,
    favoritePlayers,
    favoritePlayerIds,
    isFavoriteTeam,
    isFavoriteLeague,
    isFavoritePlayer,
    toggleFavoriteTeam,
    toggleFavoriteLeague,
    toggleFavoritePlayer,
  } = useFavorites();

  const {
    notifications,
    watchedMatches,
    unreadCount,
    prefs,
    pushSupported,
    pushPermission,
    pushEnabled,
    pushBusy,
    backgroundPushReady,
    fcmToken,
    pushStatusMessage,
    updatePref,
    toggleSound,
    requestPushPermission,
    togglePushNotifications,
    sendDevicePushTest,
    clearPushStatusMessage,
    markAsRead,
    markAllRead,
    clearNotifications,
    triggerTestAlert,
  } = useLiveNotifications();

  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();

  const [teams, setTeams] = useState<TeamSummary[]>([]);
  const [leagues, setLeagues] = useState<League[]>([]);
  const [directoryPlayers, setDirectoryPlayers] = useState<WorldPlayerItem[]>([]);
  const [playersLoading, setPlayersLoading] = useState(false);
  const [subTab, setSubTab] = useState<'teams' | 'leagues' | 'players'>('teams');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchAllTeams(), fetchLeagues()])
      .then(([teamsRes, leaguesRes]) => {
        if (cancelled) return;
        setTeams(teamsRes.data ?? []);
        setLeagues(leaguesRes.data ?? []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (subTab !== 'players') return;
    let cancelled = false;
    const timer = setTimeout(() => {
      setPlayersLoading(true);
      fetchPlayersDirectory({ search: searchQuery.trim() || undefined })
        .then((res) => {
          if (!cancelled) setDirectoryPlayers(res.data?.players ?? []);
        })
        .catch(() => {
          if (!cancelled) setDirectoryPlayers([]);
        })
        .finally(() => {
          if (!cancelled) setPlayersLoading(false);
        });
    }, searchQuery.trim() ? 260 : 0);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [subTab, searchQuery]);

  const filteredTeams = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = q
      ? teams.filter(
          (t) =>
            t.name.toLowerCase().includes(q) ||
            t.shortCode.toLowerCase().includes(q) ||
            t.country.toLowerCase().includes(q) ||
            t.leagueName.toLowerCase().includes(q),
        )
      : teams;

    return [...list]
      .sort((a, b) => {
        const fa = isFavoriteTeam(a.id) ? 0 : 1;
        const fb = isFavoriteTeam(b.id) ? 0 : 1;
        if (fa !== fb) return fa - fb;
        return a.name.localeCompare(b.name);
      })
      .slice(0, q ? 36 : 24);
  }, [teams, searchQuery, isFavoriteTeam]);

  const filteredLeagues = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = q
      ? leagues.filter(
          (l) =>
            l.name.toLowerCase().includes(q) ||
            l.shortName.toLowerCase().includes(q) ||
            l.country.toLowerCase().includes(q),
        )
      : leagues;

    return [...list].sort((a, b) => {
      const fa = isFavoriteLeague(a.id) ? 0 : 1;
      const fb = isFavoriteLeague(b.id) ? 0 : 1;
      if (fa !== fb) return fa - fb;
      return a.name.localeCompare(b.name);
    });
  }, [leagues, searchQuery, isFavoriteLeague]);

  return (
    <div className="space-y-6">
      {/* Header HYMKOORA */}
      <div className="rounded-2xl bg-gradient-to-br from-[#071122] via-[#0a1529] to-[#05080f] border border-[#0066ff]/35 p-5 shadow-[0_14px_40px_rgba(0,64,180,0.2)]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-[#0066ff]/20 border border-[#00a3ff]/40 text-[11px] font-bold uppercase tracking-wider text-[#00a3ff]">
              <Bell className="w-3.5 h-3.5 text-[#f5c451]" />
              <span>HYMKOORA Push Móvil · Datos Reales en Directo</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-display font-black text-white tracking-tight">
              Notificaciones en tu Móvil y Ordenador
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl">
              Recibe avisos reales aunque la web esté cerrada: 15 min antes, inicio, minuto de juego, goles con foto, VAR, tarjetas, expulsiones, aplazamientos y jugadores favoritos.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px]">
              <span className="px-2.5 py-1 rounded-md bg-[#05080f] border border-[#1d2c4a] text-slate-200">
                <strong className="text-[#f5c451]">{favoriteTeamIds.length}</strong> equipos
              </span>
              <span className="px-2.5 py-1 rounded-md bg-[#05080f] border border-[#1d2c4a] text-slate-200">
                <strong className="text-[#00a3ff]">{favoriteLeagueIds.length}</strong> ligas
              </span>
              <span className="px-2.5 py-1 rounded-md bg-[#05080f] border border-[#1d2c4a] text-slate-200">
                <strong className="text-[#f5c451]">{favoritePlayerIds.length}</strong> jugadores
              </span>
              <span className="px-2.5 py-1 rounded-md bg-[#05080f] border border-[#1d2c4a] text-slate-200">
                <strong className="text-white">{favoriteMatchIds.length}</strong> partidos ·{' '}
                <strong className="text-[#00a3ff]">{watchedMatches.length}</strong> en radar hoy
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={toggleSound}
              className={`min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-2 transition-colors ${
                prefs.sound
                  ? 'bg-[#f5c451]/15 border-[#f5c451]/60 text-[#f5c451]'
                  : 'bg-[#0a1222] border-[#233252] text-slate-300'
              }`}
            >
              {prefs.sound ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              <span>{prefs.sound ? 'Sonido ON' : 'Sonido OFF'}</span>
            </button>

            {pushSupported && (
              <button
                type="button"
                disabled={pushBusy}
                onClick={() => void togglePushNotifications()}
                className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-black inline-flex items-center gap-2 transition-all disabled:opacity-60 ${
                  pushEnabled && pushPermission === 'granted'
                    ? 'bg-gradient-to-r from-[#0066ff] to-[#00a3ff] text-white shadow-[0_0_20px_rgba(0,102,255,0.45)]'
                    : 'bg-[#f5c451] hover:bg-[#ffd466] text-[#05080f]'
                }`}
              >
                {pushBusy ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : pushEnabled && pushPermission === 'granted' ? (
                  <BellRing className="w-4 h-4" />
                ) : (
                  <BellOff className="w-4 h-4" />
                )}
                <span>
                  {pushPermission !== 'granted'
                    ? 'Activar Push en Móvil'
                    : pushEnabled
                      ? 'Push Segundo Plano: ON'
                      : 'Reanudar Push Móvil'}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Android / iOS / Service Worker Status Card */}
      <section className="rounded-2xl bg-[#0a1222] border border-[#1d2c4a] p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#0066ff]/20 border border-[#00a3ff]/40 flex items-center justify-center shrink-0 text-[#00a3ff]">
              <Smartphone className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-display font-bold text-white">
                  Estado Push Android, iPhone y Ordenador
                </h2>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                    backgroundPushReady && pushEnabled && pushPermission === 'granted'
                      ? 'bg-[#0066ff]/25 text-[#00a3ff] border border-[#00a3ff]/50'
                      : pushPermission === 'granted'
                        ? 'bg-[#f5c451]/20 text-[#f5c451] border border-[#f5c451]/40'
                        : 'bg-[#121e36] text-slate-300 border border-[#233252]'
                  }`}
                >
                  {backgroundPushReady && pushEnabled && pushPermission === 'granted'
                    ? fcmToken
                      ? 'FCM + Service Worker Activo'
                      : 'Web Push Segundo Plano Activo'
                    : pushPermission === 'granted'
                      ? 'Permiso Concedido'
                      : 'Pendiente de Activar'}
                </span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                {!pushSupported
                  ? 'Este navegador bloquea las notificaciones del sistema, pero recibirás alertas visuales y sonoras dentro de HYMKOORA.'
                  : pushPermission === 'granted'
                    ? pushEnabled
                      ? backgroundPushReady
                        ? 'Tu dispositivo está suscrito mediante Service Worker: recibirás goles, tarjetas, inicios y finales incluso con la web cerrada.'
                        : 'Permiso activado. Pulsa «Push Segundo Plano: ON» para sincronizar el canal en segundo plano con el servidor.'
                      : 'Las notificaciones del dispositivo están pausadas. Actívalas arriba cuando quieras reanudarlas.'
                    : pushPermission === 'denied'
                      ? 'Permiso bloqueado en los ajustes del navegador. Ábrelo desde el icono del candado en la barra de direcciones y recarga.'
                      : 'Pulsa «Permitir notificaciones» para recibir goles, tarjetas amarillas, rojas y finales al instante en tu móvil Android o navegador.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {pushSupported && pushPermission !== 'granted' && pushPermission !== 'denied' && (
              <button
                type="button"
                disabled={pushBusy}
                onClick={() => void requestPushPermission()}
                className="min-h-[40px] px-4 rounded-xl bg-gradient-to-r from-[#0066ff] to-[#00a3ff] hover:brightness-110 text-white text-xs font-black shadow-lg"
              >
                Permitir notificaciones
              </button>
            )}

            {backgroundPushReady && pushEnabled && pushPermission === 'granted' && (
              <button
                type="button"
                disabled={pushBusy}
                onClick={() => void sendDevicePushTest('goal')}
                className="min-h-[40px] px-4 rounded-xl bg-[#f5c451] hover:bg-[#ffd466] text-[#05080f] text-xs font-black inline-flex items-center gap-2 transition-colors disabled:opacity-60"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Enviar Push real al móvil</span>
              </button>
            )}

            {isInstallable && !isInstalled && (
              <button
                type="button"
                onClick={() => void install()}
                className="min-h-[40px] px-3.5 rounded-xl bg-[#101c33] hover:bg-[#172847] border border-[#00a3ff]/40 text-xs font-bold text-[#00a3ff] inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isAndroid ? 'Instalar App Android' : 'Instalar App HYMKOORA'}</span>
              </button>
            )}
          </div>
        </div>

        {isIOS && !isInstalled && (
          <div className="rounded-xl bg-[#05080f] border border-[#f5c451]/40 px-3.5 py-2.5 text-xs text-slate-200 flex items-start gap-2.5">
            <Smartphone className="w-4 h-4 text-[#f5c451] shrink-0 mt-0.5" />
            <span>
              <strong className="text-[#f5c451]">Usuarios de iPhone / iPad (iOS):</strong> abre HYMKOORA en Safari, pulsa el botón{' '}
              <strong className="text-white">Compartir</strong> y elige{' '}
              <strong className="text-white">Añadir a pantalla de inicio</strong> para habilitar notificaciones Push en segundo plano.
            </span>
          </div>
        )}

        {pushStatusMessage && (
          <div className="rounded-xl bg-[#05080f] border border-[#00a3ff]/50 px-3.5 py-2.5 text-xs text-sky-100 flex items-center justify-between gap-2">
            <span>{pushStatusMessage}</span>
            <button
              type="button"
              onClick={clearPushStatusMessage}
              className="text-slate-400 hover:text-white text-xs font-semibold shrink-0"
            >
              Cerrar
            </button>
          </div>
        )}
      </section>

      {/* Granular Toggles + Test Console */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <section className="xl:col-span-2 rounded-2xl bg-[#0a1222] border border-[#1d2c4a] p-4 sm:p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm sm:text-base font-display font-bold text-white">
              Activar y desactivar cada tipo de aviso
            </h2>
            <span className="text-[11px] font-semibold text-[#f5c451]">
              Sincronizado con tu dispositivo
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {EVENT_TOGGLES.map((item) => {
              const checked = prefs[item.key];
              const activeCardClass =
                item.accent === 'red'
                  ? 'bg-red-500/10 border-red-500/55'
                  : item.accent === 'yellow'
                    ? 'bg-[#f5c451]/10 border-[#f5c451]/55'
                    : item.accent === 'gold'
                      ? 'bg-[#f5c451]/10 border-[#f5c451]/50'
                      : 'bg-[#0066ff]/15 border-[#00a3ff]/60';
              const switchActiveBg =
                item.accent === 'red'
                  ? 'bg-red-500'
                  : item.accent === 'yellow' || item.accent === 'gold'
                    ? 'bg-[#f5c451]'
                    : 'bg-[#00a3ff]';

              return (
                <button
                  key={item.key}
                  type="button"
                  role="switch"
                  aria-checked={checked}
                  onClick={() => updatePref(item.key, !checked)}
                  className={`text-left p-3.5 rounded-xl border transition-all flex items-start justify-between gap-3 ${
                    checked
                      ? activeCardClass
                      : 'bg-[#060b16] border-[#1d2c4a] opacity-75 hover:opacity-100'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="text-xs sm:text-sm font-bold text-white flex items-center gap-1.5">
                      {item.key === 'yellowCards' && (
                        <span className="inline-block w-2.5 h-3.5 rounded-[2px] bg-yellow-400 shrink-0" />
                      )}
                      {item.key === 'redCards' && (
                        <span className="inline-block w-2.5 h-3.5 rounded-[2px] bg-red-500 shrink-0" />
                      )}
                      <span>{item.title}</span>
                    </div>
                    <p className="text-[11px] text-slate-400 leading-snug">{item.description}</p>
                  </div>
                  <span
                    className={`mt-0.5 w-10 h-5 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
                      checked ? `${switchActiveBg} justify-end` : 'bg-[#1d2c4a] justify-start'
                    }`}
                  >
                    <span className="w-4 h-4 rounded-full bg-white shadow" />
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Test Console */}
        <section className="rounded-2xl bg-[#0a1222] border border-[#1d2c4a] p-4 sm:p-5 space-y-3">
          <h2 className="text-sm sm:text-base font-display font-bold text-white">
            Probar alertas al instante
          </h2>
          <p className="text-xs text-slate-400">
            Visualiza cómo llegan las notificaciones con datos reales del partido destacado en pantalla y Push.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-2">
            <button
              type="button"
              onClick={() => triggerTestAlert('pre_match_15')}
              className="min-h-[38px] px-3 rounded-xl bg-[#060b16] hover:bg-[#101c33] border border-[#f5c451]/40 text-xs font-semibold text-[#f5c451] flex items-center gap-2"
            >
              <Timer className="w-3.5 h-3.5" />
              <span>Probar 15 min antes</span>
            </button>
            <button
              type="button"
              onClick={() => triggerTestAlert('kickoff')}
              className="min-h-[38px] px-3 rounded-xl bg-[#060b16] hover:bg-[#101c33] border border-[#1d2c4a] text-xs font-semibold text-white flex items-center gap-2"
            >
              <Play className="w-3.5 h-3.5 text-[#00a3ff]" />
              <span>Probar inicio de partido</span>
            </button>
            <button
              type="button"
              onClick={() => triggerTestAlert('second_half')}
              className="min-h-[38px] px-3 rounded-xl bg-[#060b16] hover:bg-[#101c33] border border-[#1d2c4a] text-xs font-semibold text-white flex items-center gap-2"
            >
              <Clock className="w-3.5 h-3.5 text-[#00a3ff]" />
              <span>Probar inicio 2.ª parte</span>
            </button>
            <button
              type="button"
              onClick={() => triggerTestAlert('minute_update')}
              className="min-h-[38px] px-3 rounded-xl bg-[#060b16] hover:bg-[#101c33] border border-[#00a3ff]/40 text-xs font-semibold text-[#00a3ff] flex items-center gap-2"
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Probar minuto en directo</span>
            </button>
            <button
              type="button"
              onClick={() => triggerTestAlert('goal')}
              className="min-h-[38px] px-3 rounded-xl bg-[#0066ff]/20 hover:bg-[#0066ff]/30 border border-[#00a3ff]/60 text-xs font-black text-[#00a3ff] flex items-center gap-2"
            >
              <Goal className="w-3.5 h-3.5" />
              <span>Probar notificación de gol</span>
            </button>
            <button
              type="button"
              onClick={() => triggerTestAlert('var_disallowed')}
              className="min-h-[38px] px-3 rounded-xl bg-[#f5c451]/15 hover:bg-[#f5c451]/25 border border-[#f5c451]/55 text-xs font-bold text-[#f5c451] flex items-center gap-2"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Probar gol anulado VAR</span>
            </button>
            <button
              type="button"
              onClick={() => triggerTestAlert('yellow_card')}
              className="min-h-[38px] px-3 rounded-xl bg-[#f5c451]/10 hover:bg-[#f5c451]/20 border border-[#f5c451]/50 text-xs font-bold text-[#f5c451] flex items-center gap-2"
            >
              <span className="w-2.5 h-3.5 rounded-[2px] bg-yellow-400 shrink-0" />
              <span>Probar tarjeta amarilla</span>
            </button>
            <button
              type="button"
              onClick={() => triggerTestAlert('red_card')}
              className="min-h-[38px] px-3 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/50 text-xs font-bold text-red-300 flex items-center gap-2"
            >
              <span className="w-2.5 h-3.5 rounded-[2px] bg-red-500 shrink-0" />
              <span>Probar roja / 2.ª amarilla</span>
            </button>
            <button
              type="button"
              onClick={() => triggerTestAlert('postponed_delayed')}
              className="min-h-[38px] px-3 rounded-xl bg-[#060b16] hover:bg-[#101c33] border border-[#f5c451]/45 text-xs font-semibold text-[#f5c451] flex items-center gap-2"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Probar retraso / aplazado</span>
            </button>
            <button
              type="button"
              onClick={() => triggerTestAlert('fulltime')}
              className="min-h-[38px] px-3 rounded-xl bg-[#060b16] hover:bg-[#101c33] border border-[#f5c451]/45 text-xs font-bold text-white flex items-center gap-2"
            >
              <Flag className="w-3.5 h-3.5 text-[#f5c451]" />
              <span>Probar final (goles y tarjetas)</span>
            </button>
            <button
              type="button"
              onClick={() => triggerTestAlert('lineup')}
              className="min-h-[38px] px-3 rounded-xl bg-[#060b16] hover:bg-[#101c33] border border-[#00a3ff]/45 text-xs font-semibold text-[#00a3ff] flex items-center gap-2"
            >
              <ClipboardList className="w-3.5 h-3.5" />
              <span>Probar alineación confirmada</span>
            </button>
            <button
              type="button"
              onClick={() => triggerTestAlert('news')}
              className="min-h-[38px] px-3 rounded-xl bg-[#060b16] hover:bg-[#101c33] border border-[#f5c451]/45 text-xs font-semibold text-[#f5c451] flex items-center gap-2"
            >
              <Newspaper className="w-3.5 h-3.5" />
              <span>Probar noticia / fichaje</span>
            </button>
          </div>
        </section>
      </div>

      {/* Team, League & Player Subscription Picker */}
      <section className="rounded-2xl bg-[#0a1222] border border-[#1d2c4a] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm sm:text-base font-display font-bold text-white">
              Suscripción a Equipos, Ligas y Jugadores Favoritos
            </h2>
            <p className="text-xs text-slate-400">
              Elige clubes, competiciones y futbolistas para recibir sus goles, tarjetas y partidos al instante en tu móvil.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 bg-[#05080f] p-1 rounded-xl border border-[#1d2c4a] self-start">
            <button
              type="button"
              onClick={() => setSubTab('teams')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                subTab === 'teams'
                  ? 'bg-[#0066ff] text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Shield className="w-3.5 h-3.5" />
              <span>Equipos ({favoriteTeamIds.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('leagues')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                subTab === 'leagues'
                  ? 'bg-[#f5c451] text-[#05080f]'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Trophy className="w-3.5 h-3.5" />
              <span>Ligas ({favoriteLeagueIds.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('players')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                subTab === 'players'
                  ? 'bg-[#0066ff] text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Jugadores ({favoritePlayers.length})</span>
            </button>
          </div>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              subTab === 'teams'
                ? 'Buscar equipo o selección para suscribirte (ej. Real Madrid, Barça, Liverpool, Marruecos...)'
                : subTab === 'leagues'
                  ? 'Buscar competición o país (ej. LaLiga, Champions, Premier, Serie A...)'
                  : 'Buscar futbolista para seguir sus goles y tarjetas (ej. Mbappé, Yamal, Bellingham, Hakimi...)'
            }
            className="w-full min-h-[40px] pl-10 pr-4 rounded-xl bg-[#05080f] border border-[#1d2c4a] focus:border-[#00a3ff] text-xs sm:text-sm text-white placeholder:text-slate-500 outline-none"
          />
        </div>

        {subTab === 'teams' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5 max-h-[340px] overflow-y-auto pr-1">
            {filteredTeams.map((team) => {
              const active = isFavoriteTeam(team.id);
              return (
                <button
                  key={team.id}
                  type="button"
                  onClick={() => toggleFavoriteTeam(team.id)}
                  className={`p-3 rounded-xl border text-left flex items-center justify-between gap-2.5 transition-colors ${
                    active
                      ? 'bg-[#0066ff]/15 border-[#00a3ff]/65'
                      : 'bg-[#060b16] border-[#1d2c4a] hover:border-[#2d4470]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <TeamBadge
                      name={team.name}
                      shortCode={team.shortCode}
                      logo={team.logo}
                      primaryColor={team.primaryColor}
                      size="md"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">{team.name}</div>
                      <div className="text-[10px] text-slate-400 truncate">{team.leagueName}</div>
                    </div>
                  </div>
                  <Star
                    className={`w-4 h-4 shrink-0 ${
                      active ? 'fill-[#f5c451] text-[#f5c451]' : 'text-slate-500'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        ) : subTab === 'leagues' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[340px] overflow-y-auto pr-1">
            {filteredLeagues.map((league) => {
              const active = isFavoriteLeague(league.id);
              return (
                <button
                  key={league.id}
                  type="button"
                  onClick={() => toggleFavoriteLeague(league.id)}
                  className={`p-3 rounded-xl border text-left flex items-center justify-between gap-2.5 transition-colors ${
                    active
                      ? 'bg-[#f5c451]/15 border-[#f5c451]/65'
                      : 'bg-[#060b16] border-[#1d2c4a] hover:border-[#2d4470]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <LeagueBadge
                      name={league.name}
                      country={league.country}
                      countryCode={league.countryCode}
                      logo={league.logo}
                      size="md"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">{league.name}</div>
                      <div className="text-[10px] text-slate-400 truncate">{league.country}</div>
                    </div>
                  </div>
                  <Star
                    className={`w-4 h-4 shrink-0 ${
                      active ? 'fill-[#f5c451] text-[#f5c451]' : 'text-slate-500'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        ) : (
          <div className="space-y-3">
            {favoritePlayers.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {favoritePlayers.map((fp) => (
                  <button
                    key={fp.id}
                    type="button"
                    onClick={() => toggleFavoritePlayer(fp)}
                    className="px-2.5 py-1.5 rounded-lg bg-[#f5c451]/15 border border-[#f5c451]/55 text-xs font-semibold text-white inline-flex items-center gap-2 hover:bg-[#f5c451]/25 transition-colors"
                  >
                    <PlayerAvatar name={fp.name} photo={fp.photo} size="sm" />
                    <span>{fp.name}</span>
                    <Star className="w-3.5 h-3.5 fill-[#f5c451] text-[#f5c451]" />
                  </button>
                ))}
              </div>
            )}

            {playersLoading ? (
              <div className="py-6 flex items-center justify-center gap-2 text-xs text-slate-400">
                <Loader2 className="w-4 h-4 animate-spin text-[#00a3ff]" />
                <span>Buscando futbolistas en el directorio oficial...</span>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5 max-h-[340px] overflow-y-auto pr-1">
                {directoryPlayers.slice(0, 36).map((player) => {
                  const active = isFavoritePlayer(player.playerId);
                  return (
                    <button
                      key={`${player.playerId}-${player.teamId}`}
                      type="button"
                      onClick={() =>
                        toggleFavoritePlayer({
                          id: player.playerId,
                          name: player.name,
                          teamName: player.teamName,
                          photo: player.photo,
                        })
                      }
                      className={`p-3 rounded-xl border text-left flex items-center justify-between gap-2.5 transition-colors ${
                        active
                          ? 'bg-[#0066ff]/15 border-[#00a3ff]/65'
                          : 'bg-[#060b16] border-[#1d2c4a] hover:border-[#2d4470]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <PlayerAvatar
                          name={player.name}
                          photo={player.photo}
                          jerseyNumber={player.jerseyNumber}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">{player.name}</div>
                          <div className="text-[10px] text-slate-400 truncate">
                            {player.teamName} · {player.position}
                          </div>
                        </div>
                      </div>
                      <Star
                        className={`w-4 h-4 shrink-0 ${
                          active ? 'fill-[#f5c451] text-[#f5c451]' : 'text-slate-500'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Notification Feed History */}
      <section className="rounded-2xl bg-[#0a1222] border border-[#1d2c4a] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1d2c4a] pb-3">
          <div className="flex items-center gap-2">
            <h2 className="text-sm sm:text-base font-display font-bold text-white">
              Historial de alertas ({notifications.length})
            </h2>
            {unreadCount > 0 && (
              <span className="px-2 py-0.5 rounded bg-[#f5c451] text-[#05080f] font-mono text-[11px] font-black">
                {unreadCount} sin leer
              </span>
            )}
          </div>

          {notifications.length > 0 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={markAllRead}
                className="px-3 py-1.5 rounded-xl bg-[#060b16] hover:bg-[#101c33] border border-[#1d2c4a] text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5"
              >
                <CheckCheck className="w-3.5 h-3.5 text-[#00a3ff]" />
                <span>Marcar leído</span>
              </button>
              <button
                type="button"
                onClick={clearNotifications}
                className="px-3 py-1.5 rounded-xl bg-[#060b16] hover:bg-red-500/15 border border-[#1d2c4a] hover:border-red-500/40 text-xs font-semibold text-red-300 inline-flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Limpiar</span>
              </button>
            </div>
          )}
        </div>

        {notifications.length === 0 ? (
          <div className="py-8 text-center space-y-2.5">
            <p className="text-sm font-bold text-white">Todavía no hay alertas en esta sesión</p>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              Suscríbete arriba a tus equipos y ligas o sigue partidos individuales con la estrella para recibir goles, tarjetas y resultados reales al instante.
            </p>
            <div className="pt-1">
              <Link
                to="/favoritos"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-[#0066ff] to-[#00a3ff] text-white text-xs font-bold"
              >
                Ver mis partidos favoritos
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            {notifications.map((n: FavoriteMatchNotification) => {
              const badge = getHistoryBadge(n.kind, n.cardKind);
              return (
                <Link
                  key={n.id}
                  to={n.matchId > 0 ? `/partido/${n.matchId}` : '/notificaciones'}
                  onClick={() => markAsRead(n.id)}
                  className={`block rounded-xl p-3.5 border transition-colors ${
                    n.read
                      ? 'bg-[#060b16] border-[#1d2c4a] hover:border-[#2d4470]'
                      : 'bg-[#0066ff]/10 border-[#00a3ff]/60 hover:bg-[#0066ff]/15'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-black tracking-wide shrink-0 ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                      <span className="text-xs font-bold text-white truncate">{n.title}</span>
                    </div>
                    <span className="font-mono text-xs font-bold text-[#f5c451] tabular-nums shrink-0">
                      {n.minuteLabel}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-3 mt-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {n.homeTeam && (
                        <TeamBadge
                          name={n.homeTeam.name}
                          shortCode={n.homeTeam.shortCode}
                          logo={n.homeTeam.logo}
                          size="sm"
                        />
                      )}
                      <span className="text-xs text-slate-200 truncate">{n.subtitle}</span>
                      {n.awayTeam && (
                        <TeamBadge
                          name={n.awayTeam.name}
                          shortCode={n.awayTeam.shortCode}
                          logo={n.awayTeam.logo}
                          size="sm"
                        />
                      )}
                    </div>
                    {n.score && (
                      <span className="font-mono text-sm font-black text-[#00a3ff] tabular-nums shrink-0">
                        {n.score}
                      </span>
                    )}
                  </div>

                  {(n.scorer || n.leagueName || n.scorerPhoto || n.goalType) && (
                    <div className="mt-2 flex items-center gap-2 text-[11px] text-slate-400">
                      {n.scorerPhoto && (
                        <img
                          src={n.scorerPhoto}
                          alt={n.scorer ?? 'Jugador'}
                          referrerPolicy="no-referrer"
                          className="w-6 h-6 rounded-full object-cover border border-[#00a3ff]/60 shrink-0 bg-[#05080f]"
                        />
                      )}
                      <div className="truncate">
                        {n.scorer ? <span className="text-slate-200 font-semibold">{n.scorer}</span> : null}
                        {n.goalType ? (
                          <span className="text-[#f5c451] font-semibold"> ({n.goalType})</span>
                        ) : null}
                        {n.scorer ? ' · ' : ''}
                        {n.leagueName}
                      </div>
                    </div>
                  )}

                  {n.kind === 'fulltime' && (n.scorersSummary || n.cardsSummary) && (
                    <div className="mt-2 pt-2 border-t border-[#1d2c4a] space-y-1 text-[11px]">
                      {n.scorersSummary && (
                        <div className="text-slate-200">
                          <span className="text-[#00a3ff] font-bold">Goleadores: </span>
                          {n.scorersSummary}
                        </div>
                      )}
                      {n.cardsSummary && (
                        <div className="text-slate-300">
                          <span className="text-[#f5c451] font-bold">Tarjetas: </span>
                          {n.cardsSummary}
                        </div>
                      )}
                    </div>
                  )}
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
