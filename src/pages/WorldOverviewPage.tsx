import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, ChevronLeft, ChevronRight, Globe2, Search } from 'lucide-react';
import { DataSourceNotice } from '../components/DataSourceNotice';
import { isMatchLive } from '../components/MatchRow';
import { WorldOverviewBoard } from '../components/WorldOverviewBoard';
import { fetchFixtures, fetchRobotStatus } from '../lib/api';
import type { DataSourceMode, Match } from '../types/football';

function addDays(baseIso: string, delta: number): string {
  const d = new Date(`${baseIso}T12:00:00`);
  d.setDate(d.getDate() + delta);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getTodayIso(): string {
  return new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function formatDateButtonLabel(iso: string, todayIso: string): string {
  const d = new Date(`${iso}T12:00:00`);
  const ddmm = d.toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit' });
  if (iso === todayIso) return `Hoy ${ddmm}`;
  if (iso === addDays(todayIso, -1)) return `Ayer ${ddmm}`;
  if (iso === addDays(todayIso, 1)) return `Mañana ${ddmm}`;
  const wk = d.toLocaleDateString('es-ES', { weekday: 'short' }).replace('.', '');
  return `${wk} ${ddmm}`;
}

type OverviewStatusFilter = 'all' | 'live' | 'finished' | 'upcoming';

export function WorldOverviewPage() {
  const todayIso = useMemo(() => getTodayIso(), []);
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [statusFilter, setStatusFilter] = useState<OverviewStatusFilter>('all');
  const [query, setQuery] = useState('');
  const [matches, setMatches] = useState<Match[]>([]);
  const [source, setSource] = useState<DataSourceMode>('unavailable');
  const [notice, setNotice] = useState<string | undefined>();
  const [updatedAt, setUpdatedAt] = useState<string | undefined>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      setError(null);
      try {
        if (selectedDate === todayIso) {
          const snap = await fetchRobotStatus();
          setMatches(snap.matches);
          setSource(snap.source);
          setNotice(snap.notice);
          setUpdatedAt(snap.lastSyncAt ?? new Date().toISOString());
        } else {
          const res = await fetchFixtures({ date: selectedDate });
          setMatches(res.data);
          setSource(res.source);
          setNotice(res.notice);
          setUpdatedAt(res.updatedAt);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'No se pudo cargar la vista general.');
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [selectedDate, todayIso],
  );

  useEffect(() => {
    void loadData(false);
  }, [loadData]);

  useEffect(() => {
    if (selectedDate !== todayIso) return;
    const id = setInterval(() => {
      void loadData(true);
    }, 15_000);
    return () => clearInterval(id);
  }, [selectedDate, todayIso, loadData]);

  const counts = useMemo(() => {
    let live = 0;
    let finished = 0;
    let upcoming = 0;
    for (const m of matches) {
      if (isMatchLive(m)) live += 1;
      else if (['FT', 'AET', 'PEN'].includes(m.statusShort)) finished += 1;
      else if (m.statusShort === 'NS') upcoming += 1;
    }
    return { total: matches.length, live, finished, upcoming };
  }, [matches]);

  const filteredMatches = useMemo(() => {
    const q = query.trim().toLowerCase();
    return matches.filter((m) => {
      if (q) {
        const hay = `${m.homeTeam.name} ${m.awayTeam.name} ${m.leagueName} ${m.leagueCountry}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (statusFilter === 'live') return isMatchLive(m);
      if (statusFilter === 'finished') return ['FT', 'AET', 'PEN'].includes(m.statusShort);
      if (statusFilter === 'upcoming') return m.statusShort === 'NS';
      return true;
    });
  }, [matches, query, statusFilter]);

  return (
    <div className="space-y-4">
      <div className="rounded-xl bg-gradient-to-br from-[#05080f] via-[#0a1222] to-[#002b73] border border-[#1d2c4a] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-[#00a3ff]">
              <Globe2 className="w-4 h-4" />
              <span>Todo el mundo · Partidos y puntos en vivo</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-display font-bold text-white mt-0.5">
              Vista general mundial
            </h1>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setSelectedDate((d) => addDays(d, -1))}
              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg bg-[#05080f]/90 border border-[#1d2c4a] text-slate-200 hover:text-white hover:border-[#00a3ff]/60 transition-colors"
              aria-label="Día anterior"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <Link
              to="/calendario"
              className="min-h-[38px] px-3 rounded-lg bg-[#05080f]/90 border border-[#1d2c4a] hover:border-[#00a3ff]/60 text-xs font-mono font-semibold text-white inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <Calendar className="w-3.5 h-3.5 text-[#f5c451]" />
              <span className="capitalize">{formatDateButtonLabel(selectedDate, todayIso)}</span>
            </Link>
            <button
              type="button"
              onClick={() => setSelectedDate((d) => addDays(d, 1))}
              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg bg-[#05080f]/90 border border-[#1d2c4a] text-slate-200 hover:text-white hover:border-[#00a3ff]/60 transition-colors"
              aria-label="Día siguiente"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[210px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar equipo, país o liga en todo el mundo..."
              className="w-full min-h-[38px] pl-9 pr-3 rounded-[9px] bg-[#05080f] border border-[#1d2c4a] text-xs sm:text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#00a3ff]"
            />
          </div>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#05080f]/90 border border-[#1d2c4a] overflow-x-auto max-w-full">
            {(
              [
                ['all', `Todo el mundo (${counts.total})`],
                ['live', `En directo (${counts.live})`],
                ['finished', `Finalizados (${counts.finished})`],
                ['upcoming', `Próximos (${counts.upcoming})`],
              ] as [OverviewStatusFilter, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={`min-h-[32px] px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  statusFilter === key
                    ? 'bg-[#0066ff] text-white font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <DataSourceNotice
        source={source}
        notice={notice}
        updatedAt={updatedAt}
        onRefresh={() => void loadData(false)}
        refreshing={loading}
      />

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 space-y-2.5">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-28 rounded-lg bg-[#141e30] border border-[#29374c] animate-pulse" />
            ))}
          </div>
          <div className="lg:col-span-5 h-80 rounded-[13px] bg-[#141e30] border border-[#29374c] animate-pulse" />
        </div>
      ) : error ? (
        <div className="p-5 rounded-lg bg-[#141e30] border border-red-500/30 text-sm text-red-300 flex items-center justify-between gap-4">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadData(false)}
            className="px-3 py-1.5 rounded-md bg-red-500/20 text-red-200 hover:bg-red-500/30 shrink-0"
          >
            Reintentar
          </button>
        </div>
      ) : (
        <WorldOverviewBoard
          matches={filteredMatches}
          emptyTitle="No hay partidos para esta selección"
          emptyDescription="Pulsa «Todo el mundo», limpia la búsqueda o selecciona otra fecha."
        />
      )}
    </div>
  );
}
