import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bot, ChevronRight, Globe2, Goal, ListOrdered, Radio, Search, WifiOff } from 'lucide-react';
import { DataSourceNotice } from '../components/DataSourceNotice';
import { LiveVideoHub } from '../components/LiveVideoHub';
import { isMatchLive, MatchGroupList } from '../components/MatchRow';
import { WorldGoalsFeed } from '../components/WorldGoalsFeed';
import { useOfflineMode } from '../hooks/useOnlineStatus';
import { fetchRobotStatus } from '../lib/api';
import { HYMKOORA_AI_PHOTOS } from '../lib/editorialImages';
import type { DataSourceMode, Match } from '../types/football';

export function LivePage() {
  const { isOffline } = useOfflineMode();
  const [matches, setMatches] = useState<Match[]>([]);
  const [selectedLeagueId, setSelectedLeagueId] = useState<number | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [source, setSource] = useState<DataSourceMode>('unavailable');
  const [notice, setNotice] = useState<string | undefined>();
  const [updatedAt, setUpdatedAt] = useState<string | undefined>();
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadLive = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const snap = await fetchRobotStatus();
      const liveNow = (snap.matches ?? []).filter((m) => isMatchLive(m));
      setMatches(liveNow);
      setSource(snap.source);
      setNotice(snap.notice);
      setUpdatedAt(snap.lastSyncAt ?? new Date().toISOString());
    } catch (err) {
      if (!silent) {
        setError(err instanceof Error ? err.message : 'Error al cargar partidos en directo.');
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadLive(false);
  }, [loadLive, isOffline]);

  useEffect(() => {
    if (!autoRefresh || isOffline) return;
    const id = setInterval(() => {
      void loadLive(true);
    }, 15_000);
    return () => clearInterval(id);
  }, [autoRefresh, isOffline, loadLive]);

  const liveLeagues = useMemo(() => {
    const map = new Map<
      number,
      { id: number; name: string; country: string; count: number; goals: number }
    >();
    for (const m of matches) {
      const goalEventsCount = (m.events ?? []).filter((e) => e.type === 'Goal').length;
      const scoreGoals = (m.homeScore ?? 0) + (m.awayScore ?? 0);
      const matchGoals = Math.max(goalEventsCount, scoreGoals);
      const existing = map.get(m.leagueId);
      if (existing) {
        existing.count += 1;
        existing.goals += matchGoals;
      } else {
        map.set(m.leagueId, {
          id: m.leagueId,
          name: m.leagueName,
          country: m.leagueCountry,
          count: 1,
          goals: matchGoals,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [matches]);

  const filteredMatches = useMemo(() => {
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

  const totalLiveGoals = useMemo(
    () =>
      filteredMatches.reduce(
        (sum, m) => sum + ((m.homeScore ?? 0) + (m.awayScore ?? 0)),
        0,
      ),
    [filteredMatches],
  );

  return (
    <div className="space-y-5">
      <section className="hym-electric-surface relative overflow-hidden rounded-2xl border border-[#00a3ff]/40 bg-[#05080f] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <img
          src={HYMKOORA_AI_PHOTOS.live}
          alt="Partidos en directo en HYMKOORA"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-40 pointer-events-none select-none"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#05080f]/95 via-[#05080f]/80 to-[#002b73]/75 pointer-events-none"
        />

        <div className="relative z-10">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#f5c451]">
            <Radio className="w-4 h-4 text-[#00a3ff]" />
            <span>HYMKOORA · Todas las ligas del mundo en directo</span>
          </div>
          <h1 className="text-2xl font-display font-extrabold text-white mt-1">
            En directo todo el mundo ({matches.length})
          </h1>
          <p className="text-xs text-slate-200 mt-0.5">
            {liveLeagues.length} competiciones disputándose ahora · {totalLiveGoals} goles en juego
          </p>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-2 shrink-0">
          <Link
            to="/robot"
            className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#05080f]/85 border border-[#00a3ff]/40 hover:border-[#00a3ff] text-xs font-medium text-white inline-flex items-center gap-1.5"
          >
            <Bot className="w-3.5 h-3.5 text-[#00a3ff]" />
            <span>Monitor en vivo</span>
          </Link>
          <button
            type="button"
            onClick={() => setAutoRefresh((v) => !v)}
            className={`min-h-[38px] px-4 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
              autoRefresh
                ? 'bg-[#0066ff] border-[#00a3ff] text-white font-semibold'
                : 'bg-[#05080f]/85 border-[#29374c] text-slate-300 hover:text-white'
            }`}
          >
            {autoRefresh ? 'En vivo automático (15s)' : 'Auto-refresco pausado'}
          </button>
        </div>
      </section>

      {isOffline && (
        <div className="rounded-xl bg-[#05080f] border border-[#0066ff] px-4 py-3 flex items-start gap-3 text-xs text-white">
          <WifiOff className="w-4 h-4 text-[#00a3ff] shrink-0 mt-0.5" />
          <div>
            <strong className="text-[#00a3ff]">SIN CONEXIÓN A INTERNET:</strong>{' '}
            <span>
              No se muestran partidos en directo como si fueran actuales. Solo ves el último estado guardado antes de desconectarte y se sincronizará automáticamente al volver Internet.
            </span>
          </div>
        </div>
      )}

      {/* Live World Leagues Strip & Quick Search */}
      <section className="rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-white">
            <Globe2 className="w-4 h-4 text-[#00a3ff]" />
            <span>Ligas en directo ahora ({liveLeagues.length})</span>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filtrar liga, país o equipo..."
              className="w-full min-h-[34px] pl-8 pr-3 rounded-lg bg-[#05080f] border border-[#1d3054] text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-[#00a3ff]"
            />
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedLeagueId('all')}
            className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
              selectedLeagueId === 'all'
                ? 'bg-[#0066ff] border-[#00a3ff] text-white font-semibold'
                : 'bg-[#05080f] border-[#1d2c4a] text-slate-300 hover:text-white'
            }`}
          >
            Todo el mundo ({matches.length})
          </button>
          {liveLeagues.map((lg) => (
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

        {selectedLeagueId !== 'all' && (
          <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
            <Link
              to={`/liga/${selectedLeagueId}?tab=standings`}
              className="inline-flex items-center gap-1 text-[#00a3ff] hover:underline font-semibold"
            >
              <ListOrdered className="w-3.5 h-3.5" />
              <span>Ver clasificación de esta liga</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              to={`/liga/${selectedLeagueId}?tab=scorers`}
              className="inline-flex items-center gap-1 text-slate-200 hover:text-[#f5c451] font-medium"
            >
              <Goal className="w-3.5 h-3.5 text-[#f5c451]" />
              <span>Goleadores y estadísticas</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        )}
      </section>

      <DataSourceNotice
        source={source}
        notice={notice}
        updatedAt={updatedAt}
        onRefresh={() => void loadLive(false)}
        refreshing={loading}
      />

      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((i) => (
            <div key={i} className="h-36 rounded-[13px] bg-[#141e30] border border-[#29374c] animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <div className="p-6 rounded-[13px] bg-[#141e30] border border-red-500/30 text-sm text-red-300">
          {error}
        </div>
      ) : (
        <div className="space-y-5">
          <LiveVideoHub matches={filteredMatches} compact />
          <MatchGroupList
            matches={filteredMatches}
            emptyTitle="No hay encuentros disputándose en esta selección"
            emptyDescription="Pulsa «Todo el mundo» o consulta los partidos programados para hoy."
          />
          <WorldGoalsFeed
            matches={filteredMatches}
            maxVisible={20}
            title="Goles en directo de todas las ligas del mundo"
          />
        </div>
      )}
    </div>
  );
}
