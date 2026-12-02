import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Search, Shield, Trophy, UserCheck, Users, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLocale } from '../context/LocaleContext';
import { fetchPlayersDirectory, searchFootballApi } from '../lib/api';
import { recordQueryHistory, type QueryHistoryKind } from '../lib/queryHistory';
import type { SearchResultsPayload, WorldPlayerItem } from '../types/football';
import { LeagueBadge, TeamBadge } from './BrandLogo';
import { PlayerAvatar } from './PlayerAvatar';

interface SearchModalProps {
  open: boolean;
  onClose: () => void;
}

export function SearchModal({ open, onClose }: SearchModalProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResultsPayload | null>(null);
  const [players, setPlayers] = useState<WorldPlayerItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();
  const { user } = useAuth();
  const { formatMatchTime } = useLocale();

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const trimmed = query.trim();
    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const [res, playersRes] = await Promise.all([
          searchFootballApi(query),
          trimmed.length >= 2
            ? fetchPlayersDirectory({ leagueId: 'all', search: trimmed }).catch(() => null)
            : Promise.resolve(null),
        ]);
        if (!cancelled) {
          setResults(res.data);
          setPlayers((playersRes?.data?.players ?? []).slice(0, 8));
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Error al buscar');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 220);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, open]);

  if (!open) return null;

  const go = (
    path: string,
    historyMeta?: { type: QueryHistoryKind; title: string; subtitle: string },
  ) => {
    if (historyMeta) {
      recordQueryHistory(user?.uid, {
        type: historyMeta.type,
        title: historyMeta.title,
        subtitle: historyMeta.subtitle,
        url: path,
      });
    } else if (query.trim()) {
      recordQueryHistory(user?.uid, {
        type: 'search',
        title: query.trim(),
        subtitle: 'Búsqueda global HYMKOORA',
        url: path,
      });
    }
    onClose();
    navigate(path);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-14 sm:pt-20 px-4">
      <div
        className="fixed inset-0 bg-black/80 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Buscador mundial de jugadores, equipos y competiciones"
        className="relative z-10 w-full max-w-2xl bg-[#05080f] border border-[#0066ff]/40 rounded-[13px] shadow-2xl overflow-hidden"
      >
        <div className="flex items-center gap-3 px-4 h-14 border-b border-[#0066ff]/30 bg-[#0a1222]">
          <Search className="w-5 h-5 text-[#00a3ff] shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar jugadores, entrenadores, equipos, selecciones, ligas o partidos..."
            className="w-full bg-transparent text-sm sm:text-base text-white placeholder:text-slate-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-400 hover:text-white"
            aria-label="Cerrar buscador"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="max-h-[68vh] overflow-y-auto p-4 space-y-6">
          {loading && (
            <div className="text-sm text-slate-400 py-4">Buscando en HYMKOORA...</div>
          )}

          {error && (
            <div className="text-sm text-red-400 py-2">{error}</div>
          )}

          {results && !loading && (
            <>
              {/* Players */}
              {players.length > 0 && (
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-400 mb-2">
                    <span className="inline-flex items-center gap-2">
                      <Users className="w-3.5 h-3.5 text-[#f5c451]" />
                      <span>Jugadores del Mundo ({players.length})</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => go('/jugadores')}
                      className="text-[#00a3ff] hover:underline font-semibold"
                    >
                      Ver directorio completo
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {players.map((player) => (
                      <button
                        key={player.id}
                        type="button"
                        onClick={() =>
                          go(
                            `/jugador/${player.playerId}?team=${player.teamId}&league=${player.leagueId}&season=${player.season}`,
                            {
                              type: 'player',
                              title: player.name,
                              subtitle: `${player.teamName} · ${player.position}`,
                            },
                          )
                        }
                        className="flex items-center justify-between gap-3 px-3 py-2 min-h-[44px] rounded-lg bg-[#0a1222] hover:bg-[#101c33] border border-[#1d2c4a] hover:border-[#00a3ff]/60 text-left transition-colors"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <PlayerAvatar
                            name={player.name}
                            photo={player.photo}
                            jerseyNumber={player.jerseyNumber}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-white truncate">
                              {player.name}
                            </div>
                            <div className="text-xs text-slate-400 truncate">
                              {player.teamName} · {player.position}
                              {player.jerseyNumber !== null ? ` · #${player.jerseyNumber}` : ''}
                            </div>
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#00a3ff] shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Coaches */}
              {results.coaches && results.coaches.length > 0 && (
                <div>
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-400 mb-2">
                    <UserCheck className="w-3.5 h-3.5 text-[#00a3ff]" />
                    <span>Entrenadores ({results.coaches.length})</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {results.coaches.map((coach) => (
                      <button
                        key={coach.id}
                        type="button"
                        onClick={() =>
                          go(`/equipo/${coach.teamId}`, {
                            type: 'team',
                            title: `${coach.name} (DT)`,
                            subtitle: `${coach.teamName}${coach.leagueName ? ` · ${coach.leagueName}` : ''}`,
                          })
                        }
                        className="flex items-center justify-between gap-3 px-3 py-2 min-h-[44px] rounded-lg bg-[#0a1222] hover:bg-[#101c33] border border-[#1d2c4a] hover:border-[#00a3ff]/60 text-left transition-colors"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <PlayerAvatar
                            name={coach.name}
                            photo={coach.photo}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-white truncate">
                              {coach.name}
                            </div>
                            <div className="text-xs text-slate-400 truncate">
                              DT · {coach.teamName}
                              {coach.leagueName ? ` · ${coach.leagueName}` : ''}
                            </div>
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#00a3ff] shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Teams */}
              <div>
                <div className="flex items-center gap-2 text-xs font-medium text-slate-400 mb-2">
                  <Shield className="w-3.5 h-3.5 text-[#00a3ff]" />
                  <span>Equipos y Selecciones ({results.teams.length})</span>
                </div>
                {results.teams.length === 0 ? (
                  <p className="text-xs text-slate-500 py-1">No se encontraron equipos para "{query}".</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {results.teams.map((team) => (
                      <button
                        key={team.id}
                        type="button"
                        onClick={() =>
                          go(`/equipo/${team.id}`, {
                            type: 'team',
                            title: team.name,
                            subtitle: `${team.leagueName} · ${team.country}`,
                          })
                        }
                        className="flex items-center justify-between gap-3 px-3 py-2.5 min-h-[44px] rounded-lg bg-[#0a1222] hover:bg-[#101c33] border border-[#1d2c4a] hover:border-[#00a3ff]/60 text-left transition-colors"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <TeamBadge
                            teamId={team.id}
                            name={team.name}
                            shortCode={team.shortCode}
                            logo={team.logo}
                            primaryColor={team.primaryColor}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-white truncate">{team.name}</div>
                            <div className="text-xs text-slate-400 truncate">
                              {team.leagueName} · {team.country}
                            </div>
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#00a3ff] shrink-0" />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Competitions */}
              <div>
                <div className="flex items-center gap-2 text-xs font-medium text-slate-400 mb-2">
                  <Trophy className="w-3.5 h-3.5 text-[#f5c451]" />
                  <span>Ligas y Competiciones ({results.leagues.length})</span>
                </div>
                {results.leagues.length === 0 ? (
                  <p className="text-xs text-slate-500 py-1">No se encontraron competiciones.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {results.leagues.map((league) => (
                      <button
                        key={league.id}
                        type="button"
                        onClick={() =>
                          go(`/liga/${league.id}`, {
                            type: 'league',
                            title: league.name,
                            subtitle: league.country,
                          })
                        }
                        className="flex items-center justify-between gap-3 px-3 py-2.5 min-h-[44px] rounded-lg bg-[#0a1222] hover:bg-[#101c33] border border-[#1d2c4a] hover:border-[#00a3ff]/60 text-left transition-colors"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <LeagueBadge
                            leagueId={league.id}
                            name={league.name}
                            countryCode={league.countryCode}
                            logo={league.logo}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-white truncate">{league.name}</div>
                            <div className="text-xs text-slate-400 truncate">{league.country}</div>
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#00a3ff] shrink-0" />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Matches */}
              {results.matches.length > 0 && (
                <div>
                  <div className="text-xs font-medium text-slate-400 mb-2">
                    Partidos coincidentes ({results.matches.length})
                  </div>
                  <div className="divide-y divide-[#1d2c4a] border border-[#1d2c4a] rounded-lg overflow-hidden">
                    {results.matches.map((m) => {
                      const localTime = formatMatchTime(m.kickoffIso, m.kickoffTime);
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() =>
                            go(`/partido/${m.id}`, {
                              type: 'match',
                              title: `${m.homeTeam.name} vs ${m.awayTeam.name}`,
                              subtitle: `${m.leagueName} · ${m.date}`,
                            })
                          }
                          className="w-full flex items-center justify-between gap-3 px-3 py-2.5 min-h-[44px] bg-[#0a1222] hover:bg-[#101c33] text-left transition-colors"
                        >
                          <div className="min-w-0">
                            <div className="text-sm text-white truncate">
                              {m.homeTeam.name} vs {m.awayTeam.name}
                            </div>
                            <div className="text-xs text-slate-400 truncate">
                              {m.leagueName} · {m.date} · {localTime}
                            </div>
                          </div>
                          <span className="font-mono text-sm font-semibold text-[#00a3ff] tabular-nums shrink-0">
                            {m.homeScore !== null && m.awayScore !== null
                              ? `${m.homeScore} - ${m.awayScore}`
                              : localTime}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
