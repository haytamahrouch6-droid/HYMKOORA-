import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, BellOff, BellRing, Cloud, LogIn, Star, Trash2, Volume2, VolumeX, X } from 'lucide-react';
import { LeagueBadge, TeamBadge } from '../components/BrandLogo';
import { DataSourceNotice } from '../components/DataSourceNotice';
import { MatchGroupList } from '../components/MatchRow';
import { useAuth } from '../context/AuthContext';
import { useFavorites } from '../context/FavoritesContext';
import { useLiveNotifications } from '../context/LiveNotificationsContext';
import { fetchAllTeams, fetchFixtures, fetchLeagues } from '../lib/api';
import type { DataSourceMode, League, Match, TeamSummary } from '../types/football';

export function FavoritesPage() {
  const { user, openAuthModal } = useAuth();
  const {
    favoriteMatchIds,
    favoriteTeamIds,
    favoriteLeagueIds,
    syncedToCloud,
    toggleFavoriteTeam,
    toggleFavoriteLeague,
  } = useFavorites();
  const {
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
    triggerTestAlert,
  } = useLiveNotifications();

  const [matches, setMatches] = useState<Match[]>([]);
  const [leagues, setLeagues] = useState<League[]>([]);
  const [teamsCatalog, setTeamsCatalog] = useState<TeamSummary[]>([]);
  const [source, setSource] = useState<DataSourceMode>('unavailable');
  const [notice, setNotice] = useState<string | undefined>();
  const [updatedAt, setUpdatedAt] = useState<string | undefined>();
  const [loading, setLoading] = useState(true);

  const loadFavoritesFeed = useCallback(async () => {
    setLoading(true);
    try {
      const [fixRes, leaguesRes, teamsRes] = await Promise.all([
        fetchFixtures({}),
        fetchLeagues(),
        fetchAllTeams(),
      ]);
      setMatches(fixRes.data);
      setLeagues(leaguesRes.data);
      setTeamsCatalog(teamsRes.data);
      setSource(fixRes.source);
      setNotice(fixRes.notice);
      setUpdatedAt(fixRes.updatedAt);
    } catch {
      // keep existing state cleanly on transient offline/fetch error
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFavoritesFeed();
  }, [loadFavoritesFeed]);

  const favMatches = matches.filter(
    (m) =>
      favoriteMatchIds.includes(m.id) ||
      favoriteTeamIds.includes(m.homeTeam.id) ||
      favoriteTeamIds.includes(m.awayTeam.id) ||
      favoriteLeagueIds.includes(m.leagueId),
  );
  const finishedFavMatches = favMatches.filter((m) => ['FT', 'AET', 'PEN'].includes(m.statusShort));

  const favLeagues = leagues.filter((l) => favoriteLeagueIds.includes(l.id));
  const favTeams = teamsCatalog.filter((t) => favoriteTeamIds.includes(t.id));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-[#f5c451]">
            <Star className="w-4 h-4 fill-[#f5c451]" />
            <span>Seguimiento personalizado · Alertas en directo y final</span>
          </div>
          <h1 className="text-2xl font-display font-bold text-white mt-1">
            Partidos, equipos y ligas favoritas
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {pushSupported && (
            <button
              type="button"
              onClick={() => void togglePushNotifications()}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                pushEnabled && pushPermission === 'granted'
                  ? 'bg-[#0066ff]/20 border-[#00a3ff]/60 text-[#00a3ff]'
                  : pushPermission === 'denied'
                    ? 'bg-red-500/10 border-red-500/40 text-red-300'
                    : 'bg-[#0a1222] border-[#1d2c4a] text-slate-200 hover:text-white'
              }`}
            >
              {pushEnabled && pushPermission === 'granted' ? (
                <BellRing className="w-3.5 h-3.5" />
              ) : (
                <BellOff className="w-3.5 h-3.5" />
              )}
              <span>
                {pushEnabled && pushPermission === 'granted'
                  ? 'Push: Activas'
                  : pushPermission === 'denied'
                    ? 'Push bloqueadas'
                    : 'Activar notificaciones push'}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={toggleLeagueAlerts}
            className={`min-h-[38px] px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
              leagueAlertsEnabled
                ? 'bg-[#0066ff]/20 border-[#00a3ff]/60 text-[#00a3ff]'
                : 'bg-[#0a1222] border-[#1d2c4a] text-slate-300 hover:text-white'
            }`}
          >
            <Bell className="w-3.5 h-3.5" />
            <span>{leagueAlertsEnabled ? 'Avisos de ligas: Activos' : 'Avisos de ligas: Pausados'}</span>
          </button>
          <button
            type="button"
            onClick={toggleSound}
            className={`min-h-[38px] px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
              soundEnabled
                ? 'bg-[#0a1222] border-[#f5c451]/60 text-[#f5c451]'
                : 'bg-[#0a1222] border-[#1d2c4a] text-slate-400 hover:text-white'
            }`}
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            <span>{soundEnabled ? 'Sonido gol: ON' : 'Sonido gol: OFF'}</span>
          </button>
          <button
            type="button"
            onClick={() => triggerTestAlert('goal')}
            className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#0066ff] text-white font-semibold text-xs hover:bg-[#00a3ff] transition-colors"
          >
            Probar alerta de gol
          </button>
          <button
            type="button"
            onClick={() => triggerTestAlert('fulltime')}
            className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#0a1222] border border-[#1d2c4a] text-slate-200 hover:text-white font-medium text-xs transition-colors"
          >
            Probar final de partido
          </button>
        </div>
      </div>

      {pushStatusMessage && (
        <div className="rounded-xl bg-[#0a1222] border border-[#00a3ff]/40 px-4 py-3 flex items-center justify-between gap-3 text-xs text-slate-200">
          <span>{pushStatusMessage}</span>
          <button
            type="button"
            onClick={clearPushStatusMessage}
            className="text-slate-400 hover:text-white shrink-0"
            aria-label="Cerrar aviso"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <DataSourceNotice
        source={source}
        notice={notice}
        updatedAt={updatedAt}
        onRefresh={loadFavoritesFeed}
        refreshing={loading}
      />

      {/* Cloud Sync Banner */}
      {user ? (
        <div className="rounded-xl bg-[#0a1222] border border-[#0066ff]/35 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-slate-200">
            <Cloud className="w-4 h-4 text-[#00a3ff] shrink-0" />
            <span>
              {syncedToCloud
                ? `Favoritos sincronizados en la nube con ${user.displayName || user.email || 'tu cuenta'}.`
                : 'Sincronizando favoritos con tu cuenta...'}
            </span>
          </div>
          <Link to="/cuenta" className="text-[#00a3ff] font-semibold hover:underline">
            Ver mi cuenta
          </Link>
        </div>
      ) : (
        <div className="rounded-xl bg-[#0a1222] border border-[#1d2c4a] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <span className="text-slate-300">
            Inicia sesión con <strong className="text-white">Google</strong> o <strong className="text-white">Facebook</strong> para guardar tus equipos favoritos en cualquier dispositivo.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="min-h-[34px] px-3 py-1 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] text-white font-bold inline-flex items-center gap-1.5 transition-colors"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Iniciar sesión</span>
            </button>
            <button
              type="button"
              onClick={() => openAuthModal('register')}
              className="min-h-[34px] px-3 py-1 rounded-lg bg-[#182338] hover:bg-[#1f2d47] border border-[#35445a] text-white font-semibold transition-colors"
            >
              Regístrate
            </button>
          </div>
        </div>
      )}

      {/* Saved Teams & Leagues Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Teams */}
        <section className="rounded-[13px] bg-[#141e30] border border-[#29374c] p-4 space-y-3">
          <h2 className="text-sm font-semibold text-white">
            Mis equipos ({favoriteTeamIds.length})
          </h2>
          {favoriteTeamIds.length === 0 ? (
            <p className="text-xs text-slate-400">
              No sigues ningún equipo todavía. Pulsa la estrella junto a cualquier club para seguir sus partidos.
            </p>
          ) : (
            <div className="space-y-2">
              {favoriteTeamIds.map((tid) => {
                const info = favTeams.find((t) => t.id === tid);
                return (
                  <div
                    key={tid}
                    className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-[#101a2b] border border-[#29374c]"
                  >
                    <Link
                      to={`/equipo/${tid}`}
                      className="flex items-center gap-2.5 min-w-0 hover:text-[#00a3ff]"
                    >
                      <TeamBadge
                        name={info?.name ?? `Equipo #${tid}`}
                        shortCode={info?.shortCode}
                        logo={info?.logo}
                        primaryColor={info?.primaryColor}
                        size="sm"
                      />
                      <span className="text-sm font-medium text-white truncate">
                        {info?.name ?? `Equipo #${tid}`}
                      </span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => toggleFavoriteTeam(tid)}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-red-400"
                      aria-label="Eliminar equipo de favoritos"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Leagues */}
        <section className="rounded-[13px] bg-[#141e30] border border-[#29374c] p-4 space-y-3">
          <h2 className="text-sm font-semibold text-white">
            Mis competiciones ({favoriteLeagueIds.length})
          </h2>
          {favoriteLeagueIds.length === 0 ? (
            <p className="text-xs text-slate-400">
              Añade ligas o torneos favoritos para ver sus partidos destacados aquí.
            </p>
          ) : (
            <div className="space-y-2">
              {favoriteLeagueIds.map((lid) => {
                const info = favLeagues.find((l) => l.id === lid);
                return (
                  <div
                    key={lid}
                    className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-[#101a2b] border border-[#29374c]"
                  >
                    <Link
                      to={`/liga/${lid}`}
                      className="flex items-center gap-2.5 min-w-0 hover:text-[#00a3ff]"
                    >
                      <LeagueBadge
                        leagueId={lid}
                        name={info?.name ?? `Liga #${lid}`}
                        countryCode={info?.countryCode}
                        logo={info?.logo}
                        size="sm"
                      />
                      <span className="text-sm font-medium text-white truncate">
                        {info?.name ?? `Competición #${lid}`}
                      </span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => toggleFavoriteLeague(lid)}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-red-400"
                      aria-label="Eliminar competición de favoritos"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Matches for Favorites */}
      <section className="space-y-3">
        <h2 className="text-base font-display font-semibold text-white">
          Partidos de tus favoritos hoy ({favMatches.length})
        </h2>
        {loading ? (
          <div className="h-36 rounded-[13px] bg-[#141e30] border border-[#29374c] animate-pulse" />
        ) : (
          <MatchGroupList
            matches={favMatches}
            emptyTitle="No hay partidos de tus favoritos hoy"
            emptyDescription="Marca cualquier partido con la estrella para recibir notificaciones en directo."
          />
        )}
      </section>

      {finishedFavMatches.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-display font-semibold text-white">
            Favoritos · Final del partido ({finishedFavMatches.length})
          </h2>
          <MatchGroupList matches={finishedFavMatches} />
        </section>
      )}
    </div>
  );
}
