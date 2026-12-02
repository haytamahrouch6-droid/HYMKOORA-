import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, CheckCircle2, ChevronLeft, ChevronRight, Radio, Search } from 'lucide-react';
import { DataSourceNotice } from '../components/DataSourceNotice';
import { MatchGridList, MatchGroupList } from '../components/MatchRow';
import { useLocale } from '../context/LocaleContext';
import { fetchFixtures, fetchRobotStatus } from '../lib/api';
import { HYMKOORA_AI_PHOTOS } from '../lib/editorialImages';
import type { DataSourceMode, Match } from '../types/football';

const FINISHED_SET = new Set(['FT', 'AET', 'PEN']);

function getTodayIsoLocal(timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function addDays(baseIso: string, delta: number): string {
  const d = new Date(`${baseIso}T12:00:00`);
  d.setDate(d.getDate() + delta);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatDateLabel(
  iso: string,
  todayIso: string,
  intlLocale: string,
  todayText: string,
  yesterdayText: string,
): string {
  const d = new Date(`${iso}T12:00:00`);
  const ddmm = d.toLocaleDateString(intlLocale, { day: '2-digit', month: '2-digit' });
  if (iso === todayIso) return `${todayText} ${ddmm}`;
  if (iso === addDays(todayIso, -1)) return `${yesterdayText} ${ddmm}`;
  const wk = d.toLocaleDateString(intlLocale, { weekday: 'short' }).replace('.', '');
  return `${wk} ${ddmm}`;
}

export function ResultsPage() {
  const { resolvedTimeZone, intlLocale, t } = useLocale();
  const todayIso = useMemo(() => getTodayIsoLocal(resolvedTimeZone), [resolvedTimeZone]);
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [matches, setMatches] = useState<Match[]>([]);
  const [selectedLeagueId, setSelectedLeagueId] = useState<number | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'list' | 'cards'>('list');
  const [source, setSource] = useState<DataSourceMode>('unavailable');
  const [notice, setNotice] = useState<string | undefined>();
  const [updatedAt, setUpdatedAt] = useState<string | undefined>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadResults = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      let raw: Match[] = [];
      if (selectedDate === todayIso) {
        const snap = await fetchRobotStatus();
        raw = snap.matches ?? [];
        setSource(snap.source);
        setNotice(snap.notice);
        setUpdatedAt(snap.lastSyncAt ?? new Date().toISOString());
      } else {
        const res = await fetchFixtures({ date: selectedDate });
        raw = res.data ?? [];
        setSource(res.source);
        setNotice(res.notice);
        setUpdatedAt(res.updatedAt);
      }
      setMatches(raw.filter((m) => FINISHED_SET.has(m.statusShort)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron cargar los resultados.');
    } finally {
      setLoading(false);
    }
  }, [selectedDate, todayIso]);

  useEffect(() => {
    void loadResults();
  }, [loadResults]);

  const leagues = useMemo(() => {
    const map = new Map<number, { id: number; name: string; count: number }>();
    for (const m of matches) {
      const prev = map.get(m.leagueId);
      if (prev) prev.count += 1;
      else map.set(m.leagueId, { id: m.leagueId, name: m.leagueName, count: 1 });
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [matches]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return matches.filter((m) => {
      if (selectedLeagueId !== 'all' && m.leagueId !== selectedLeagueId) return false;
      if (q) {
        const hay = `${m.homeTeam.name} ${m.awayTeam.name} ${m.leagueName} ${m.leagueCountry}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [matches, selectedLeagueId, searchQuery]);

  const totalGoals = useMemo(
    () => filtered.reduce((sum, m) => sum + (m.homeScore ?? 0) + (m.awayScore ?? 0), 0),
    [filtered],
  );

  return (
    <div className="space-y-5">
      <section className="hym-electric-surface relative overflow-hidden rounded-2xl border border-[#00a3ff]/40 bg-[#05080f] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <img
          src={HYMKOORA_AI_PHOTOS.results}
          alt="Resultados y competiciones en HYMKOORA"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-40 pointer-events-none select-none"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#05080f]/95 via-[#05080f]/80 to-[#002b73]/75 pointer-events-none"
        />

        <div className="relative z-10">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#00a3ff]">
            <CheckCircle2 className="w-4 h-4" />
            <span>Marcadores definitivos · Tu hora local ({resolvedTimeZone})</span>
          </div>
          <h1 className="text-2xl font-display font-extrabold text-white mt-1">
            Resultados ({filtered.length})
          </h1>
          <p className="text-xs text-slate-200 mt-0.5">
            {totalGoals} goles registrados en {leagues.length} competiciones finalizadas
          </p>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setSelectedDate((d) => addDays(d, -1));
                setSelectedLeagueId('all');
              }}
              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg bg-[#05080f]/85 border border-[#00a3ff]/40 text-slate-200 hover:border-[#00a3ff]"
              aria-label="Día anterior"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedDate(todayIso);
                setSelectedLeagueId('all');
              }}
              className="min-h-[38px] px-3 rounded-lg bg-[#05080f]/85 border border-[#00a3ff]/40 text-xs font-mono font-semibold text-white inline-flex items-center gap-2 capitalize"
            >
              <Calendar className="w-3.5 h-3.5 text-[#00a3ff]" />
              <span>{formatDateLabel(selectedDate, todayIso, intlLocale, t('todayLabel'), t('yesterdayLabel'))}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedDate((d) => addDays(d, 1));
                setSelectedLeagueId('all');
              }}
              disabled={selectedDate >= todayIso}
              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg bg-[#05080f]/85 border border-[#00a3ff]/40 text-slate-200 hover:border-[#00a3ff] disabled:opacity-40"
              aria-label="Día siguiente"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <Link
            to="/directo"
            className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] text-xs font-bold text-white inline-flex items-center gap-1.5 transition-colors"
          >
            <Radio className="w-3.5 h-3.5" />
            <span>Ver en directo</span>
          </Link>
        </div>
      </section>

      {/* Filters */}
      <div className="rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="relative flex-1 min-w-[210px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar equipo, país o competición finalizada..."
              className="w-full min-h-[38px] pl-9 pr-3 rounded-[9px] bg-[#05080f] border border-[#1d2c4a] text-xs sm:text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#00a3ff]"
            />
          </div>
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#05080f] border border-[#1d2c4a]">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`px-3 py-1 rounded text-xs font-semibold transition-colors ${
                viewMode === 'list' ? 'bg-[#0066ff] text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              Lista
            </button>
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`px-3 py-1 rounded text-xs font-semibold transition-colors ${
                viewMode === 'cards' ? 'bg-[#0066ff] text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              Tarjetas
            </button>
          </div>
        </div>

        {leagues.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => setSelectedLeagueId('all')}
              className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
                selectedLeagueId === 'all'
                  ? 'bg-[#0066ff] border-[#00a3ff] text-white font-semibold'
                  : 'bg-[#05080f] border-[#1d2c4a] text-slate-300 hover:text-white'
              }`}
            >
              Todas ({matches.length})
            </button>
            {leagues.map((lg) => (
              <button
                key={lg.id}
                type="button"
                onClick={() => setSelectedLeagueId(lg.id)}
                className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
                  selectedLeagueId === lg.id
                    ? 'bg-[#0066ff] border-[#00a3ff] text-white font-semibold'
                    : 'bg-[#05080f] border-[#1d2c4a] text-slate-300 hover:text-white'
                }`}
              >
                {lg.name} ({lg.count})
              </button>
            ))}
          </div>
        )}
      </div>

      <DataSourceNotice
        source={source}
        notice={notice}
        updatedAt={updatedAt}
        onRefresh={() => void loadResults()}
        refreshing={loading}
      />

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-32 rounded-[13px] bg-[#141e30] border border-[#29374c] animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <div className="p-6 rounded-[13px] bg-[#141e30] border border-red-500/30 text-sm text-red-300 flex items-center justify-between gap-4">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadResults()}
            className="px-3 py-1.5 rounded-md bg-red-500/20 text-red-200 hover:bg-red-500/30 shrink-0"
          >
            Reintentar
          </button>
        </div>
      ) : viewMode === 'cards' ? (
        <MatchGridList
          matches={filtered}
          emptyTitle="Sin resultados finalizados en esta fecha"
          emptyDescription="Cambia de día con el selector superior o revisa los partidos en directo."
        />
      ) : (
        <MatchGroupList
          matches={filtered}
          emptyTitle="Sin resultados finalizados en esta fecha"
          emptyDescription="Cambia de día con el selector superior o revisa los partidos en directo."
        />
      )}
    </div>
  );
}
