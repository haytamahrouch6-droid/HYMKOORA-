import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  CheckCircle2,
  Flame,
  Goal,
  Radio,
  ShieldCheck,
  Trophy,
  XCircle,
} from 'lucide-react';
import { LeagueBadge, TeamBadge } from '../components/BrandLogo';
import { DataSourceNotice } from '../components/DataSourceNotice';
import { WorldFootballStatsSection } from '../components/WorldFootballStatsSection';
import { fetchGlobalStats } from '../lib/api';
import type { DataSourceMode, GlobalStatsPayload } from '../types/football';

export function StatsPage() {
  const [payload, setPayload] = useState<GlobalStatsPayload | null>(null);
  const [source, setSource] = useState<DataSourceMode>('unavailable');
  const [notice, setNotice] = useState<string | undefined>();
  const [updatedAt, setUpdatedAt] = useState<string | undefined>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [coverageFilter, setCoverageFilter] = useState<'all' | 'live_now' | 'standings'>('all');

  const loadStats = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchGlobalStats();
      setPayload(res.data);
      setSource(res.source);
      setNotice(res.notice);
      setUpdatedAt(res.updatedAt);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron cargar las estadísticas globales.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStats();
  }, [loadStats]);

  const filteredCoverage = (payload?.leagueCoverage ?? []).filter((c) => {
    if (coverageFilter === 'live_now') return c.liveMatchesNow > 0;
    if (coverageFilter === 'standings') return c.supportsStandings;
    return true;
  });

  const liveSupportedCount = (payload?.leagueCoverage ?? []).filter((c) => c.supportsLiveScores).length;
  const activeTodayCount = (payload?.leagueCoverage ?? []).filter((c) => c.totalMatchesToday > 0).length;

  return (
    <div className="space-y-8">
      <WorldFootballStatsSection />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-[#1d2c4a]">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-[#00a3ff]">
            <BarChart3 className="w-4 h-4" />
            <span>Métricas globales y cobertura en directo</span>
          </div>
          <h2 className="text-xl font-display font-bold text-white mt-1">
            Rankings de clubes y cobertura en directo
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Datos reales de ataque, defensa, puntos y verificación de competiciones con marcadores en vivo.
          </p>
        </div>

        <Link
          to="/jugadores"
          className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] text-white text-xs font-bold inline-flex items-center gap-1.5 self-start sm:self-auto transition-colors"
        >
          <Goal className="w-3.5 h-3.5" />
          <span>Ranking completo de jugadores</span>
        </Link>
      </div>

      <DataSourceNotice
        source={source}
        notice={notice}
        updatedAt={updatedAt}
        onRefresh={() => void loadStats()}
        refreshing={loading}
      />

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-56 rounded-[13px] bg-[#141e30] border border-[#29374c] animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <div className="p-6 rounded-[13px] bg-[#141e30] border border-red-500/30 text-sm text-red-300">
          {error}
        </div>
      ) : payload ? (
        <>
          {/* Club leaderboards */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <section className="rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm font-display font-bold text-white">
                <Flame className="w-4 h-4 text-[#00a3ff]" />
                <span>Equipos más goleadores</span>
              </div>
              {payload.bestAttackTeams.length === 0 ? (
                <p className="text-xs text-slate-400">Datos no disponibles.</p>
              ) : (
                <div className="space-y-2">
                  {payload.bestAttackTeams.slice(0, 6).map((row, idx) => (
                    <Link
                      key={`${row.leagueId}-${row.teamId}`}
                      to={`/equipo/${row.teamId}`}
                      className="flex items-center justify-between gap-2 p-2 rounded-lg bg-[#05080f] hover:bg-[#101c33] border border-[#1d2c4a] transition-colors"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono text-xs text-slate-400 w-4">{idx + 1}</span>
                        <TeamBadge name={row.teamName} shortCode={row.teamShortCode} logo={row.teamLogo} size="sm" />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-white truncate">{row.teamName}</div>
                          <div className="text-[10px] text-slate-400 truncate">{row.leagueName} · {row.played} PJ</div>
                        </div>
                      </div>
                      <span className="font-mono text-sm font-bold text-[#00a3ff] tabular-nums shrink-0">
                        {row.goalsFor} GF
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm font-display font-bold text-white">
                <ShieldCheck className="w-4 h-4 text-[#00a3ff]" />
                <span>Mejores defensas</span>
              </div>
              {payload.bestDefenseTeams.length === 0 ? (
                <p className="text-xs text-slate-400">Datos no disponibles.</p>
              ) : (
                <div className="space-y-2">
                  {payload.bestDefenseTeams.slice(0, 6).map((row, idx) => (
                    <Link
                      key={`${row.leagueId}-${row.teamId}`}
                      to={`/equipo/${row.teamId}`}
                      className="flex items-center justify-between gap-2 p-2 rounded-lg bg-[#05080f] hover:bg-[#101c33] border border-[#1d2c4a] transition-colors"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono text-xs text-slate-400 w-4">{idx + 1}</span>
                        <TeamBadge name={row.teamName} shortCode={row.teamShortCode} logo={row.teamLogo} size="sm" />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-white truncate">{row.teamName}</div>
                          <div className="text-[10px] text-slate-400 truncate">{row.leagueName} · {row.played} PJ</div>
                        </div>
                      </div>
                      <span className="font-mono text-sm font-bold text-white tabular-nums shrink-0">
                        {row.goalsAgainst} GC
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm font-display font-bold text-white">
                <Trophy className="w-4 h-4 text-[#f5c451]" />
                <span>Líderes por puntos</span>
              </div>
              {payload.topPointsTeams.length === 0 ? (
                <p className="text-xs text-slate-400">Datos no disponibles.</p>
              ) : (
                <div className="space-y-2">
                  {payload.topPointsTeams.slice(0, 6).map((row, idx) => (
                    <Link
                      key={`${row.leagueId}-${row.teamId}`}
                      to={`/equipo/${row.teamId}`}
                      className="flex items-center justify-between gap-2 p-2 rounded-lg bg-[#05080f] hover:bg-[#101c33] border border-[#1d2c4a] transition-colors"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono text-xs text-slate-400 w-4">{idx + 1}</span>
                        <TeamBadge name={row.teamName} shortCode={row.teamShortCode} logo={row.teamLogo} size="sm" />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-white truncate">{row.teamName}</div>
                          <div className="text-[10px] text-slate-400 truncate">{row.leagueName} · {row.win}G {row.draw}E {row.loss}P</div>
                        </div>
                      </div>
                      <span className="font-mono text-sm font-bold text-[#f5c451] tabular-nums shrink-0">
                        {row.points} PTS
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Competition Live Score Coverage Verification */}
          <section className="rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#f5c451]">
                  <Radio className="w-3.5 h-3.5" />
                  <span>Auditoría automática de competiciones</span>
                </div>
                <h2 className="text-lg font-display font-bold text-white mt-0.5">
                  Competiciones con marcadores en directo ({liveSupportedCount}/{payload.leagueCoverage.length})
                </h2>
                <p className="text-xs text-slate-400">
                  {activeTodayCount} competiciones con jornada activa hoy · Verificación en tiempo real de marcadores y tablas.
                </p>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                {(
                  [
                    ['all', `Todas (${payload.leagueCoverage.length})`],
                    ['live_now', 'Jugando ahora'],
                    ['standings', 'Con clasificación'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setCoverageFilter(key)}
                    className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                      coverageFilter === key
                        ? 'bg-[#0066ff] text-white font-semibold'
                        : 'bg-[#05080f] border border-[#1d2c4a] text-slate-300 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#1d2c4a] text-[11px] uppercase tracking-wider text-slate-400">
                    <th className="py-2.5 px-3">Competición</th>
                    <th className="py-2.5 px-3">País</th>
                    <th className="py-2.5 px-3 text-center">Marcadores en directo</th>
                    <th className="py-2.5 px-3 text-center">Clasificación</th>
                    <th className="py-2.5 px-3 text-center">Hoy</th>
                    <th className="py-2.5 px-3 text-center">En vivo</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1d2c4a]/60">
                  {filteredCoverage.map((item) => (
                    <tr key={item.leagueId} className="hover:bg-[#101c33]/80">
                      <td className="py-2.5 px-3">
                        <Link
                          to={`/liga/${item.leagueId}`}
                          className="inline-flex items-center gap-2 font-semibold text-white hover:text-[#00a3ff]"
                        >
                          <LeagueBadge name={item.leagueName} countryCode={item.countryCode} size="sm" />
                          <span>{item.leagueName}</span>
                        </Link>
                      </td>
                      <td className="py-2.5 px-3 text-slate-400">{item.country}</td>
                      <td className="py-2.5 px-3 text-center">
                        {item.supportsLiveScores ? (
                          <span className="inline-flex items-center gap-1 text-[#00a3ff] font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Sí
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-slate-500">
                            <XCircle className="w-3.5 h-3.5" />
                            No
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        {item.supportsStandings ? (
                          <span className="text-[#f5c451] font-semibold">Disponible</span>
                        ) : (
                          <span className="text-slate-500">Eliminatorias</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono text-slate-200 tabular-nums">
                        {item.totalMatchesToday}
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono tabular-nums">
                        {item.liveMatchesNow > 0 ? (
                          <span className="px-2 py-0.5 rounded bg-[#0066ff]/20 text-[#00a3ff] font-bold">
                            {item.liveMatchesNow}
                          </span>
                        ) : (
                          <span className="text-slate-500">0</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}
