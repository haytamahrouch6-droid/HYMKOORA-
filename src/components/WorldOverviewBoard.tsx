import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Globe2, ListOrdered } from 'lucide-react';
import { fetchLeagueDetail, fetchLeagues } from '../lib/api';
import type { League, LeagueDetailPayload, Match } from '../types/football';
import { LeagueBadge } from './BrandLogo';
import { isMatchLive, MatchGroupList } from './MatchRow';
import { StandingsTable } from './StandingsTable';

const FEATURED_WORLD_POINTS_LEAGUES: { id: number; shortName: string }[] = [
  { id: 140, shortName: 'LaLiga' },
  { id: 39, shortName: 'Premier' },
  { id: 2, shortName: 'Champions' },
  { id: 135, shortName: 'Serie A' },
  { id: 78, shortName: 'Bundesliga' },
  { id: 61, shortName: 'Ligue 1' },
  { id: 1, shortName: 'Mundial FIFA' },
  { id: 3, shortName: 'Europa League' },
  { id: 13, shortName: 'Libertadores' },
  { id: 128, shortName: 'Argentina' },
  { id: 71, shortName: 'Brasileirão' },
  { id: 262, shortName: 'Liga MX' },
  { id: 253, shortName: 'MLS' },
  { id: 307, shortName: 'Saudi Pro' },
  { id: 88, shortName: 'Eredivisie' },
  { id: 94, shortName: 'Portugal' },
  { id: 203, shortName: 'Turquía' },
  { id: 235, shortName: 'Rusia' },
  { id: 197, shortName: 'Grecia' },
  { id: 207, shortName: 'Suiza' },
  { id: 239, shortName: 'Colombia' },
  { id: 265, shortName: 'Chile' },
  { id: 98, shortName: 'Japón' },
];

export function WorldOverviewBoard({
  matches,
  emptyTitle = 'No hay partidos para esta selección',
  emptyDescription = 'Prueba con otra fecha o ajusta los filtros.',
}: {
  matches: Match[];
  emptyTitle?: string;
  emptyDescription?: string;
}) {
  const [catalogLeagues, setCatalogLeagues] = useState<League[]>([]);
  const [selectedPointsLeagueId, setSelectedPointsLeagueId] = useState<number>(140);
  const [leagueDetail, setLeagueDetail] = useState<LeagueDetailPayload | null>(null);
  const [pointsLoading, setPointsLoading] = useState<boolean>(true);
  const [showAllStandings, setShowAllStandings] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;
    fetchLeagues()
      .then((res) => {
        if (!cancelled) setCatalogLeagues(res.data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Build deduplicated selector of active leagues in today's matches + featured world leagues
  const selectorLeagues = useMemo(() => {
    const byId = new Map<number, { id: number; label: string; hasMatchesToday: boolean }>();

    for (const m of matches) {
      if (!byId.has(m.leagueId)) {
        byId.set(m.leagueId, {
          id: m.leagueId,
          label: m.leagueName,
          hasMatchesToday: true,
        });
      }
    }

    for (const f of FEATURED_WORLD_POINTS_LEAGUES) {
      if (!byId.has(f.id)) {
        byId.set(f.id, {
          id: f.id,
          label: f.shortName,
          hasMatchesToday: false,
        });
      }
    }

    for (const c of catalogLeagues) {
      if (c.standingsAvailable && !byId.has(c.id)) {
        byId.set(c.id, {
          id: c.id,
          label: c.shortName,
          hasMatchesToday: false,
        });
      }
    }

    return Array.from(byId.values());
  }, [matches, catalogLeagues]);

  // Auto-select first league playing today that usually has standings if current selection has no matches
  useEffect(() => {
    if (matches.length === 0) return;
    const hasSelectedToday = matches.some((m) => m.leagueId === selectedPointsLeagueId);
    if (hasSelectedToday) return;
    const priorityIds = [140, 39, 135, 78, 61, 2, 3, 1, 88, 94, 203, 235, 128, 71, 262, 253];
    const firstPreferred = matches.find((m) => priorityIds.includes(m.leagueId));
    if (firstPreferred) {
      setSelectedPointsLeagueId(firstPreferred.leagueId);
    } else {
      setSelectedPointsLeagueId(matches[0].leagueId);
    }
  }, [matches, selectedPointsLeagueId]);

  useEffect(() => {
    let cancelled = false;
    setPointsLoading(true);
    setShowAllStandings(false);
    fetchLeagueDetail(selectedPointsLeagueId)
      .then((res) => {
        if (!cancelled) setLeagueDetail(res.data);
      })
      .catch(() => {
        if (!cancelled) setLeagueDetail(null);
      })
      .finally(() => {
        if (!cancelled) setPointsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedPointsLeagueId]);

  const summary = useMemo(() => {
    const live = matches.filter(isMatchLive).length;
    const finished = matches.filter((m) => ['FT', 'AET', 'PEN'].includes(m.statusShort)).length;
    const leagueCount = new Set(matches.map((m) => m.leagueId)).size;
    return {
      total: matches.length,
      live,
      finished,
      leagueCount,
    };
  }, [matches]);

  const standings = leagueDetail?.standings ?? [];
  const standingGroups = leagueDetail?.standingGroups;
  const isMultiGroup = Boolean(standingGroups && standingGroups.length > 1);
  const visibleStandings = showAllStandings ? standings : standings.slice(0, 12);
  const visibleGroups = isMultiGroup
    ? showAllStandings
      ? standingGroups
      : standingGroups?.slice(0, 3)
    : undefined;

  return (
    <div className="space-y-4">
      {/* Compact Global Overview Summary Strip */}
      <div className="rounded-xl border border-[#1d2c4a] bg-[#0a1222] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs">
          <div className="flex items-center gap-2 text-white font-semibold">
            <Globe2 className="w-4 h-4 text-[#f5c451]" />
            <span>Vista general · Todo el mundo</span>
          </div>
          <div className="text-slate-300 font-mono tabular-nums">
            <span className="text-white font-bold">{summary.total}</span> partidos
          </div>
          <div className="text-slate-300 font-mono tabular-nums">
            <span className="text-[#00a3ff] font-bold">{summary.live}</span> en directo
          </div>
          <div className="text-slate-300 font-mono tabular-nums">
            <span className="text-white font-bold">{summary.finished}</span> finalizados
          </div>
          <div className="text-slate-300 font-mono tabular-nums">
            <span className="text-[#f5c451] font-bold">{summary.leagueCount}</span> ligas hoy
          </div>
        </div>

        <Link
          to="/clasificaciones"
          className="text-xs font-medium text-[#00a3ff] hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
        >
          <span>Todas las tablas del mundo</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Dual-Zone Split: World Matches (left) + League Points Table (right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Zone 1: All World Matches */}
        <div className="lg:col-span-7 space-y-2.5 min-w-0">
          <div className="flex items-center justify-between gap-2 px-1">
            <h2 className="text-sm font-display font-bold text-white">
              Partidos de todo el mundo
            </h2>
            <span className="text-[11px] text-slate-400">
              Pulsa «Puntos» en cualquier liga para ver su tabla
            </span>
          </div>

          <MatchGroupList
            matches={matches}
            emptyTitle={emptyTitle}
            emptyDescription={emptyDescription}
            onSelectLeagueForPoints={setSelectedPointsLeagueId}
            activePointsLeagueId={selectedPointsLeagueId}
          />
        </div>

        {/* Zone 2: World Points / Standings Panel */}
        <aside className="lg:col-span-5 lg:sticky lg:top-16 space-y-3 min-w-0">
          <div className="rounded-[13px] border border-[#1d2c4a] bg-[#0a1222] overflow-hidden">
            <div className="px-4 py-3 bg-[#05080f] border-b border-[#1d2c4a] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <ListOrdered className="w-4 h-4 text-[#f5c451] shrink-0" />
                <h2 className="text-sm font-display font-bold text-white truncate">
                  Los puntos · Clasificación
                </h2>
              </div>
              <Link
                to={`/liga/${selectedPointsLeagueId}?tab=standings`}
                className="text-xs font-medium text-[#00a3ff] hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <span>Completa</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {/* League Selector Bar */}
            <div className="p-2.5 border-b border-[#1d2c4a] bg-[#05080f] flex items-center gap-1.5 overflow-x-auto">
              {selectorLeagues.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedPointsLeagueId(item.id)}
                  className={`min-h-[32px] px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    selectedPointsLeagueId === item.id
                      ? 'bg-[#0066ff] text-white font-semibold'
                      : 'bg-[#0a1222] text-slate-300 hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {/* Active League Subheader */}
            {leagueDetail?.league && (
              <div className="px-4 py-2.5 border-b border-[#1d2c4a]/80 flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <LeagueBadge
                    name={leagueDetail.league.name}
                    countryCode={leagueDetail.league.countryCode}
                    logo={leagueDetail.league.logo}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <div className="font-semibold text-white truncate">
                      {leagueDetail.league.name}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {leagueDetail.league.country} · Temporada {leagueDetail.league.season}
                    </div>
                  </div>
                </div>
                <Link
                  to={`/liga/${leagueDetail.league.id}?tab=scorers`}
                  className="text-[11px] font-medium text-[#f5c451] hover:underline whitespace-nowrap shrink-0"
                >
                  Goleadores
                </Link>
              </div>
            )}

            <div className="p-2.5">
              {pointsLoading ? (
                <div className="space-y-2 p-2">
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <div key={n} className="h-7 rounded bg-[#101c33] animate-pulse" />
                  ))}
                </div>
              ) : (
                <div className="space-y-2.5">
                  <StandingsTable
                    standings={visibleStandings}
                    standingGroups={visibleGroups}
                  />

                  {((isMultiGroup && (standingGroups?.length ?? 0) > 3) ||
                    (!isMultiGroup && standings.length > 12)) && (
                    <button
                      type="button"
                      onClick={() => setShowAllStandings((v) => !v)}
                      className="w-full min-h-[36px] px-3 py-1.5 rounded-lg bg-[#05080f] border border-[#1d2c4a] hover:border-[#00a3ff]/60 text-xs font-semibold text-[#00a3ff] transition-colors"
                    >
                      {showAllStandings
                        ? 'Contraer tabla'
                        : isMultiGroup
                          ? `Ver todos los grupos (${standingGroups?.length})`
                          : `Ver todos los equipos y puntos (${standings.length})`}
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
