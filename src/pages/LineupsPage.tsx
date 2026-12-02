import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  CheckCircle2,
  ChevronRight,
  Clock,
  ExternalLink,
  RefreshCw,
  Search,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { fetchLineupsDirectory, fetchMatchLineupDetail } from '../lib/api';
import { useLocale } from '../context/LocaleContext';
import type { LineupMatchItem, LineupsDirectoryPayload, LineupStatus } from '../types/football';
import { TeamBadge } from '../components/BrandLogo';
import { TacticalLineupPitch } from '../components/TacticalLineupPitch';

type StatusFilter = 'ALL' | LineupStatus;

const LIVE_SHORTS = new Set(['LIVE', '1H', 'HT', '2H', 'ET', 'P']);

function formatLocalClock(
  iso: string,
  timeZone?: string,
  intlLocale = 'es-ES',
  timeFormat: '24h' | '12h' = '24h',
): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '--:--';
  const hour12 = timeFormat === '12h';
  return new Intl.DateTimeFormat(intlLocale, {
    ...(timeZone ? { timeZone } : {}),
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12,
    hourCycle: hour12 ? 'h12' : 'h23',
  }).format(dt);
}

function StatusLabel({ status }: { status: LineupStatus }) {
  if (status === 'CONFIRMED') {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#00a3ff] tracking-wide">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        <span>ALINEACIÓN CONFIRMADA</span>
      </span>
    );
  }
  if (status === 'PROBABLE') {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-amber-300 tracking-wide">
        <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
        <span>ALINEACIÓN PROBABLE</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-400 tracking-wide">
      <Clock className="w-3.5 h-3.5 shrink-0" />
      <span>PENDIENTE DE CONFIRMACIÓN</span>
    </span>
  );
}

export function LineupsPage() {
  const { id: routeMatchIdRaw } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const { formatMatchTime, resolvedTimeZone, intlLocale, timeFormat } = useLocale();
  const routeMatchId = routeMatchIdRaw ? Number(routeMatchIdRaw) : undefined;

  const [data, setData] = useState<LineupsDirectoryPayload | null>(null);
  const [selectedDetail, setSelectedDetail] = useState<LineupMatchItem | null>(null);
  const [selectedLeague, setSelectedLeague] = useState<number | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [loading, setLoading] = useState(true);
  const [loadingMatch, setLoadingMatch] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);

  const selectedIdRef = useRef<number | undefined>(
    routeMatchId && Number.isInteger(routeMatchId) && routeMatchId > 0 ? routeMatchId : undefined,
  );

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchInput.trim()), 260);
    return () => clearTimeout(t);
  }, [searchInput]);

  const loadDirectory = useCallback(
    async (opts?: { refresh?: boolean; silent?: boolean }) => {
      if (opts?.refresh) {
        setRefreshing(true);
      } else if (!opts?.silent) {
        setLoading(true);
      }
      setError(null);

      try {
        const res = await fetchLineupsDirectory({
          leagueId: selectedLeague,
          status: statusFilter,
          search: debouncedSearch,
          selectedId: selectedIdRef.current,
          refresh: opts?.refresh,
        });
        setData(res.data);
        setSelectedDetail(res.data.selectedMatchDetail);
        if (res.data.selectedMatchDetail) {
          selectedIdRef.current = res.data.selectedMatchDetail.matchId;
        }
        setUpdatedAt(res.updatedAt);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'No se pudieron cargar las alineaciones en este momento.',
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [selectedLeague, statusFilter, debouncedSearch],
  );

  useEffect(() => {
    void loadDirectory();
  }, [loadDirectory]);

  // Automatic periodic refresh every 45 seconds
  useEffect(() => {
    if (!autoRefresh) return;
    const timer = setInterval(() => {
      void loadDirectory({ refresh: true, silent: true });
    }, 45_000);
    return () => clearInterval(timer);
  }, [autoRefresh, loadDirectory]);

  const handleSelectMatch = async (item: LineupMatchItem) => {
    selectedIdRef.current = item.matchId;
    if (routeMatchId !== item.matchId) {
      navigate(`/alineaciones/${item.matchId}`, { replace: true });
    }
    if (item.lineups) {
      setSelectedDetail(item);
      return;
    }
    setSelectedDetail(item);
    setLoadingMatch(true);
    try {
      const res = await fetchMatchLineupDetail(item.matchId);
      setSelectedDetail(res.data);
      setData((prev) =>
        prev
          ? {
              ...prev,
              matches: prev.matches.map((m) =>
                m.matchId === res.data.matchId ? res.data : m,
              ),
            }
          : prev,
      );
    } catch {
      // keep existing summary item
    } finally {
      setLoadingMatch(false);
    }
  };

  const resetFilters = () => {
    setSelectedLeague('all');
    setStatusFilter('ALL');
    setSearchInput('');
    setDebouncedSearch('');
  };

  const matches = data?.matches ?? [];
  const competitions = data?.competitions ?? [];
  const counts = data?.counts ?? { total: 0, confirmed: 0, probable: 0, pending: 0 };

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <section className="rounded-xl bg-gradient-to-r from-[#05080f] via-[#0a162c] to-[#0044b8]/45 border border-[#0066ff]/45 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-wider text-[#00a3ff]">
            LOS ONCE TITULARES. TODOS LOS EQUIPOS. TODO EL FÚTBOL.
          </p>
          <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-white mt-0.5 text-balance">
            HYMKOORA <span className="text-[#00a3ff]">ALINEACIONES</span>
          </h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-300">
            <span>Campo táctico 2D con fotografías oficiales</span>
            <span aria-hidden="true" className="text-slate-600">
              ·
            </span>
            <span>Titulares, suplentes, dorsales y entrenadores</span>
            {updatedAt && (
              <>
                <span aria-hidden="true" className="text-slate-600">
                  ·
                </span>
                <span className="font-mono text-[#00a3ff] tabular-nums">
                  Actualizado {formatLocalClock(updatedAt, resolvedTimeZone, intlLocale, timeFormat)}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setAutoRefresh((v) => !v)}
            className={`min-h-[40px] px-3.5 py-2 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
              autoRefresh
                ? 'bg-[#0066ff]/20 border-[#00a3ff] text-white'
                : 'bg-[#0a1222] border-white/15 text-slate-300 hover:text-white'
            }`}
          >
            <Clock className="w-3.5 h-3.5 text-[#00a3ff]" />
            <span>Auto-actualización: {autoRefresh ? 'Activa (45s)' : 'Pausada'}</span>
          </button>

          <button
            type="button"
            onClick={() => void loadDirectory({ refresh: true })}
            disabled={refreshing || loading}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>{refreshing ? 'Actualizando...' : 'Actualizar ahora'}</span>
          </button>
        </div>
      </section>

      {/* Filters Toolbar */}
      <section className="rounded-xl bg-[#0a1222] border border-[#0066ff]/30 p-3.5 sm:p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          {/* Search Input */}
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-[#00a3ff] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Buscar equipo, partido o competición..."
              aria-label="Buscar alineaciones por equipo, partido o competición"
              className="w-full min-h-[42px] pl-9 pr-3 rounded-lg bg-[#05080f] border border-[#0066ff]/35 text-xs sm:text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#00a3ff]"
            />
          </div>

          {/* Competition Selector */}
          <div className="md:col-span-4">
            <select
              value={selectedLeague}
              onChange={(e) => {
                const v = e.target.value;
                setSelectedLeague(v === 'all' ? 'all' : Number(v));
              }}
              aria-label="Filtrar por competición"
              className="w-full min-h-[42px] px-3 rounded-lg bg-[#05080f] border border-[#0066ff]/35 text-xs sm:text-sm text-white focus:outline-none focus:border-[#00a3ff]"
            >
              <option value="all">Todas las competiciones ({counts.total})</option>
              {competitions.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} · {c.country} ({c.count})
                </option>
              ))}
            </select>
          </div>

          {/* Total Matches Summary */}
          <div className="md:col-span-3 flex items-center md:justify-end gap-2 text-xs text-slate-300 font-mono tabular-nums">
            <Users className="w-4 h-4 text-[#00a3ff] shrink-0" />
            <span>{matches.length} partidos mostrados</span>
          </div>
        </div>

        {/* Status Segmented Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {[
            { id: 'ALL' as const, label: `Todas (${counts.total})` },
            { id: 'CONFIRMED' as const, label: `Confirmadas (${counts.confirmed})` },
            { id: 'PROBABLE' as const, label: `Probables (${counts.probable})` },
            { id: 'PENDING' as const, label: `Pendientes (${counts.pending})` },
          ].map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-[#0066ff] text-white'
                    : 'bg-[#05080f] text-slate-300 hover:text-white border border-white/10'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Error State */}
      {error && (
        <div className="rounded-xl bg-red-500/10 border border-red-500/40 p-4 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm text-red-200">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadDirectory({ refresh: true })}
            className="min-h-[38px] px-4 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 border border-red-400/50 text-white font-semibold"
          >
            Reintentar
          </button>
        </div>
      )}

      {/* Loading Skeleton */}
      {loading && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 xl:col-span-4 space-y-2.5">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-24 rounded-xl bg-[#0a1222] border border-[#0066ff]/20 animate-pulse"
              />
            ))}
          </div>
          <div className="lg:col-span-7 xl:col-span-8 h-[680px] rounded-xl bg-[#0a1222] border border-[#0066ff]/20 animate-pulse" />
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && matches.length === 0 && (
        <div className="rounded-xl bg-[#0a1222] border border-[#0066ff]/30 p-8 text-center space-y-3">
          <p className="text-sm font-semibold text-white">
            No se encontraron partidos con los filtros actuales.
          </p>
          <p className="text-xs text-slate-400">
            Prueba cambiando la competición, el estado de alineación o el término de búsqueda.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] text-white text-xs font-bold transition-colors"
          >
            Restablecer filtros
          </button>
        </div>
      )}

      {/* Master-Detail Content */}
      {!loading && matches.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Match Selector List */}
          <div className="lg:col-span-5 xl:col-span-4 rounded-xl bg-[#0a1222] border border-[#0066ff]/35 overflow-hidden">
            <div className="px-4 py-3 bg-[#05080f] border-b border-[#0066ff]/25 flex items-center justify-between text-xs font-bold text-white">
              <span>Partidos disponibles</span>
              <span className="font-mono text-[#00a3ff] tabular-nums">{matches.length}</span>
            </div>

            <div className="divide-y divide-[#0066ff]/15 max-h-[820px] overflow-y-auto">
              {matches.map((m) => {
                const isSelected = selectedDetail?.matchId === m.matchId;
                const isLive = LIVE_SHORTS.has(m.statusShort);
                const hasScore = m.homeScore !== null && m.awayScore !== null;

                return (
                  <button
                    key={m.matchId}
                    type="button"
                    onClick={() => void handleSelectMatch(m)}
                    className={`w-full text-left p-3.5 transition-colors flex flex-col gap-2 ${
                      isSelected
                        ? 'bg-[#0066ff]/15'
                        : 'hover:bg-[#101c33]/70'
                    }`}
                  >
                    {/* Unboxed Metadata Line */}
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                      <span className="truncate font-medium text-slate-300">
                        {m.leagueName}
                      </span>
                      <span className="font-mono tabular-nums shrink-0">
                        {isLive ? (
                          <span className="text-[#00a3ff] font-bold">
                            EN DIRECTO {m.elapsed ? `${m.elapsed}'` : ''}
                          </span>
                        ) : (
                          `${m.date} · ${formatMatchTime(m.kickoffIso, m.kickoffTime)}`
                        )}
                      </span>
                    </div>

                    {/* Teams & Score */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-2 text-xs font-bold text-white">
                          <TeamBadge
                            name={m.homeTeam.name}
                            shortCode={m.homeTeam.shortCode}
                            logo={m.homeTeam.logo}
                            size="sm"
                          />
                          <span className="truncate">{m.homeTeam.name}</span>
                        </div>
                        <div className="flex items-center gap-2 text-xs font-bold text-white">
                          <TeamBadge
                            name={m.awayTeam.name}
                            shortCode={m.awayTeam.shortCode}
                            logo={m.awayTeam.logo}
                            size="sm"
                          />
                          <span className="truncate">{m.awayTeam.name}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <div className="text-right font-mono text-xs font-bold tabular-nums text-white space-y-1">
                          <div>{hasScore ? m.homeScore : '-'}</div>
                          <div>{hasScore ? m.awayScore : '-'}</div>
                        </div>
                        <ChevronRight
                          className={`w-4 h-4 ${isSelected ? 'text-[#00a3ff]' : 'text-slate-500'}`}
                        />
                      </div>
                    </div>

                    {/* Lineup Status + Formations */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                      <StatusLabel status={m.lineupStatus} />
                      {m.homeFormation && m.awayFormation && (
                        <span className="font-mono text-[11px] text-slate-300 tabular-nums">
                          {m.homeFormation} / {m.awayFormation}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Selected Match Pitch & Rosters */}
          <div className="lg:col-span-7 xl:col-span-8 space-y-4">
            {selectedDetail && (
              <>
                {/* Match Summary Header Card */}
                <div className="rounded-xl bg-[#0a1222] border border-[#0066ff]/35 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-300">
                      <span className="font-semibold text-[#00a3ff]">
                        {selectedDetail.leagueName}
                      </span>
                      <span aria-hidden="true" className="text-slate-600">
                        ·
                      </span>
                      <span className="font-mono tabular-nums">
                        {selectedDetail.date} · {formatMatchTime(selectedDetail.kickoffIso, selectedDetail.kickoffTime)}
                      </span>
                      {selectedDetail.venue && (
                        <>
                          <span aria-hidden="true" className="text-slate-600">
                            ·
                          </span>
                          <span className="truncate">{selectedDetail.venue}</span>
                        </>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-base sm:text-lg font-display font-extrabold text-white">
                      <div className="flex items-center gap-2">
                        <TeamBadge
                          name={selectedDetail.homeTeam.name}
                          shortCode={selectedDetail.homeTeam.shortCode}
                          logo={selectedDetail.homeTeam.logo}
                          size="sm"
                        />
                        <span>{selectedDetail.homeTeam.name}</span>
                      </div>
                      <span className="font-mono text-[#00a3ff] tabular-nums">
                        {selectedDetail.homeScore !== null && selectedDetail.awayScore !== null
                          ? `${selectedDetail.homeScore} - ${selectedDetail.awayScore}`
                          : 'vs'}
                      </span>
                      <div className="flex items-center gap-2">
                        <TeamBadge
                          name={selectedDetail.awayTeam.name}
                          shortCode={selectedDetail.awayTeam.shortCode}
                          logo={selectedDetail.awayTeam.logo}
                          size="sm"
                        />
                        <span>{selectedDetail.awayTeam.name}</span>
                      </div>
                    </div>
                  </div>

                  <Link
                    to={`/partido/${selectedDetail.matchId}`}
                    className="min-h-[40px] px-4 py-2 rounded-lg bg-[#05080f] hover:bg-[#101c33] border border-[#0066ff]/40 text-xs font-semibold text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                  >
                    <span>Ficha del partido</span>
                    <ExternalLink className="w-3.5 h-3.5 text-[#00a3ff]" />
                  </Link>
                </div>

                {/* Loading Individual Match Lineup */}
                {loadingMatch ? (
                  <div className="h-[680px] rounded-xl bg-[#0a1222] border border-[#0066ff]/30 flex items-center justify-center text-sm text-slate-300">
                    Cargando alineación táctica y fotografías oficiales...
                  </div>
                ) : selectedDetail.lineups &&
                  selectedDetail.lineups.home.startXI.length > 0 &&
                  selectedDetail.lineups.away.startXI.length > 0 ? (
                  <TacticalLineupPitch
                    homeTeam={selectedDetail.homeTeam}
                    awayTeam={selectedDetail.awayTeam}
                    homeLineup={selectedDetail.lineups.home}
                    awayLineup={selectedDetail.lineups.away}
                    lineupStatus={selectedDetail.lineupStatus}
                    confirmedAt={selectedDetail.confirmedAt}
                    confirmedTimeSpain={selectedDetail.confirmedTimeSpain}
                    lineupNote={selectedDetail.lineupNote}
                  />
                ) : (
                  <div className="rounded-xl bg-[#0a1222] border border-[#0066ff]/35 p-6 sm:p-8 text-center space-y-4">
                    <div className="flex items-center justify-center">
                      <StatusLabel status={selectedDetail.lineupStatus} />
                    </div>
                    <h2 className="text-lg font-display font-bold text-white">
                      {selectedDetail.homeTeam.name} vs {selectedDetail.awayTeam.name}
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-300 max-w-xl mx-auto leading-relaxed">
                      {selectedDetail.lineupNote}
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                      <Link
                        to={`/equipo/${selectedDetail.homeTeam.id}`}
                        className="min-h-[40px] px-4 py-2 rounded-lg bg-[#05080f] hover:bg-[#101c33] border border-[#0066ff]/35 text-xs font-semibold text-white inline-flex items-center gap-2 transition-colors"
                      >
                        <TeamBadge
                          name={selectedDetail.homeTeam.name}
                          shortCode={selectedDetail.homeTeam.shortCode}
                          logo={selectedDetail.homeTeam.logo}
                          size="sm"
                        />
                        <span>Plantilla {selectedDetail.homeTeam.shortCode}</span>
                      </Link>
                      <Link
                        to={`/equipo/${selectedDetail.awayTeam.id}`}
                        className="min-h-[40px] px-4 py-2 rounded-lg bg-[#05080f] hover:bg-[#101c33] border border-[#0066ff]/35 text-xs font-semibold text-white inline-flex items-center gap-2 transition-colors"
                      >
                        <TeamBadge
                          name={selectedDetail.awayTeam.name}
                          shortCode={selectedDetail.awayTeam.shortCode}
                          logo={selectedDetail.awayTeam.logo}
                          size="sm"
                        />
                        <span>Plantilla {selectedDetail.awayTeam.shortCode}</span>
                      </Link>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
