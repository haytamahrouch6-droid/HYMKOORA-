import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, RefreshCw, Shield, Trophy, Users } from 'lucide-react';
import { LeagueBadge, TeamBadge } from './BrandLogo';
import { PlayerAvatar } from './PlayerAvatar';
import { fetchGlobalStats, fetchWorldFootballStats } from '../lib/api';
import type { GlobalStatsPayload, WorldStatPlayerEntry } from '../types/football';

type PlayerMode = 'scorers' | 'assists' | 'ga';
type TeamMode = 'points' | 'attack' | 'defense';

interface CombinedTopPlayer {
  id: string;
  playerId?: number;
  name: string;
  photo: string | null;
  teamId: number;
  teamName: string;
  teamLogo?: string | null;
  leagueId: number;
  leagueName: string;
  goals: number;
  assists: number;
  appearances: number | null;
}

export function TopFiveWeeklySection() {
  const [playerMode, setPlayerMode] = useState<PlayerMode>('scorers');
  const [teamMode, setTeamMode] = useState<TeamMode>('points');
  const [globalStats, setGlobalStats] = useState<GlobalStatsPayload | null>(null);
  const [worldPlayers, setWorldPlayers] = useState<WorldStatPlayerEntry[]>([]);
  const [worldAssists, setWorldAssists] = useState<WorldStatPlayerEntry[]>([]);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadTopFive = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [gRes, wRes] = await Promise.all([
        fetchGlobalStats(),
        fetchWorldFootballStats({ leagueId: 'all' }).catch(() => null),
      ]);
      setGlobalStats(gRes.data);
      if (wRes?.data) {
        setWorldPlayers(wRes.data.topScorers ?? []);
        setWorldAssists(wRes.data.topAssists ?? []);
      }
      setUpdatedAt(gRes.updatedAt || wRes?.updatedAt || new Date().toISOString());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar el Top 5 semanal.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTopFive();
  }, [loadTopFive]);

  const topFivePlayers = useMemo<CombinedTopPlayer[]>(() => {
    const mergedMap = new Map<string, CombinedTopPlayer>();

    const upsertEntry = (item: CombinedTopPlayer) => {
      const key = `${item.name.toLowerCase()}::${item.teamId}`;
      const existing = mergedMap.get(key);
      if (!existing) {
        mergedMap.set(key, item);
        return;
      }
      mergedMap.set(key, {
        ...existing,
        playerId: existing.playerId ?? item.playerId,
        photo: existing.photo ?? item.photo,
        teamLogo: existing.teamLogo ?? item.teamLogo,
        goals: Math.max(existing.goals, item.goals),
        assists: Math.max(existing.assists, item.assists),
        appearances: existing.appearances ?? item.appearances,
      });
    };

    for (const p of worldPlayers) {
      upsertEntry({
        id: p.id,
        playerId: p.playerId,
        name: p.name,
        photo: p.photo,
        teamId: p.teamId,
        teamName: p.teamName,
        teamLogo: p.teamLogo,
        leagueId: p.leagueId,
        leagueName: p.leagueName,
        goals: p.goals ?? 0,
        assists: p.assists ?? 0,
        appearances: p.appearances,
      });
    }

    for (const p of worldAssists) {
      upsertEntry({
        id: p.id,
        playerId: p.playerId,
        name: p.name,
        photo: p.photo,
        teamId: p.teamId,
        teamName: p.teamName,
        teamLogo: p.teamLogo,
        leagueId: p.leagueId,
        leagueName: p.leagueName,
        goals: p.goals ?? 0,
        assists: p.assists ?? 0,
        appearances: p.appearances,
      });
    }

    for (const p of globalStats?.topScorers ?? []) {
      upsertEntry({
        id: p.id,
        name: p.name,
        photo: null,
        teamId: p.teamId,
        teamName: p.teamName,
        teamLogo: p.teamLogo,
        leagueId: p.leagueId,
        leagueName: p.leagueName,
        goals: p.goals,
        assists: p.assists,
        appearances: p.appearances,
      });
    }

    for (const p of globalStats?.topAssists ?? []) {
      upsertEntry({
        id: p.id,
        name: p.name,
        photo: null,
        teamId: p.teamId,
        teamName: p.teamName,
        teamLogo: p.teamLogo,
        leagueId: p.leagueId,
        leagueName: p.leagueName,
        goals: p.goals,
        assists: p.assists,
        appearances: p.appearances,
      });
    }

    const list = Array.from(mergedMap.values());
    if (playerMode === 'scorers') {
      return list
        .filter((p) => p.goals > 0)
        .sort((a, b) => b.goals - a.goals || b.assists - a.assists)
        .slice(0, 5);
    }
    if (playerMode === 'assists') {
      return list
        .filter((p) => p.assists > 0)
        .sort((a, b) => b.assists - a.assists || b.goals - a.goals)
        .slice(0, 5);
    }
    return list
      .filter((p) => p.goals + p.assists > 0)
      .sort((a, b) => b.goals + b.assists - (a.goals + a.assists) || b.goals - a.goals)
      .slice(0, 5);
  }, [worldPlayers, worldAssists, globalStats, playerMode]);

  const topFiveTeams = useMemo(() => {
    if (!globalStats) return [];
    if (teamMode === 'attack') return globalStats.bestAttackTeams.slice(0, 5);
    if (teamMode === 'defense') return globalStats.bestDefenseTeams.slice(0, 5);
    return globalStats.topPointsTeams.slice(0, 5);
  }, [globalStats, teamMode]);

  const formattedUpdated = updatedAt
    ? new Date(updatedAt).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
    : null;

  return (
    <section
      aria-labelledby="top-five-heading"
      className="rounded-2xl bg-[#0a1222] border border-[#1d2c4a] p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#1d2c4a]">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#00a3ff]">
            Rendimiento real · Datos oficiales actualizados
          </div>
          <h2
            id="top-five-heading"
            className="text-base sm:text-lg font-display font-extrabold text-white"
          >
            Top 5 de la Semana — Jugadores y Equipos
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          {formattedUpdated && (
            <span className="font-mono text-[11px] text-slate-400 tabular-nums">
              Actualizado {formattedUpdated}
            </span>
          )}
          <button
            type="button"
            onClick={() => void loadTopFive()}
            disabled={loading}
            className="min-h-[34px] px-3 rounded-lg bg-[#05080f] hover:bg-[#101c33] border border-[#1d2c4a] hover:border-[#00a3ff]/60 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#00a3ff] ${loading ? 'animate-spin' : ''}`} />
            <span>Actualizar</span>
          </button>
          <Link
            to="/estadisticas-mundiales"
            className="text-xs font-semibold text-[#00a3ff] hover:underline inline-flex items-center gap-1"
          >
            <span>Ranking completo</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {loading && !globalStats ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="h-72 rounded-xl bg-[#05080f] border border-[#1d2c4a] animate-pulse" />
          <div className="h-72 rounded-xl bg-[#05080f] border border-[#1d2c4a] animate-pulse" />
        </div>
      ) : error && !globalStats ? (
        <div className="p-4 rounded-xl bg-[#05080f] border border-red-500/30 text-xs text-red-300 flex items-center justify-between gap-3">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadTopFive()}
            className="px-3 py-1.5 rounded-lg bg-[#0066ff] text-white font-semibold"
          >
            Reintentar
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Card 1: Top 5 Jugadores */}
          <div className="rounded-xl bg-[#05080f] border border-[#1d2c4a] overflow-hidden flex flex-col">
            <div className="px-4 py-3 border-b border-[#1d2c4a] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#00a3ff]" />
                <h3 className="text-sm font-display font-bold text-white">
                  Top 5 Jugadores de la Semana
                </h3>
              </div>
              <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[#0a1222] border border-[#1d2c4a]">
                {(
                  [
                    ['scorers', 'Goleadores'],
                    ['assists', 'Asistentes'],
                    ['ga', 'G + A'],
                  ] as [PlayerMode, string][]
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setPlayerMode(key)}
                    className={`min-h-[28px] px-2.5 rounded-md text-[11px] font-semibold transition-colors ${
                      playerMode === key
                        ? 'bg-[#0066ff] text-white'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {topFivePlayers.length === 0 ? (
              <div className="p-6 text-xs text-slate-400">
                No hay registros estadísticos publicados en esta ventana para mostrar el Top 5.
              </div>
            ) : (
              <div className="divide-y divide-[#1d2c4a]">
                {topFivePlayers.map((player, idx) => {
                  const targetUrl = player.playerId
                    ? `/jugador/${player.playerId}`
                    : `/equipo/${player.teamId}`;
                  const primaryStat =
                    playerMode === 'scorers'
                      ? player.goals
                      : playerMode === 'assists'
                        ? player.assists
                        : player.goals + player.assists;
                  const statLabel =
                    playerMode === 'scorers'
                      ? 'Goles'
                      : playerMode === 'assists'
                        ? 'Asist.'
                        : 'G + A';

                  return (
                    <Link
                      key={`${player.id}-${idx}`}
                      to={targetUrl}
                      className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-[#0d192f] transition-colors duration-150"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-6 text-center font-mono text-xs font-bold tabular-nums shrink-0 ${
                            idx === 0 ? 'text-[#f5c451]' : 'text-slate-400'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <PlayerAvatar
                          name={player.name}
                          photo={player.photo}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-semibold text-white truncate">
                            {player.name}
                          </div>
                          <div className="flex items-center gap-1.5 text-[11px] text-slate-400 truncate">
                            <TeamBadge
                              teamId={player.teamId}
                              name={player.teamName}
                              logo={player.teamLogo ?? undefined}
                              size="sm"
                            />
                            <span className="truncate">{player.teamName}</span>
                            <span aria-hidden="true">·</span>
                            <span className="truncate text-[#60aaff]">{player.leagueName}</span>
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="text-base font-mono font-bold text-[#00a3ff] tabular-nums leading-none">
                          {primaryStat}
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono tabular-nums mt-1">
                          {statLabel} · {player.goals}G/{player.assists}A
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          {/* Card 2: Top 5 Equipos */}
          <div className="rounded-xl bg-[#05080f] border border-[#1d2c4a] overflow-hidden flex flex-col">
            <div className="px-4 py-3 border-b border-[#1d2c4a] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Trophy className="w-4 h-4 text-[#f5c451]" />
                <h3 className="text-sm font-display font-bold text-white">
                  Top 5 Equipos de la Semana
                </h3>
              </div>
              <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[#0a1222] border border-[#1d2c4a]">
                {(
                  [
                    ['points', 'Puntos'],
                    ['attack', 'Ataque'],
                    ['defense', 'Defensa'],
                  ] as [TeamMode, string][]
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setTeamMode(key)}
                    className={`min-h-[28px] px-2.5 rounded-md text-[11px] font-semibold transition-colors ${
                      teamMode === key
                        ? 'bg-[#0066ff] text-white'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {topFiveTeams.length === 0 ? (
              <div className="p-6 text-xs text-slate-400">
                No hay clasificaciones cargadas para mostrar el Top 5 de clubes.
              </div>
            ) : (
              <div className="divide-y divide-[#1d2c4a]">
                {topFiveTeams.map((team, idx) => {
                  const highlightValue =
                    teamMode === 'points'
                      ? `${team.points} pts`
                      : teamMode === 'attack'
                        ? `${team.goalsFor} GF`
                        : `${team.goalsAgainst} GC`;

                  return (
                    <Link
                      key={`${team.teamId}-${team.leagueId}-${idx}`}
                      to={`/equipo/${team.teamId}`}
                      className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-[#0d192f] transition-colors duration-150"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-6 text-center font-mono text-xs font-bold tabular-nums shrink-0 ${
                            idx === 0 ? 'text-[#f5c451]' : 'text-slate-400'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <TeamBadge
                          teamId={team.teamId}
                          name={team.teamName}
                          shortCode={team.teamShortCode}
                          logo={team.teamLogo}
                          primaryColor={team.primaryColor}
                          size="md"
                        />
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-semibold text-white truncate">
                            {team.teamName}
                          </div>
                          <div className="flex items-center gap-1.5 text-[11px] text-slate-400 truncate">
                            <LeagueBadge
                              leagueId={team.leagueId}
                              name={team.leagueName}
                              size="sm"
                            />
                            <span className="truncate">{team.leagueName}</span>
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="text-sm sm:text-base font-mono font-bold text-[#f5c451] tabular-nums leading-none">
                          {highlightValue}
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono tabular-nums mt-1 inline-flex items-center gap-1">
                          <Shield className="w-2.5 h-2.5 text-[#00a3ff]" />
                          <span>
                            {team.played} PJ · {team.goalsFor}:{team.goalsAgainst} ({team.goalDiff >= 0 ? `+${team.goalDiff}` : team.goalDiff})
                          </span>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
