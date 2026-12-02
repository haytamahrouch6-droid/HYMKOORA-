import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, CheckCircle2, Clock, Radio, Search } from 'lucide-react';
import { DataSourceNotice } from '../components/DataSourceNotice';
import { isMatchLive, MatchGridList, MatchGroupList } from '../components/MatchRow';
import { useLocale } from '../context/LocaleContext';
import { fetchRobotStatus } from '../lib/api';
import { HYMKOORA_AI_PHOTOS } from '../lib/editorialImages';
import { getCountryFlag } from '../lib/flags';
import type { DataSourceMode, Match } from '../types/football';

type TabFilter = 'all' | 'live' | 'upcoming' | 'finished';

export function TodayMatchesPage() {
  const { resolvedTimeZone, intlLocale } = useLocale();
  const [matches, setMatches] = useState<Match[]>([]);
  const [tab, setTab] = useState<TabFilter>('all');
  const [countryFilter, setCountryFilter] = useState<string>('all');
  const [leagueFilter, setLeagueFilter] = useState<number | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'list' | 'cards'>('list');
  const [source, setSource] = useState<DataSourceMode>('unavailable');
  const [notice, setNotice] = useState<string | undefined>();
  const [updatedAt, setUpdatedAt] = useState<string | undefined>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadToday = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const snap = await fetchRobotStatus();
      setMatches(snap.matches ?? []);
      setSource(snap.source);
      setNotice(snap.notice);
      setUpdatedAt(snap.lastSyncAt ?? new Date().toISOString());
    } catch (err) {
      if (!silent) {
        setError(err instanceof Error ? err.message : 'No se pudieron cargar los partidos de hoy.');
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadToday(false);
    const id = setInterval(() => {
      void loadToday(true);
    }, 15_000);
    return () => clearInterval(id);
  }, [loadToday]);

  const counts = useMemo(() => {
    let live = 0;
    let upcoming = 0;
    let finished = 0;
    for (const m of matches) {
      if (isMatchLive(m)) live++;
      else if (m.statusShort === 'NS') upcoming++;
      else if (['FT', 'AET', 'PEN'].includes(m.statusShort)) finished++;
    }
    return { total: matches.length, live, upcoming, finished };
  }, [matches]);

  const countries = useMemo(() => {
    const map = new Map<string, number>();
    for (const m of matches) {
      map.set(m.leagueCountry, (map.get(m.leagueCountry) ?? 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es'));
  }, [matches]);

  const leagues = useMemo(() => {
    const map = new Map<number, string>();
    for (const m of matches) {
      if (countryFilter !== 'all' && m.leagueCountry !== countryFilter) continue;
      if (!map.has(m.leagueId)) map.set(m.leagueId, m.leagueName);
    }
    return Array.from(map.entries());
  }, [matches, countryFilter]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return matches.filter((m) => {
      if (countryFilter !== 'all' && m.leagueCountry !== countryFilter) return false;
      if (leagueFilter !== 'all' && m.leagueId !== leagueFilter) return false;
      if (tab === 'live' && !isMatchLive(m)) return false;
      if (tab === 'upcoming' && m.statusShort !== 'NS') return false;
      if (tab === 'finished' && !['FT', 'AET', 'PEN'].includes(m.statusShort)) return false;
      if (q) {
        const hay = `${m.homeTeam.name} ${m.awayTeam.name} ${m.leagueName} ${m.leagueCountry}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [matches, tab, countryFilter, leagueFilter, searchQuery]);

  const todayFormatted = useMemo(
    () =>
      new Intl.DateTimeFormat(intlLocale, {
        timeZone: resolvedTimeZone,
        weekday: 'long',
        day: 'numeric',
        month: 'long',
      }).format(new Date()),
    [intlLocale, resolvedTimeZone],
  );

  return (
    <div className="space-y-5">
      <section className="hym-electric-surface relative overflow-hidden rounded-2xl border border-[#00a3ff]/40 bg-[#05080f] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <img
          src={HYMKOORA_AI_PHOTOS.laliga}
          alt="Partidos de hoy en HYMKOORA"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-40 pointer-events-none select-none"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#05080f]/95 via-[#05080f]/80 to-[#002b73]/75 pointer-events-none"
        />

        <div className="relative z-10">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#00a3ff]">
            <Calendar className="w-4 h-4" />
            <span className="capitalize">{todayFormatted} · {resolvedTimeZone}</span>
          </div>
          <h1 className="text-2xl font-display font-extrabold text-white mt-1">
            PARTIDOS DE HOY ({counts.total})
          </h1>
          <p className="text-xs text-slate-200 mt-0.5">
            {counts.live} en directo · {counts.upcoming} por disputar · {counts.finished} finalizados
          </p>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-2">
          <Link
            to="/directo"
            className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] text-xs font-bold text-white inline-flex items-center gap-1.5 transition-colors"
          >
            <Radio className="w-3.5 h-3.5" />
            <span>Directo ({counts.live})</span>
          </Link>
          <Link
            to="/resultados"
            className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#05080f]/85 border border-[#00a3ff]/40 hover:border-[#00a3ff] text-xs font-medium text-white inline-flex items-center gap-1.5"
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-[#00a3ff]" />
            <span>Resultados ({counts.finished})</span>
          </Link>
          <Link
            to="/proximos"
            className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#05080f]/85 border border-[#00a3ff]/40 hover:border-[#00a3ff] text-xs font-medium text-white inline-flex items-center gap-1.5"
          >
            <Clock className="w-3.5 h-3.5 text-slate-300" />
            <span>Próximos</span>
          </Link>
          <Link
            to="/calendario"
            className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#05080f]/85 border border-[#f5c451]/40 hover:border-[#f5c451] text-xs font-semibold text-[#f5c451] inline-flex items-center gap-1.5"
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Mañana y Calendario</span>
          </Link>
        </div>
      </section>

      {/* Filters & Search */}
      <div className="rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto max-w-full">
            {(
              [
                ['all', `Todos (${counts.total})`],
                ['live', `En directo (${counts.live})`],
                ['upcoming', `Por jugar (${counts.upcoming})`],
                ['finished', `Finalizados (${counts.finished})`],
              ] as [TabFilter, string][]
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setTab(k)}
                className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  tab === k
                    ? 'bg-[#0066ff] text-white font-semibold'
                    : 'bg-[#05080f] border border-[#1d2c4a] text-slate-300 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto flex-wrap">
            {countries.length > 1 && (
              <select
                value={countryFilter}
                onChange={(e) => {
                  setCountryFilter(e.target.value);
                  setLeagueFilter('all');
                }}
                aria-label="Filtrar por país"
                className="min-h-[34px] px-2.5 rounded-lg bg-[#05080f] border border-[#1d2c4a] text-xs text-white focus:outline-none focus:border-[#00a3ff]"
              >
                <option value="all">Todos los países ({countries.length})</option>
                {countries.map(([country, count]) => (
                  <option key={country} value={country}>
                    {getCountryFlag(country)} {country} ({count})
                  </option>
                ))}
              </select>
            )}
            <div className="relative flex-1 sm:w-56">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar partido o liga..."
                className="w-full min-h-[34px] pl-8 pr-3 rounded-lg bg-[#05080f] border border-[#1d2c4a] text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-[#00a3ff]"
              />
            </div>
            <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[#05080f] border border-[#1d2c4a] shrink-0">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`px-2.5 py-1 rounded text-xs font-semibold ${
                  viewMode === 'list' ? 'bg-[#0066ff] text-white' : 'text-slate-300'
                }`}
              >
                Lista
              </button>
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`px-2.5 py-1 rounded text-xs font-semibold ${
                  viewMode === 'cards' ? 'bg-[#0066ff] text-white' : 'text-slate-300'
                }`}
              >
                Tarjetas
              </button>
            </div>
          </div>
        </div>

        {leagues.length > 1 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => setLeagueFilter('all')}
              className={`min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border ${
                leagueFilter === 'all'
                  ? 'bg-[#0066ff] border-[#00a3ff] text-white font-semibold'
                  : 'bg-[#05080f] border-[#1d2c4a] text-slate-300 hover:text-white'
              }`}
            >
              Todas ({leagues.length})
            </button>
            {leagues.map(([lid, lname]) => (
              <button
                key={lid}
                type="button"
                onClick={() => setLeagueFilter(lid)}
                className={`min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border ${
                  leagueFilter === lid
                    ? 'bg-[#0066ff] border-[#00a3ff] text-white font-semibold'
                    : 'bg-[#05080f] border-[#1d2c4a] text-slate-300 hover:text-white'
                }`}
              >
                {lname}
              </button>
            ))}
          </div>
        )}
      </div>

      <DataSourceNotice
        source={source}
        notice={notice}
        updatedAt={updatedAt}
        onRefresh={() => void loadToday(false)}
        refreshing={loading}
      />

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-32 rounded-[13px] bg-[#141e30] border border-[#29374c] animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <div className="p-6 rounded-[13px] bg-[#141e30] border border-red-500/30 text-sm text-red-300">
          {error}
        </div>
      ) : viewMode === 'cards' ? (
        <MatchGridList
          matches={filtered}
          emptyTitle="No hay partidos de hoy para este filtro"
          emptyDescription="Prueba otro estado o consulta el calendario semanal."
        />
      ) : (
        <MatchGroupList
          matches={filtered}
          emptyTitle="No hay partidos de hoy para este filtro"
          emptyDescription="Prueba otro estado o consulta el calendario semanal."
        />
      )}
    </div>
  );
}
