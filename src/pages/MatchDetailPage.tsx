import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, ExternalLink, MapPin, Star, Swords, Tv, User } from 'lucide-react';
import { LeagueBadge, TeamBadge } from '../components/BrandLogo';
import { DataSourceNotice } from '../components/DataSourceNotice';
import { HeadToHeadSection } from '../components/HeadToHeadSection';
import { isMatchLive } from '../components/MatchRow';
import { ShareMatchButton } from '../components/ShareMatchButton';
import { TacticalLineupPitch } from '../components/TacticalLineupPitch';
import { useAuth } from '../context/AuthContext';
import { useFavorites } from '../context/FavoritesContext';
import { useLocale } from '../context/LocaleContext';
import { useOfflineMode } from '../hooks/useOnlineStatus';
import { fetchMatchDetail } from '../lib/api';
import { getMatchBroadcast } from '../lib/broadcast';
import { getLiveMatchClock, useLiveClockNow } from '../lib/liveClock';
import { recordQueryHistory } from '../lib/queryHistory';
import type { DataSourceMode, Match } from '../types/football';

type MatchTab = 'summary' | 'stats' | 'lineups' | 'h2h';
type EventFilter = 'all' | 'Goal' | 'Card' | 'Subst';

export function MatchDetailPage() {
  const { id } = useParams();
  const matchId = Number(id);
  const [tab, setTab] = useState<MatchTab>('summary');
  const [eventFilter, setEventFilter] = useState<EventFilter>('all');
  const [match, setMatch] = useState<Match | null>(null);
  const [source, setSource] = useState<DataSourceMode>('unavailable');
  const [notice, setNotice] = useState<string | undefined>();
  const [updatedAt, setUpdatedAt] = useState<string | undefined>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const { user } = useAuth();
  const { isFavoriteTeam, toggleFavoriteTeam, isFavoriteMatch, toggleFavoriteMatch } = useFavorites();
  const { formatMatchTime, broadcastCountryCode } = useLocale();
  const { isOffline } = useOfflineMode();

  const loadMatch = useCallback(async (silent = false) => {
    if (!Number.isInteger(matchId) || matchId <= 0) {
      setError('Partido no válido.');
      setLoading(false);
      return;
    }
    if (!silent) {
      setLoading(true);
      setError(null);
    }
    try {
      const res = await fetchMatchDetail(matchId);
      setMatch(res.data);
      setSource(res.source);
      setNotice(res.notice);
      setUpdatedAt(res.updatedAt);
    } catch (err) {
      if (!silent) {
        setError(err instanceof Error ? err.message : 'No se pudo cargar el partido.');
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, [matchId]);

  useEffect(() => {
    loadMatch(false);
  }, [loadMatch, isOffline]);

  useEffect(() => {
    if (!match) return;
    recordQueryHistory(user?.uid, {
      type: 'match',
      title: `${match.homeTeam.name} vs ${match.awayTeam.name}`,
      subtitle: `${match.leagueName} · ${match.date}`,
      url: `/partido/${match.id}`,
    });
  }, [match?.id, user?.uid]);

  const isSnapshotOffline = isOffline || Boolean(match?.offlineSnapshot);
  const liveMatchActive = Boolean(!isSnapshotOffline && match && isMatchLive(match));
  const nowMs = useLiveClockNow(liveMatchActive);

  useEffect(() => {
    if (!liveMatchActive) return;
    const id = setInterval(() => {
      void loadMatch(true);
    }, 15_000);
    return () => clearInterval(id);
  }, [liveMatchActive, loadMatch]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-44 rounded-[13px] bg-[#141e30] border border-[#29374c] animate-pulse" />
        <div className="h-64 rounded-[13px] bg-[#141e30] border border-[#29374c] animate-pulse" />
      </div>
    );
  }

  if (error || !match) {
    return (
      <div className="p-6 rounded-[13px] bg-[#141e30] border border-red-500/30 text-sm text-red-300">
        {error ?? 'Partido no encontrado.'}
      </div>
    );
  }

  const rawLive = isMatchLive(match);
  const live = !isSnapshotOffline && rawLive;
  const liveClock = getLiveMatchClock(match, nowMs);
  const homeFav = isFavoriteTeam(match.homeTeam.id);
  const awayFav = isFavoriteTeam(match.awayTeam.id);
  const matchFav = isFavoriteMatch(match.id);
  const localKickoffTime = formatMatchTime(match.kickoffIso, match.kickoffTime);
  const broadcast = getMatchBroadcast(match, broadcastCountryCode);
  const h2hList = match.h2hMatches ?? [];
  const h2hBalance = h2hList.reduce(
    (acc, h) => {
      if (h.homeScore === null || h.awayScore === null) return acc;
      const homeIsCurrent = h.homeTeam.id === match.homeTeam.id;
      const curHomeGoals = homeIsCurrent ? h.homeScore : h.awayScore;
      const curAwayGoals = homeIsCurrent ? h.awayScore : h.homeScore;
      if (curHomeGoals > curAwayGoals) acc.homeWins += 1;
      else if (curAwayGoals > curHomeGoals) acc.awayWins += 1;
      else acc.draws += 1;
      return acc;
    },
    { homeWins: 0, draws: 0, awayWins: 0 }
  );

  return (
    <div className="space-y-5">
      {/* Breadcrumb & League Link */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to={`/liga/${match.leagueId}`}
          className="inline-flex items-center gap-2 text-xs text-slate-300 hover:text-[#00a3ff] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <LeagueBadge leagueId={match.leagueId} name={match.leagueName} logo={match.leagueLogo} size="sm" />
          <span className="font-medium">{match.leagueName}</span>
          <span aria-hidden="true" className="text-slate-600">
            ·
          </span>
          <span className="text-slate-400">{match.round}</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2.5">
          <ShareMatchButton match={match} />
          <button
            type="button"
            onClick={() => toggleFavoriteMatch(match.id)}
            className={`min-h-[36px] px-3 py-1 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
              matchFav
                ? 'bg-[#f5c451]/15 border-[#f5c451]/60 text-[#f5c451]'
                : 'bg-[#0a1222] border-[#1d2c4a] text-slate-300 hover:text-white'
            }`}
          >
            <Star className={`w-3.5 h-3.5 ${matchFav ? 'fill-[#f5c451] text-[#f5c451]' : ''}`} />
            <span>{matchFav ? 'Alertas activas' : 'Seguir partido'}</span>
          </button>
          <div className="text-xs text-slate-400 font-mono tabular-nums">
            {match.date} · {localKickoffTime}
          </div>
        </div>
      </div>

      {/* Scoreboard Hero */}
      <section className="p-5 sm:p-7 rounded-[13px] bg-gradient-to-br from-[#09152b] via-[#0a1222] to-[#05080f] border border-[#0066ff]/35">
        <div className="grid grid-cols-3 items-center gap-3 sm:gap-6">
          {/* Home Team */}
          <div className="flex flex-col items-center text-center gap-2.5">
            <Link to={`/equipo/${match.homeTeam.id}`} className="group flex flex-col items-center gap-2">
              <TeamBadge
                teamId={match.homeTeam.id}
                name={match.homeTeam.name}
                shortCode={match.homeTeam.shortCode}
                logo={match.homeTeam.logo}
                primaryColor={match.homeTeam.primaryColor}
                size="lg"
              />
              <span className="text-sm sm:text-base font-display font-bold text-white group-hover:text-[#00a3ff] transition-colors">
                {match.homeTeam.name}
              </span>
            </Link>
            <button
              type="button"
              onClick={() => toggleFavoriteTeam(match.homeTeam.id)}
              className="text-xs text-slate-400 hover:text-[#f5c451] inline-flex items-center gap-1"
            >
              <Star className={`w-3.5 h-3.5 ${homeFav ? 'text-[#f5c451] fill-[#f5c451]' : ''}`} />
              <span>{homeFav ? 'Favorito' : 'Seguir'}</span>
            </button>
          </div>

          {/* Center Score */}
          <div className="flex flex-col items-center text-center">
            <div
              className={`font-mono text-xs font-semibold tabular-nums mb-1.5 ${
                live ? 'text-[#00a3ff]' : isSnapshotOffline && rawLive ? 'text-[#f5c451]' : 'text-slate-400'
              }`}
            >
              {live
                ? `${liveClock.detailText} · ${liveClock.periodLabel}`
                : isSnapshotOffline && rawLive
                  ? 'Último dato guardado sin conexión (no actual)'
                  : match.statusLabel}
            </div>
            <div
              className={`text-3xl sm:text-5xl font-mono font-bold tabular-nums tracking-tight ${
                live ? 'text-[#00a3ff]' : 'text-white'
              }`}
            >
              {match.homeScore !== null && match.awayScore !== null
                ? `${match.homeScore} : ${match.awayScore}`
                : localKickoffTime}
            </div>
            {live && liveClock.digitalClock && (
              <div className="mt-2 px-2.5 py-0.5 rounded bg-[#05080f] border border-[#00a3ff]/45 font-mono text-xs font-bold text-[#f5c451] tabular-nums">
                {liveClock.digitalClock}
              </div>
            )}
            {match.halftimeScore &&
              match.halftimeScore.home !== null &&
              match.halftimeScore.away !== null && (
                <div className="text-xs font-mono text-slate-400 mt-2 tabular-nums">
                  Descanso ({match.halftimeScore.home} - {match.halftimeScore.away})
                </div>
              )}
          </div>

          {/* Away Team */}
          <div className="flex flex-col items-center text-center gap-2.5">
            <Link to={`/equipo/${match.awayTeam.id}`} className="group flex flex-col items-center gap-2">
              <TeamBadge
                teamId={match.awayTeam.id}
                name={match.awayTeam.name}
                shortCode={match.awayTeam.shortCode}
                logo={match.awayTeam.logo}
                primaryColor={match.awayTeam.primaryColor}
                size="lg"
              />
              <span className="text-sm sm:text-base font-display font-bold text-white group-hover:text-[#00a3ff] transition-colors">
                {match.awayTeam.name}
              </span>
            </Link>
            <button
              type="button"
              onClick={() => toggleFavoriteTeam(match.awayTeam.id)}
              className="text-xs text-slate-400 hover:text-[#f5c451] inline-flex items-center gap-1"
            >
              <Star className={`w-3.5 h-3.5 ${awayFav ? 'text-[#f5c451] fill-[#f5c451]' : ''}`} />
              <span>{awayFav ? 'Favorito' : 'Seguir'}</span>
            </button>
          </div>
        </div>

        {/* Scorers & Assists Summary */}
        {(match.events ?? []).some((e) => e.type === 'Goal') && (
          <div className="mt-4 pt-3 border-t border-[#1d2c4a]/70 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            {[match.homeTeam.id, match.awayTeam.id].map((tid, sideIdx) => {
              const goalsSide = (match.events ?? []).filter(
                (e) => e.type === 'Goal' && e.teamId === tid,
              );
              return (
                <div
                  key={`scorers-${tid}`}
                  className={`flex flex-wrap items-center gap-x-3 gap-y-1 ${
                    sideIdx === 1 ? 'sm:justify-end text-left sm:text-right' : 'justify-start'
                  }`}
                >
                  {goalsSide.map((g) => (
                    <span key={g.id} className="inline-flex items-center gap-1 text-slate-200">
                      <span className="font-mono text-[#00a3ff] font-bold">
                        {g.minute}
                        {g.extraMinute ? `+${g.extraMinute}` : ''}&apos;
                      </span>
                      <span className="font-semibold">{g.player}</span>
                      {g.assist && <span className="text-slate-400">(Asist. {g.assist})</span>}
                    </span>
                  ))}
                </div>
              );
            })}
          </div>
        )}

        {/* Venue, Referee & Official TV Guide Metadata */}
        <div className="mt-6 pt-4 border-t border-[#1d2c4a] flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-[#00a3ff]" />
            <span>
              {match.venue || 'Datos no disponibles'}
              {match.city ? `, ${match.city}` : ''}
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <User className="w-3.5 h-3.5 text-[#00a3ff]" />
            <span>Árbitro: {match.referee || 'Datos no disponibles'}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-slate-300">
            <Tv className="w-3.5 h-3.5 text-[#f5c451]" />
            <span>Canal oficial: {broadcast.channel}</span>
          </span>
          <a
            href={broadcast.url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] text-white font-semibold transition-colors"
          >
            <span>{broadcast.ctaLabel}</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </section>

      <DataSourceNotice
        source={source}
        notice={notice}
        updatedAt={updatedAt}
        onRefresh={() => loadMatch(false)}
        refreshing={loading}
      />

      {/* Tabs */}
      <div className="flex items-center gap-1 p-1 rounded-lg bg-[#05080f] border border-[#1d2c4a] overflow-x-auto">
        {(
          [
            ['summary', 'Resumen y Eventos'],
            ['stats', 'Estadísticas'],
            [
              'lineups',
              match.lineups?.home.confirmed || match.lineups?.away.confirmed
                ? 'Alineación confirmada'
                : 'Alineaciones',
            ],
            [
              'h2h',
              h2hList.length > 0 ? `Cara a Cara (${h2hList.length})` : 'Cara a Cara (H2H)',
            ],
          ] as [MatchTab, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`min-h-[36px] px-3.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              tab === key
                ? 'bg-[#0066ff] text-white font-semibold'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {tab === 'summary' && (
        <div className="space-y-4">
          {match.lineups && (
            <div className="rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs">
                <CheckCircle2 className="w-4 h-4 text-[#00a3ff] shrink-0" />
                <span className="font-semibold text-white">
                  {match.lineups.home.confirmed || match.lineups.away.confirmed
                    ? 'Alineación confirmada'
                    : 'Alineaciones disponibles'}
                </span>
                <span className="font-mono text-[#f5c451]">
                  {match.homeTeam.shortCode} {match.lineups.home.formation} ·{' '}
                  {match.lineups.away.formation} {match.awayTeam.shortCode}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setTab('lineups')}
                className="min-h-[32px] px-3 py-1 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] text-white font-semibold text-xs transition-colors"
              >
                Ver campo táctico
              </button>
            </div>
          )}

          {match.teamForm &&
            (match.teamForm.home.length > 0 || match.teamForm.away.length > 0) && (
              <div className="rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs font-semibold text-white">
                  Últimos cinco resultados
                </div>
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                  {[
                    { team: match.homeTeam, entries: match.teamForm.home.slice(-5) },
                    { team: match.awayTeam, entries: match.teamForm.away.slice(-5) },
                  ].map((side) => (
                    <div key={side.team.id} className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-slate-300">
                        {side.team.shortCode}
                      </span>
                      <div className="flex items-center gap-1">
                        {side.entries.map((entry, idx) => {
                          const r = entry.result;
                          const label = r === 'W' ? 'G' : r === 'D' ? 'E' : 'P';
                          const cls =
                            r === 'W'
                              ? 'bg-[#0066ff]/25 text-[#00a3ff] border-[#00a3ff]/50'
                              : r === 'D'
                                ? 'bg-[#f5c451]/15 text-[#f5c451] border-[#f5c451]/45'
                                : 'bg-rose-500/15 text-rose-400 border-rose-500/35';
                          return (
                            <span
                              key={`${side.team.id}-f-${idx}`}
                              title={`${entry.opponentName} (${entry.score})`}
                              className={`w-5 h-5 inline-flex items-center justify-center rounded text-[10px] font-mono font-bold border ${cls}`}
                            >
                              {label}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

          {h2hList.length > 0 && (
            <div className="rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <Swords className="w-4 h-4 text-[#f5c451] shrink-0" />
                <span className="font-semibold text-white">Cara a Cara (H2H)</span>
                <span className="font-mono text-slate-300 tabular-nums">
                  <span className="text-[#00a3ff] font-semibold">
                    {h2hBalance.homeWins} {match.homeTeam.shortCode}
                  </span>
                  <span aria-hidden="true" className="mx-1.5 text-slate-600">
                    ·
                  </span>
                  <span>{h2hBalance.draws} Empates</span>
                  <span aria-hidden="true" className="mx-1.5 text-slate-600">
                    ·
                  </span>
                  <span className="text-[#f5c451] font-semibold">
                    {h2hBalance.awayWins} {match.awayTeam.shortCode}
                  </span>
                </span>
              </div>
              <button
                type="button"
                onClick={() => setTab('h2h')}
                className="min-h-[32px] px-3 py-1 rounded-lg bg-[#101c33] hover:bg-[#172847] border border-[#1d3054] text-xs font-semibold text-[#00a3ff] transition-colors"
              >
                Comparativa H2H
              </button>
            </div>
          )}

          <section className="rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] overflow-hidden">
            <div className="px-4 py-3 bg-[#060d1b] border-b border-[#1d2c4a] flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold text-white">Cronología de eventos</span>
              <div className="flex items-center gap-1">
                {(
                  [
                    ['all', 'Todos'],
                    ['Goal', 'Goles'],
                    ['Card', 'Tarjetas'],
                    ['Subst', 'Cambios'],
                  ] as [EventFilter, string][]
                ).map(([fKey, fLabel]) => (
                  <button
                    key={fKey}
                    type="button"
                    onClick={() => setEventFilter(fKey)}
                    className={`min-h-[28px] px-2.5 py-0.5 rounded-md text-[11px] font-medium transition-colors ${
                      eventFilter === fKey
                        ? 'bg-[#0066ff] text-white'
                        : 'bg-[#0a1222] text-slate-300 hover:text-white border border-[#1d2c4a]'
                    }`}
                  >
                    {fLabel}
                  </button>
                ))}
              </div>
            </div>
          {!match.events || match.events.length === 0 ? (
            <div className="p-6 text-sm text-slate-400">
              {match.statusShort === 'NS'
                ? 'El partido aún no ha comenzado. Los goles, tarjetas, VAR y sustituciones aparecerán aquí en directo.'
                : 'Sin eventos destacados registrados en este encuentro.'}
            </div>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {match.events
                .filter((ev) => eventFilter === 'all' || ev.type === eventFilter)
                .map((ev) => {
                const isHome = ev.teamId === match.homeTeam.id;
                const detailLower = ev.detail.toLowerCase();
                const isSecondYellow =
                  ev.type === 'Card' &&
                  (ev.cardKind === 'second_yellow' ||
                    detailLower.includes('segunda amarilla') ||
                    detailLower.includes('second yellow'));
                const isRed =
                  ev.type === 'Card' &&
                  (ev.cardKind === 'red' ||
                    detailLower.includes('red') ||
                    detailLower.includes('roja'));
                const isVarDisallowed =
                  ev.type === 'Var' &&
                  (detailLower.includes('anulado') ||
                    detailLower.includes('disallowed') ||
                    detailLower.includes('no goal'));

                const goalTypeLabel =
                  ev.goalType === 'penalti'
                    ? 'GOL DE PENALTI'
                    : ev.goalType === 'cabeza'
                      ? 'GOL DE CABEZA'
                      : ev.goalType === 'falta'
                        ? 'GOL DE FALTA'
                        : ev.goalType === 'autogol'
                          ? 'AUTOGOL'
                          : 'GOL';

                const badgeText =
                  ev.type === 'Goal'
                    ? goalTypeLabel
                    : ev.type === 'Card'
                      ? isSecondYellow
                        ? 'SEGUNDA AMARILLA (EXPULSIÓN)'
                        : isRed
                          ? 'TARJETA ROJA'
                          : 'TARJETA AMARILLA'
                      : ev.type === 'Subst'
                        ? 'CAMBIO'
                        : isVarDisallowed
                          ? 'GOL ANULADO POR EL VAR'
                          : 'REVISIÓN VAR';

                const badgeColor =
                  ev.type === 'Goal'
                    ? 'text-[#00a3ff]'
                    : isSecondYellow || isRed
                      ? 'text-red-400'
                      : ev.type === 'Card' || isVarDisallowed
                        ? 'text-[#f5c451]'
                        : 'text-slate-400';

                return (
                  <div
                    key={ev.id}
                    className="flex items-center justify-between gap-4 px-4 py-3 text-sm"
                  >
                    <div
                      className={`flex-1 min-w-0 flex items-center gap-2.5 ${
                        isHome ? 'justify-start text-left' : 'justify-end text-right order-3 flex-row-reverse'
                      }`}
                    >
                      {ev.playerPhoto && (
                        <img
                          src={ev.playerPhoto}
                          alt={ev.player}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="w-7 h-7 rounded-full object-cover border border-[#1d3054] shrink-0 bg-[#05080f]"
                        />
                      )}
                      <div className="min-w-0">
                        <div>
                          <span className="font-medium text-white">{ev.player}</span>
                          {ev.assist && (
                            <span className="text-xs text-slate-400 ml-2">
                              {ev.type === 'Subst' ? `Sale ${ev.assist}` : `Asist. ${ev.assist}`}
                            </span>
                          )}
                        </div>
                        <div className={`text-[11px] font-semibold flex items-center gap-1.5 ${isHome ? 'justify-start' : 'justify-end'} ${badgeColor}`}>
                          {isSecondYellow && (
                            <span className="inline-flex items-center gap-0.5 shrink-0">
                              <span className="w-2 h-2.5 rounded-[1px] bg-yellow-400" />
                              <span className="w-2 h-2.5 rounded-[1px] bg-red-500" />
                            </span>
                          )}
                          <span>{badgeText}</span>
                        </div>
                      </div>
                    </div>

                    <div className="order-2 w-14 text-center font-mono text-xs font-bold text-[#f5c451] tabular-nums shrink-0">
                      {ev.minute}
                      {ev.extraMinute ? `+${ev.extraMinute}` : ''}&apos;
                    </div>

                    <div className={`flex-1 ${isHome ? 'order-3' : 'order-1'}`} />
                  </div>
                );
              })}
            </div>
          )}
          </section>
        </div>
      )}

      {tab === 'stats' && (
        <section className="rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] p-4 sm:p-6 space-y-5">
          {!match.stats || match.stats.length === 0 ? (
            <div className="text-sm text-slate-400">
              {match.statusShort === 'NS'
                ? 'Las estadísticas del partido estarán disponibles una vez comience el encuentro.'
                : 'Datos no disponibles para este encuentro en la fuente oficial.'}
            </div>
          ) : (
            match.stats.map((st) => {
              const total = st.homeNumeric + st.awayNumeric || 1;
              const homePct = Math.round((st.homeNumeric / total) * 100);
              const awayPct = 100 - homePct;
              return (
                <div key={st.label} className="space-y-2">
                  <div className="flex items-center justify-between text-xs sm:text-sm">
                    <span className="font-mono font-semibold text-white tabular-nums">
                      {st.homeValue}
                    </span>
                    <span className="text-slate-300 font-medium">{st.label}</span>
                    <span className="font-mono font-semibold text-white tabular-nums">
                      {st.awayValue}
                    </span>
                  </div>
                  <div className="flex h-2 rounded-full overflow-hidden bg-white/[0.06] gap-0.5">
                    <div
                      className="bg-[#0066ff] transition-all"
                      style={{ width: `${homePct}%` }}
                    />
                    <div
                      className="bg-[#f5c451] transition-all"
                      style={{ width: `${awayPct}%` }}
                    />
                  </div>
                </div>
              );
            })
          )}
        </section>
      )}

      {tab === 'lineups' && (
        <section>
          {!match.lineups ? (
            <div className="p-6 rounded-xl bg-[#0a1222] border border-[#0066ff]/35 flex flex-wrap items-center justify-between gap-3 text-sm text-slate-300">
              <span>
                Alineación oficial confirmada disponible ~60 min antes del inicio. Puedes consultar la alineación probable en HYMKOORA Alineaciones.
              </span>
              <Link
                to={`/alineaciones/${match.id}`}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] text-xs font-bold text-white transition-colors"
              >
                <span>Ver en HYMKOORA Alineaciones</span>
              </Link>
            </div>
          ) : (
            <TacticalLineupPitch
              homeTeam={match.homeTeam}
              awayTeam={match.awayTeam}
              homeLineup={match.lineups.home}
              awayLineup={match.lineups.away}
              confirmedAt={match.lineups.home.confirmedAt ?? match.lineups.away.confirmedAt ?? null}
            />
          )}
        </section>
      )}

      {tab === 'h2h' && <HeadToHeadSection match={match} />}
    </div>
  );
}
