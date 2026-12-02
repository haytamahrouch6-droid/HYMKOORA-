import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Bot, Database, Pause, Play, RefreshCw, Search } from 'lucide-react';
import { DataSourceNotice } from '../components/DataSourceNotice';
import { MatchGroupList } from '../components/MatchRow';
import { useLocale } from '../context/LocaleContext';
import { fetchRobotStatus, triggerRobotSync, updateRobotConfigApi } from '../lib/api';
import type { RobotStatusPayload } from '../types/football';

const INTERVAL_OPTIONS = [
  { value: 10, label: 'Cada 10s' },
  { value: 15, label: 'Cada 15s' },
  { value: 30, label: 'Cada 30s' },
  { value: 60, label: 'Cada 1 min' },
  { value: 120, label: 'Cada 2 min' },
  { value: 300, label: 'Cada 5 min' },
];

export function RobotPage() {
  const { resolvedTimeZone, intlLocale } = useLocale();
  const [robot, setRobot] = useState<RobotStatusPayload | null>(null);
  const [filterText, setFilterText] = useState('');
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadStatus = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const data = await fetchRobotStatus();
      setRobot(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo conectar con el Robot.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  // Poll UI view every 15s while Robot is enabled so detected goal/minute updates stream cleanly
  useEffect(() => {
    if (!robot?.enabled) return;
    const id = setInterval(() => {
      loadStatus(true);
    }, 15_000);
    return () => clearInterval(id);
  }, [robot?.enabled, loadStatus]);

  const handleManualSync = async () => {
    setSyncing(true);
    setError(null);
    try {
      const updated = await triggerRobotSync();
      setRobot(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al sincronizar.');
    } finally {
      setSyncing(false);
    }
  };

  const handleConfig = async (patch: {
    enabled?: boolean;
    intervalSeconds?: number;
    scope?: 'all' | 'top';
  }) => {
    setSyncing(true);
    setError(null);
    try {
      const updated = await updateRobotConfigApi(patch);
      setRobot(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la configuración.');
    } finally {
      setSyncing(false);
    }
  };

  const filteredMatches = useMemo(() => {
    if (!robot) return [];
    const q = filterText.trim().toLowerCase();
    if (!q) return robot.matches;
    return robot.matches.filter(
      (m) =>
        m.homeTeam.name.toLowerCase().includes(q) ||
        m.awayTeam.name.toLowerCase().includes(q) ||
        m.leagueName.toLowerCase().includes(q) ||
        m.leagueCountry.toLowerCase().includes(q),
    );
  }, [robot, filterText]);

  if (loading && !robot) {
    return (
      <div className="space-y-4">
        <div className="h-28 rounded-[13px] bg-[#141e30] border border-[#29374c] animate-pulse" />
        <div className="h-64 rounded-[13px] bg-[#141e30] border border-[#29374c] animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <section className="p-4 sm:p-5 rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-[#00a3ff]">
            <Bot className="w-4 h-4" />
            <span>Monitor en vivo automático HYMKOORA · Todo en uno</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-display font-bold text-white mt-1">
            Monitor en Vivo de Todo el Fútbol Mundial
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Sincronización automática de todas las ligas del mundo cada {robot?.intervalSeconds ?? 15}s: minutos reales, goles en todos los partidos, alineaciones confirmadas, clasificaciones y avisos.
          </p>
        </div>

        {robot && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleConfig({ enabled: !robot.enabled })}
              disabled={syncing}
              className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-2 transition-colors ${
                robot.enabled
                  ? 'bg-[#0066ff]/15 border border-[#00a3ff]/50 text-[#00a3ff] hover:bg-[#0066ff]/25'
                  : 'bg-[#05080f] border border-[#1d2c4a] text-slate-200 hover:text-white'
              }`}
            >
              {robot.enabled ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              <span>{robot.enabled ? 'Pausar Monitor' : 'Activar Monitor'}</span>
            </button>

            <button
              type="button"
              onClick={handleManualSync}
              disabled={syncing}
              className="min-h-[40px] px-4 py-2 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] text-white font-semibold text-xs inline-flex items-center gap-2 transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
              <span>Escanear todos ahora</span>
            </button>
          </div>
        )}
      </section>

      {error && (
        <div className="p-4 rounded-lg bg-red-500/10 border border-red-500/30 text-sm text-red-300">
          {error}
        </div>
      )}

      {robot && (
        <>
          {robot.lastError && (
            <div className="p-3.5 rounded-lg bg-amber-500/10 border border-amber-500/40 text-xs text-amber-200 flex items-center gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Aviso de sincronización: {robot.lastError}</span>
            </div>
          )}

          <DataSourceNotice
            source={robot.source}
            notice={robot.notice}
            updatedAt={robot.lastSyncAt ?? undefined}
            onRefresh={handleManualSync}
            refreshing={syncing}
          />

          {/* 4-column KPI Strip */}
          <section className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-3.5 rounded-[13px] bg-[#0a1222] border border-[#1d2c4a]">
              <div className="text-xs text-slate-400">Partidos rastreados</div>
              <div className="text-2xl font-mono font-bold text-white tabular-nums mt-1">
                {robot.stats.totalMatchesToday}
              </div>
            </div>
            <div className="p-3.5 rounded-[13px] bg-[#0a1222] border border-[#1d2c4a]">
              <div className="text-xs text-slate-400">En directo ahora</div>
              <div className="text-2xl font-mono font-bold text-[#00a3ff] tabular-nums mt-1">
                {robot.stats.liveMatches}
              </div>
            </div>
            <div className="p-3.5 rounded-[13px] bg-[#0a1222] border border-[#1d2c4a]">
              <div className="text-xs text-slate-400">Competiciones</div>
              <div className="text-2xl font-mono font-bold text-[#f5c451] tabular-nums mt-1">
                {robot.stats.leaguesCount}
              </div>
            </div>
            <div className="p-3.5 rounded-[13px] bg-[#0a1222] border border-[#1d2c4a]">
              <div className="text-xs text-slate-400">Barridos ejecutados</div>
              <div className="text-2xl font-mono font-bold text-white tabular-nums mt-1">
                {robot.totalSyncRuns}
              </div>
            </div>
          </section>

          {/* Robot Configuration Toolbar */}
          <section className="p-3.5 rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5 text-xs">
                <span className="text-slate-400">Frecuencia:</span>
                <div className="flex items-center gap-1 p-0.5 rounded-md bg-[#05080f] border border-[#1d2c4a]">
                  {INTERVAL_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => handleConfig({ intervalSeconds: opt.value })}
                      className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                        robot.intervalSeconds === opt.value
                          ? 'bg-[#0066ff] text-white font-semibold'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-1.5 text-xs">
                <span className="text-slate-400">Cobertura:</span>
                <div className="flex items-center gap-1 p-0.5 rounded-md bg-[#05080f] border border-[#1d2c4a]">
                  <button
                    type="button"
                    onClick={() => handleConfig({ scope: 'all' })}
                    className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                      robot.scope === 'all'
                        ? 'bg-[#0066ff] text-white font-semibold'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    Todas las ligas
                  </button>
                  <button
                    type="button"
                    onClick={() => handleConfig({ scope: 'top' })}
                    className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                      robot.scope === 'top'
                        ? 'bg-[#0066ff] text-white font-semibold'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    Top Ligas y Europa
                  </button>
                </div>
              </div>
            </div>

            {robot.dbStats && (
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md bg-[#05080f] border border-[#1d2c4a] text-xs text-slate-300 font-mono tabular-nums">
                <Database className="w-3.5 h-3.5 text-[#f5c451] shrink-0" />
                <span>
                  BD: {robot.dbStats.storedMatches} partidos · {robot.dbStats.storedStandings} tablas
                </span>
              </div>
            )}
          </section>

          {/* Detected Changes Log */}
          <section className="rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] overflow-hidden">
            <div className="px-4 py-2.5 bg-[#05080f] border-b border-[#1d2c4a] flex items-center justify-between">
              <h2 className="text-xs sm:text-sm font-semibold text-white">
                Registro de eventos y barridos recientes
              </h2>
              <span className="text-xs font-mono text-slate-400 tabular-nums">
                {robot.recentChanges.length} eventos
              </span>
            </div>
            <div className="max-h-52 overflow-y-auto divide-y divide-[#1d2c4a]/80">
              {robot.recentChanges.map((ev) => (
                <div
                  key={ev.id}
                  className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div
                      className={`font-medium truncate ${
                        ev.kind === 'goal'
                          ? 'text-[#f5c451]'
                          : ev.kind === 'status'
                            ? 'text-[#00a3ff]'
                            : 'text-slate-200'
                      }`}
                    >
                      {ev.matchId ? (
                        <Link to={`/partido/${ev.matchId}`} className="hover:underline">
                          {ev.title}
                        </Link>
                      ) : (
                        ev.title
                      )}
                    </div>
                    <div className="text-slate-400 truncate mt-0.5">{ev.detail}</div>
                  </div>
                  <span className="font-mono text-slate-500 tabular-nums shrink-0">
                    {new Date(ev.timestamp).toLocaleTimeString(intlLocale, {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                      timeZone: resolvedTimeZone,
                    })}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* All Synchronized Matches */}
          <section className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-base font-display font-semibold text-white">
                Todos los partidos sincronizados ({filteredMatches.length})
              </h2>
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={filterText}
                  onChange={(e) => setFilterText(e.target.value)}
                  placeholder="Filtrar por país, liga o equipo..."
                  className="w-full min-h-[38px] pl-9 pr-3 rounded-[9px] bg-[#0a1222] border border-[#1d2c4a] text-xs sm:text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#00a3ff]"
                />
              </div>
            </div>

            <MatchGroupList
              matches={filteredMatches}
              emptyTitle="Sin coincidencias en el barrido actual"
              emptyDescription="Prueba borrando el filtro o ejecutando un nuevo escaneo completo."
            />
          </section>
        </>
      )}
    </div>
  );
}
