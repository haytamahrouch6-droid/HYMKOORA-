import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronDown, ChevronRight, ChevronUp, ExternalLink, ListOrdered, MapPin, Star, Tv } from 'lucide-react';
import { useFavorites } from '../context/FavoritesContext';
import { useLocale } from '../context/LocaleContext';
import { useOfflineMode } from '../hooks/useOnlineStatus';
import { fetchLeagueDetail } from '../lib/api';
import { getMatchBroadcast } from '../lib/broadcast';
import { getCountryFlag } from '../lib/flags';
import {
  formatMatchMinuteLabel,
  getLiveMatchClock,
  useLiveClockNow,
} from '../lib/liveClock';
import type { LeagueDetailPayload, Match } from '../types/football';
import { LeagueBadge, TeamBadge } from './BrandLogo';
import { ShareMatchButton } from './ShareMatchButton';

export function isMatchLive(match: Match): boolean {
  return ['LIVE', '1H', 'HT', '2H', 'ET', 'P'].includes(match.statusShort);
}

export function MatchRow({ match, nowMs }: { match: Match; nowMs?: number }) {
  const navigate = useNavigate();
  const { isFollowedMatch, toggleFavoriteMatch } = useFavorites();
  const { formatMatchTime, t } = useLocale();
  const { isOffline } = useOfflineMode();
  const isSnapshotOffline = isOffline || Boolean(match.offlineSnapshot);
  const rawLive = isMatchLive(match);
  const live = !isSnapshotOffline && rawLive;
  const finished = ['FT', 'AET', 'PEN'].includes(match.statusShort);
  const eitherFav = isFollowedMatch(match);
  const fallbackNowMs = useLiveClockNow(nowMs === undefined && live);
  const clock = getLiveMatchClock(match, nowMs ?? fallbackNowMs);
  const localKickoff = formatMatchTime(match.kickoffIso, match.kickoffTime);
  const statusText =
    isSnapshotOffline && rawLive
      ? match.elapsed
        ? `Guard. ${match.elapsed}'`
        : 'Guardado'
      : match.statusShort === 'HT'
        ? t('halftime')
        : match.statusShort === 'FT'
          ? t('finished')
          : match.statusShort === 'AET'
            ? t('extraTimeEnd')
            : match.statusShort === 'PEN'
              ? t('penaltiesEnd')
              : match.statusShort === 'PST'
                ? t('postponedShort')
                : match.statusShort === 'CANC'
                  ? t('cancelledShort')
                  : !live && !finished && match.statusShort === 'NS'
                    ? localKickoff
                    : clock.shortText;

  const hasRedHome = match.events?.some(
    (e) =>
      e.teamId === match.homeTeam.id &&
      e.type === 'Card' &&
      /red|roja/i.test(e.detail),
  );
  const hasRedAway = match.events?.some(
    (e) =>
      e.teamId === match.awayTeam.id &&
      e.type === 'Card' &&
      /red|roja/i.test(e.detail),
  );
  const goalEvents = (match.events ?? []).filter((e) => e.type === 'Goal');

  return (
    <div
      onClick={() => navigate(`/partido/${match.id}`)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          navigate(`/partido/${match.id}`);
        }
      }}
      className="group flex items-center justify-between gap-2 px-2 sm:px-3 py-2 min-h-[54px] bg-[#0a1222] hover:bg-[#101c33] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#00a3ff]"
    >
      {/* Left: Star + Time/Minute + Stacked Teams */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            toggleFavoriteMatch(match.id);
          }}
          className="min-h-[40px] min-w-[32px] sm:min-w-[36px] flex items-center justify-center text-slate-500 hover:text-[#f5c451] transition-colors shrink-0"
          aria-label={eitherFav ? 'Quitar partido de favoritos' : 'Marcar partido como favorito para alertas'}
          title={eitherFav ? 'En favoritos (alertas de gol y final activas)' : 'Marcar partido como favorito'}
        >
          <Star
            className={`w-4 h-4 ${
              eitherFav ? 'text-[#f5c451] fill-[#f5c451]' : 'group-hover:text-slate-300'
            }`}
          />
        </button>

        {/* Minute / Kickoff Status */}
        <div className="w-14 sm:w-16 shrink-0 text-center">
          <span
            className={`font-mono text-xs font-semibold tabular-nums ${
              live
                ? 'text-[#00a3ff]'
                : isSnapshotOffline && rawLive
                  ? 'text-[#00a3ff]'
                  : finished
                    ? 'text-slate-400'
                    : 'text-slate-300'
            }`}
            title={
              isSnapshotOffline && rawLive
                ? 'Último marcador guardado sin conexión (no actual)'
                : undefined
            }
          >
            {statusText}
          </span>
        </div>

        {/* Stacked Teams */}
        <div className="flex flex-col gap-1 min-w-0 flex-1">
          <div className="flex items-center gap-2 min-w-0">
            <TeamBadge
              teamId={match.homeTeam.id}
              name={match.homeTeam.name}
              shortCode={match.homeTeam.shortCode}
              logo={match.homeTeam.logo}
              primaryColor={match.homeTeam.primaryColor}
              size="sm"
            />
            <span
              className={`text-[13px] sm:text-sm truncate ${
                match.homeTeam.winner
                  ? 'font-semibold text-white'
                  : live
                    ? 'font-medium text-slate-100'
                    : 'font-normal text-slate-200'
              }`}
            >
              {match.homeTeam.name}
            </span>
            {hasRedHome && (
              <span
                className="w-2 h-3 bg-red-500 rounded-[1px] shrink-0"
                title="Tarjeta roja"
              />
            )}
          </div>

          <div className="flex items-center gap-2 min-w-0">
            <TeamBadge
              teamId={match.awayTeam.id}
              name={match.awayTeam.name}
              shortCode={match.awayTeam.shortCode}
              logo={match.awayTeam.logo}
              primaryColor={match.awayTeam.primaryColor}
              size="sm"
            />
            <span
              className={`text-[13px] sm:text-sm truncate ${
                match.awayTeam.winner
                  ? 'font-semibold text-white'
                  : live
                    ? 'font-medium text-slate-100'
                    : 'font-normal text-slate-200'
              }`}
            >
              {match.awayTeam.name}
            </span>
            {hasRedAway && (
              <span
                className="w-2 h-3 bg-red-500 rounded-[1px] shrink-0"
                title="Tarjeta roja"
              />
            )}
          </div>

          {goalEvents.length > 0 && (
            <div className="text-[11px] text-[#f5c451]/90 truncate font-mono tabular-nums pt-0.5">
              {goalEvents
                .slice(0, 4)
                .map((g) => {
                  const tag =
                    g.detail === 'Gol de penalti'
                      ? ' (p)'
                      : g.detail === 'Autogol'
                        ? ' (pp)'
                        : '';
                  const minStr = formatMatchMinuteLabel(g.minute, g.extraMinute) || `${g.minute}'`;
                  return `${minStr} ${g.player}${tag}`;
                })
                .join(' · ')}
              {goalEvents.length > 4 ? ` · +${goalEvents.length - 4}` : ''}
            </div>
          )}
        </div>
      </div>

      {/* Right: Flashscore 2-row Score + Halftime Score + Live/Chevron */}
      <div className="flex items-center gap-2.5 sm:gap-3 shrink-0 pr-1">
        {match.homeScore !== null && match.awayScore !== null ? (
          <div className="flex items-center gap-2">
            <div
              className={`flex flex-col items-end gap-1 font-mono text-sm font-bold tabular-nums w-6 text-right ${
                live ? 'text-[#00a3ff]' : 'text-white'
              }`}
            >
              <span>{match.homeScore}</span>
              <span>{match.awayScore}</span>
            </div>

            {match.halftimeScore &&
              match.halftimeScore.home !== null &&
              match.halftimeScore.away !== null && (
                <div className="hidden sm:flex flex-col items-end gap-1 font-mono text-[11px] text-slate-500 tabular-nums w-6 text-right">
                  <span>({match.halftimeScore.home})</span>
                  <span>({match.halftimeScore.away})</span>
                </div>
              )}
          </div>
        ) : (
          <div className="flex flex-col items-end gap-1 font-mono text-xs text-slate-500 w-6 text-right">
            <span>-</span>
            <span>-</span>
          </div>
        )}

        <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-[#00a3ff] transition-colors shrink-0" />
      </div>
    </div>
  );
}

export function MatchCard({ match, nowMs }: { match: Match; nowMs?: number }) {
  const navigate = useNavigate();
  const { isFollowedMatch, toggleFavoriteMatch } = useFavorites();
  const { formatMatchTime, broadcastCountryCode, t } = useLocale();
  const { isOffline } = useOfflineMode();
  const isSnapshotOffline = isOffline || Boolean(match.offlineSnapshot);
  const rawLive = isMatchLive(match);
  const live = !isSnapshotOffline && rawLive;
  const finished = ['FT', 'AET', 'PEN'].includes(match.statusShort);
  const eitherFav = isFollowedMatch(match);
  const fallbackNowMs = useLiveClockNow(nowMs === undefined && live);
  const clock = getLiveMatchClock(match, nowMs ?? fallbackNowMs);
  const localKickoff = formatMatchTime(match.kickoffIso, match.kickoffTime);
  const statusText =
    isSnapshotOffline && rawLive
      ? 'Guardado sin conexión (no actual)'
      : match.statusShort === 'HT'
        ? t('halftime')
        : match.statusShort === 'FT'
          ? t('finished')
          : match.statusShort === 'AET'
            ? t('extraTimeEnd')
            : match.statusShort === 'PEN'
              ? t('penaltiesEnd')
              : !live && !finished && match.statusShort === 'NS'
                ? localKickoff
                : live
                  ? `${t('liveNow')} · ${clock.shortText}`
                  : clock.detailText;

  const broadcast = getMatchBroadcast(match, broadcastCountryCode);
  const goalEvents = (match.events ?? []).filter((e) => e.type === 'Goal');

  return (
    <article
      onClick={() => navigate(`/partido/${match.id}`)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          navigate(`/partido/${match.id}`);
        }
      }}
      className="bg-[#0a1222] border border-[#1d2c4a] hover:border-[#00a3ff]/60 rounded-[13px] p-[17px] flex flex-col justify-between transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#00a3ff]"
    >
      <div>
        {/* League Header */}
        <div className="flex items-center justify-between gap-2 mb-3.5">
          <Link
            to={`/liga/${match.leagueId}`}
            onClick={(e) => e.stopPropagation()}
            className="flex items-center gap-2 min-w-0 text-xs font-bold text-[#f5c451] hover:underline"
          >
            <LeagueBadge name={match.leagueName} country={match.leagueCountry} logo={match.leagueLogo} size="sm" />
            <span aria-hidden="true" className="shrink-0 leading-none">{getCountryFlag(match.leagueCountry)}</span>
            <span className="truncate">{match.leagueName}</span>
          </Link>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleFavoriteMatch(match.id);
            }}
            className="min-h-[34px] min-w-[34px] -mr-1.5 flex items-center justify-center text-slate-500 hover:text-[#f5c451] transition-colors shrink-0"
            aria-label={eitherFav ? 'Quitar partido de favoritos' : 'Marcar partido como favorito'}
            title={eitherFav ? 'En favoritos (alertas activas)' : 'Marcar partido como favorito'}
          >
            <Star
              className={`w-4 h-4 ${eitherFav ? 'text-[#f5c451] fill-[#f5c451]' : ''}`}
            />
          </button>
        </div>

        {/* Home Team */}
        <div className="grid grid-cols-[35px_1fr_28px] items-center gap-2.5 my-3">
          <div className="flex items-center justify-center">
            <TeamBadge
              name={match.homeTeam.name}
              shortCode={match.homeTeam.shortCode}
              logo={match.homeTeam.logo}
              primaryColor={match.homeTeam.primaryColor}
              size="md"
            />
          </div>
          <Link
            to={`/equipo/${match.homeTeam.id}`}
            onClick={(e) => e.stopPropagation()}
            className={`text-sm truncate hover:text-[#00a3ff] transition-colors ${
              match.homeTeam.winner ? 'font-bold text-white' : 'font-medium text-slate-100'
            }`}
          >
            {match.homeTeam.name}
          </Link>
          <span
            className={`font-mono text-base font-bold tabular-nums text-right ${
              live ? 'text-[#00a3ff]' : 'text-white'
            }`}
          >
            {match.homeScore !== null ? match.homeScore : '-'}
          </span>
        </div>

        {/* Away Team */}
        <div className="grid grid-cols-[35px_1fr_28px] items-center gap-2.5 my-3">
          <div className="flex items-center justify-center">
            <TeamBadge
              name={match.awayTeam.name}
              shortCode={match.awayTeam.shortCode}
              logo={match.awayTeam.logo}
              primaryColor={match.awayTeam.primaryColor}
              size="md"
            />
          </div>
          <Link
            to={`/equipo/${match.awayTeam.id}`}
            onClick={(e) => e.stopPropagation()}
            className={`text-sm truncate hover:text-[#00a3ff] transition-colors ${
              match.awayTeam.winner ? 'font-bold text-white' : 'font-medium text-slate-100'
            }`}
          >
            {match.awayTeam.name}
          </Link>
          <span
            className={`font-mono text-base font-bold tabular-nums text-right ${
              live ? 'text-[#00a3ff]' : 'text-white'
            }`}
          >
            {match.awayScore !== null ? match.awayScore : '-'}
          </span>
        </div>
      </div>

      {/* Goal scorers summary when available */}
      {goalEvents.length > 0 && (
        <div className="mt-2 pt-2 border-t border-[#1d2c4a] text-[11px] text-[#f5c451]/90 font-mono tabular-nums truncate">
          {goalEvents
            .slice(0, 3)
            .map((g) => {
              const minStr = formatMatchMinuteLabel(g.minute, g.extraMinute) || `${g.minute}'`;
              return `${minStr} ${g.player}${g.detail === 'Gol de penalti' ? ' (p)' : g.detail === 'Autogol' ? ' (pp)' : ''}`;
            })
            .join(' · ')}
          {goalEvents.length > 3 ? ` · +${goalEvents.length - 3}` : ''}
        </div>
      )}

      {/* Match Footer + Watch Link */}
      <div className="mt-3">
        <div className="flex items-center justify-between gap-2 border-t border-[#1d2c4a] pt-3 text-[13px]">
          <span
            className={`font-mono text-xs font-semibold tabular-nums ${
              live ? 'text-[#00a3ff]' : 'text-slate-300'
            }`}
          >
            {statusText}
          </span>
          {match.venue && (
            <span className="text-xs text-slate-400 truncate inline-flex items-center gap-1 max-w-[58%]">
              <MapPin className="w-3 h-3 shrink-0 text-slate-500" />
              <span className="truncate">{match.venue}</span>
            </span>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-[#344056] pt-2.5 mt-2.5 text-[13px]">
          <a
            href={broadcast.url}
            target="_blank"
            rel="noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1.5 text-xs text-slate-300 hover:text-[#00a3ff] truncate min-w-0"
          >
            <Tv className="w-3.5 h-3.5 text-[#00a3ff] shrink-0" />
            <span className="truncate">{broadcast.channel}</span>
            <ExternalLink className="w-3 h-3 shrink-0 text-[#00a3ff]" />
          </a>
          <ShareMatchButton match={match} compact />
        </div>
      </div>
    </article>
  );
}

export function MatchGridList({
  matches,
  emptyTitle = 'No hay partidos disponibles',
  emptyDescription = 'Prueba con otra fecha o filtro de competición.',
}: {
  matches: Match[];
  emptyTitle?: string;
  emptyDescription?: string;
}) {
  const { isOffline } = useOfflineMode();
  const hasLive = useMemo(
    () => !isOffline && matches.some((m) => !m.offlineSnapshot && isMatchLive(m)),
    [isOffline, matches],
  );
  const nowMs = useLiveClockNow(hasLive);

  if (matches.length === 0) {
    return (
      <div className="py-10 px-6 text-center rounded-[13px] bg-[#141e30] border border-[#29374c]">
        <p className="text-sm font-medium text-slate-200">{emptyTitle}</p>
        <p className="text-xs text-slate-400 mt-1">{emptyDescription}</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(270px,1fr))] gap-[15px]">
      {matches.map((match) => (
        <MatchCard key={match.id} match={match} nowMs={nowMs} />
      ))}
    </div>
  );
}

const leaguePointsCache = new Map<number, LeagueDetailPayload | null>();

export function MatchGroupList({
  matches,
  emptyTitle = 'No hay partidos disponibles',
  emptyDescription = 'Prueba con otra fecha o filtro de competición.',
  onSelectLeagueForPoints,
  activePointsLeagueId,
}: {
  matches: Match[];
  emptyTitle?: string;
  emptyDescription?: string;
  onSelectLeagueForPoints?: (leagueId: number) => void;
  activePointsLeagueId?: number;
}) {
  const { isFavoriteLeague, toggleFavoriteLeague } = useFavorites();
  const { t } = useLocale();
  const [collapsedIds, setCollapsedIds] = useState<Record<number, boolean>>({});
  const [expandedPointsIds, setExpandedPointsIds] = useState<Record<number, boolean>>({});
  const [loadingPointsIds, setLoadingPointsIds] = useState<Record<number, boolean>>({});
  const [pointsDataMap, setPointsDataMap] = useState<Record<number, LeagueDetailPayload | null>>({});
  const { isOffline } = useOfflineMode();
  const hasLive = useMemo(
    () => !isOffline && matches.some((m) => !m.offlineSnapshot && isMatchLive(m)),
    [isOffline, matches],
  );
  const nowMs = useLiveClockNow(hasLive);

  if (matches.length === 0) {
    return (
      <div className="py-10 px-6 text-center rounded-[13px] bg-[#141e30] border border-[#29374c]">
        <p className="text-sm font-medium text-slate-200">{emptyTitle}</p>
        <p className="text-xs text-slate-400 mt-1">{emptyDescription}</p>
      </div>
    );
  }

  const groups = new Map<
    number,
    { leagueName: string; leagueCountry: string; leagueLogo?: string; items: Match[] }
  >();

  for (const m of matches) {
    const existing = groups.get(m.leagueId);
    if (existing) {
      existing.items.push(m);
    } else {
      groups.set(m.leagueId, {
        leagueName: m.leagueName,
        leagueCountry: m.leagueCountry,
        leagueLogo: m.leagueLogo,
        items: [m],
      });
    }
  }

  const toggleCollapse = (leagueId: number) => {
    setCollapsedIds((prev) => ({ ...prev, [leagueId]: !prev[leagueId] }));
  };

  const handleTogglePoints = async (leagueId: number) => {
    if (onSelectLeagueForPoints) {
      onSelectLeagueForPoints(leagueId);
    }
    const nextOpen = !expandedPointsIds[leagueId];
    setExpandedPointsIds((prev) => ({ ...prev, [leagueId]: nextOpen }));
    if (!nextOpen) return;

    if (leaguePointsCache.has(leagueId)) {
      setPointsDataMap((prev) => ({
        ...prev,
        [leagueId]: leaguePointsCache.get(leagueId) ?? null,
      }));
      return;
    }

    setLoadingPointsIds((prev) => ({ ...prev, [leagueId]: true }));
    try {
      const res = await fetchLeagueDetail(leagueId);
      leaguePointsCache.set(leagueId, res.data ?? null);
      setPointsDataMap((prev) => ({ ...prev, [leagueId]: res.data ?? null }));
    } catch {
      leaguePointsCache.set(leagueId, null);
      setPointsDataMap((prev) => ({ ...prev, [leagueId]: null }));
    } finally {
      setLoadingPointsIds((prev) => ({ ...prev, [leagueId]: false }));
    }
  };

  return (
    <div className="space-y-2.5">
      {Array.from(groups.entries()).map(([leagueId, group]) => {
        const favLeague = isFavoriteLeague(leagueId);
        const collapsed = Boolean(collapsedIds[leagueId]);
        const pointsOpen = Boolean(expandedPointsIds[leagueId]);
        const pointsLoading = Boolean(loadingPointsIds[leagueId]);
        const pointsPayload = pointsDataMap[leagueId] ?? leaguePointsCache.get(leagueId) ?? null;
        const isPointsSelected = activePointsLeagueId === leagueId;

        return (
          <section
            key={leagueId}
            className="rounded-lg border border-[#1d2c4a] bg-[#0a1222] overflow-hidden"
          >
            {/* Compact Flashscore-style League Header */}
            <div className="flex items-center justify-between gap-2 px-2 sm:px-3 py-1.5 min-h-[40px] bg-[#05080f] border-b border-[#1d2c4a]">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => toggleFavoriteLeague(leagueId)}
                  className="min-h-[36px] min-w-[32px] flex items-center justify-center text-slate-400 hover:text-[#f5c451] shrink-0"
                  aria-label={favLeague ? 'Quitar liga de favoritos' : 'Fijar liga en favoritos'}
                >
                  <Star
                    className={`w-3.5 h-3.5 ${favLeague ? 'text-[#f5c451] fill-[#f5c451]' : ''}`}
                  />
                </button>

                <Link
                  to={`/liga/${leagueId}`}
                  className="flex items-center gap-2 min-w-0 hover:text-[#00a3ff] transition-colors"
                >
                  <LeagueBadge leagueId={leagueId} name={group.leagueName} country={group.leagueCountry} logo={group.leagueLogo} size="sm" />
                  <span aria-hidden="true" className="shrink-0 leading-none">{getCountryFlag(group.leagueCountry)}</span>
                  <span className="text-xs font-semibold text-slate-400 truncate hidden sm:inline">
                    {group.leagueCountry}:
                  </span>
                  <span className="text-xs sm:text-[13px] font-bold text-[#f5c451] truncate">
                    {group.leagueName}
                  </span>
                </Link>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleTogglePoints(leagueId)}
                  className={`min-h-[30px] px-2.5 py-1 rounded text-[11px] font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap ${
                    pointsOpen || isPointsSelected
                      ? 'bg-[#0066ff] text-white'
                      : 'bg-[#101c33] text-slate-200 hover:text-[#00a3ff]'
                  }`}
                >
                  <ListOrdered className="w-3 h-3 shrink-0" />
                  <span>{pointsOpen ? t('hidePointsButton') : t('pointsButton')}</span>
                </button>
                <Link
                  to={`/liga/${leagueId}?tab=standings`}
                  className="hidden sm:inline-flex text-[11px] font-medium text-slate-300 hover:text-[#00a3ff] px-2 py-1 rounded transition-colors whitespace-nowrap"
                >
                  {t('standingsShort')}
                </Link>
                <button
                  type="button"
                  onClick={() => toggleCollapse(leagueId)}
                  className="min-h-[32px] min-w-[32px] flex items-center justify-center text-slate-400 hover:text-white"
                  aria-label={collapsed ? 'Expandir competición' : 'Contraer competición'}
                >
                  {collapsed ? (
                    <ChevronDown className="w-4 h-4" />
                  ) : (
                    <ChevronUp className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {!collapsed && (
              <div className="divide-y divide-[#1d2c4a]/80">
                {group.items.map((match) => (
                  <MatchRow key={match.id} match={match} nowMs={nowMs} />
                ))}
              </div>
            )}

            {pointsOpen && (
              <div className="border-t border-[#1d2c4a] bg-[#05080f]">
                <div className="px-3 py-2 flex items-center justify-between gap-2 border-b border-[#1d2c4a]/80 text-xs">
                  <span className="font-semibold text-white truncate">
                    {t('pointsButton')} · {group.leagueName}
                  </span>
                  <Link
                    to={`/liga/${leagueId}?tab=standings`}
                    className="text-[11px] font-medium text-[#00a3ff] hover:underline whitespace-nowrap shrink-0"
                  >
                    {t('fullTable')}
                  </Link>
                </div>

                {pointsLoading ? (
                  <div className="p-3 space-y-1.5">
                    {[1, 2, 3, 4].map((n) => (
                      <div key={n} className="h-6 rounded bg-[#101c33] animate-pulse" />
                    ))}
                  </div>
                ) : !pointsPayload || pointsPayload.standings.length === 0 ? (
                  <div className="px-3 py-3 text-xs text-slate-400">
                    Torneo eliminatorio o sin tabla de puntos disponible para esta fase.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[#1d2c4a]/80 text-[10px] font-medium text-slate-400">
                          <th className="py-1.5 pl-3 pr-1 w-8 text-center">#</th>
                          <th className="py-1.5 px-1">Equipo</th>
                          <th className="py-1.5 px-1.5 text-right font-mono">PJ</th>
                          <th className="py-1.5 px-1.5 text-right font-mono hidden sm:table-cell">G</th>
                          <th className="py-1.5 px-1.5 text-right font-mono hidden sm:table-cell">E</th>
                          <th className="py-1.5 px-1.5 text-right font-mono hidden sm:table-cell">P</th>
                          <th className="py-1.5 px-1.5 text-right font-mono">DG</th>
                          <th className="py-1.5 pl-1.5 pr-3 text-right font-mono text-white">PTS</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#1d2c4a]/60 text-xs">
                        {pointsPayload.standings.slice(0, 10).map((row) => (
                          <tr key={`${leagueId}-pts-${row.teamId}-${row.rank}`} className="hover:bg-[#101c33]">
                            <td className="py-1.5 pl-3 pr-1 text-center font-mono text-[11px] font-bold text-[#f5c451] tabular-nums">
                              {row.rank}
                            </td>
                            <td className="py-1.5 px-1">
                              <Link
                                to={`/equipo/${row.teamId}`}
                                className="flex items-center gap-1.5 min-w-0 hover:text-[#00a3ff]"
                              >
                                <TeamBadge
                                  name={row.teamName}
                                  shortCode={row.teamShortCode}
                                  logo={row.teamLogo}
                                  primaryColor={row.primaryColor}
                                  size="sm"
                                />
                                <span className="truncate text-slate-200">{row.teamName}</span>
                              </Link>
                            </td>
                            <td className="py-1.5 px-1.5 text-right font-mono text-[11px] text-slate-400 tabular-nums">
                              {row.played}
                            </td>
                            <td className="py-1.5 px-1.5 text-right font-mono text-[11px] text-slate-400 tabular-nums hidden sm:table-cell">
                              {row.win}
                            </td>
                            <td className="py-1.5 px-1.5 text-right font-mono text-[11px] text-slate-400 tabular-nums hidden sm:table-cell">
                              {row.draw}
                            </td>
                            <td className="py-1.5 px-1.5 text-right font-mono text-[11px] text-slate-400 tabular-nums hidden sm:table-cell">
                              {row.loss}
                            </td>
                            <td className="py-1.5 px-1.5 text-right font-mono text-[11px] text-slate-300 tabular-nums">
                              {row.goalDiff > 0 ? `+${row.goalDiff}` : row.goalDiff}
                            </td>
                            <td className="py-1.5 pl-1.5 pr-3 text-right font-mono text-xs font-bold text-white tabular-nums">
                              {row.points}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
