import { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  Flag,
  MapPin,
  Newspaper,
  Ruler,
  Scale,
  Star,
  Trophy,
  User,
} from 'lucide-react';
import { TeamBadge } from '../components/BrandLogo';
import { DataSourceNotice } from '../components/DataSourceNotice';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { useAuth } from '../context/AuthContext';
import { useFavorites } from '../context/FavoritesContext';
import { fetchPlayerProfile } from '../lib/api';
import { recordQueryHistory } from '../lib/queryHistory';
import type { DataSourceMode, PlayerDetailPayload } from '../types/football';

function statOrDash(val: number | null | undefined): string {
  return val === null || val === undefined ? '—' : String(val);
}

export function PlayerDetailPage() {
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const playerId = Number(id);
  const teamParam = Number(searchParams.get('team') || '') || undefined;
  const leagueParam = Number(searchParams.get('league') || '') || undefined;
  const seasonParam = Number(searchParams.get('season') || '') || undefined;

  const [payload, setPayload] = useState<PlayerDetailPayload | null>(null);
  const [source, setSource] = useState<DataSourceMode>('unavailable');
  const [notice, setNotice] = useState<string | undefined>();
  const [updatedAt, setUpdatedAt] = useState<string | undefined>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { user } = useAuth();
  const { isFavoritePlayer, toggleFavoritePlayer } = useFavorites();

  const loadPlayer = useCallback(async () => {
    if (!Number.isInteger(playerId) || playerId <= 0) {
      setError('Jugador no válido.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetchPlayerProfile(playerId, {
        teamId: teamParam,
        leagueId: leagueParam,
        season: seasonParam,
      });
      setPayload(res.data);
      setSource(res.source);
      setNotice(res.notice);
      setUpdatedAt(res.updatedAt);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo cargar la ficha del jugador.',
      );
    } finally {
      setLoading(false);
    }
  }, [playerId, teamParam, leagueParam, seasonParam]);

  useEffect(() => {
    void loadPlayer();
  }, [loadPlayer]);

  useEffect(() => {
    if (!payload?.player) return;
    recordQueryHistory(user?.uid, {
      type: 'player',
      title: payload.player.name,
      subtitle: `${payload.player.teamName} · ${payload.player.position}`,
      url: `/jugador/${payload.player.playerId}?team=${payload.player.teamId}&league=${payload.player.leagueId}&season=${payload.player.season}`,
    });
  }, [payload?.player?.playerId, user?.uid]);

  const handleSeasonChange = (nextSeason: number) => {
    const next = new URLSearchParams(searchParams);
    next.set('season', String(nextSeason));
    setSearchParams(next);
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-44 rounded-xl bg-[#0a1222] border border-[#1b2b4a] animate-pulse" />
        <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="h-20 rounded-xl bg-[#0a1222] border border-[#1b2b4a] animate-pulse"
            />
          ))}
        </div>
        <div className="h-64 rounded-xl bg-[#0a1222] border border-[#1b2b4a] animate-pulse" />
      </div>
    );
  }

  if (error || !payload) {
    return (
      <div className="space-y-4">
        <Link
          to="/jugadores"
          className="inline-flex items-center gap-2 text-xs font-semibold text-[#00a3ff] hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Volver a HYMKOORA Jugadores del Mundo</span>
        </Link>
        <div className="p-6 rounded-xl bg-[#0a1222] border border-red-500/35 text-sm text-red-300">
          {error ?? 'No se encontró ficha pública para este jugador.'}
        </div>
      </div>
    );
  }

  const {
    player,
    birthPlace,
    status,
    availableSeasons,
    competitionStats,
    careerHistory = [],
    recentMatches,
    relatedNews,
  } = payload;
  const fullDisplayName =
    player.firstName && player.lastName
      ? `${player.firstName} ${player.lastName}`
      : player.name;
  const followed = isFavoritePlayer(player.playerId);

  return (
    <div className="space-y-6">
      {/* Breadcrumb + Follow + Season Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
          <Link
            to="/jugadores"
            className="inline-flex items-center gap-1.5 text-[#00a3ff] hover:underline font-semibold"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Jugadores del Mundo</span>
          </Link>
          <span aria-hidden="true">/</span>
          {player.teamId > 0 && (
            <>
              <Link to={`/equipo/${player.teamId}`} className="hover:text-white transition-colors">
                {player.teamName}
              </Link>
              <span aria-hidden="true">/</span>
            </>
          )}
          <span className="text-white font-medium truncate">{player.name}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() =>
              toggleFavoritePlayer({
                id: player.playerId,
                name: fullDisplayName,
                teamName: player.teamName,
                photo: player.photo,
              })
            }
            className={`min-h-[38px] px-3.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
              followed
                ? 'bg-[#f5c451] border-[#f5c451] text-[#05080f]'
                : 'bg-[#0a1222] border-[#1d3054] text-slate-200 hover:border-[#f5c451] hover:text-[#f5c451]'
            }`}
          >
            <Star className={`w-3.5 h-3.5 ${followed ? 'fill-[#05080f] text-[#05080f]' : 'text-[#f5c451]'}`} />
            <span>{followed ? 'Siguiendo alertas' : 'Seguir jugador'}</span>
          </button>
          <label htmlFor="player-season-select" className="text-xs text-slate-400 whitespace-nowrap">
            Temporada:
          </label>
          <select
            id="player-season-select"
            value={player.season}
            onChange={(e) => handleSeasonChange(Number(e.target.value))}
            className="min-h-[38px] px-3 rounded-lg bg-[#0a1222] border border-[#1d3054] text-xs font-semibold text-white focus:outline-none focus:border-[#00a3ff]"
          >
            {availableSeasons.map((s) => (
              <option key={s.year} value={s.year}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Player Hero Bio Card */}
      <section className="rounded-2xl bg-gradient-to-br from-[#09152b] via-[#0a1222] to-[#05080f] border border-[#0066ff]/35 p-5 sm:p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5 min-w-0">
            <PlayerAvatar
              name={fullDisplayName}
              photo={player.photo}
              jerseyNumber={player.jerseyNumber}
              size="xl"
              className="!w-32 !h-40 sm:!w-40 sm:!h-48 border-[#0066ff]/50 shadow-lg shadow-[#0066ff]/10"
            />

            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-300">
                <span className="font-semibold text-[#00a3ff]">{player.position}</span>
                {player.jerseyNumber !== null && (
                  <>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span className="font-mono font-bold text-white tabular-nums">
                      Dorsal #{player.jerseyNumber}
                    </span>
                  </>
                )}
                {status && (
                  <>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span>{status}</span>
                  </>
                )}
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className="font-mono tabular-nums">Temp. {player.seasonLabel}</span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-display font-black text-white tracking-tight text-balance">
                {fullDisplayName}
              </h1>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-300">
                {player.nationality && (
                  <span className="inline-flex items-center gap-1.5">
                    {player.flagUrl ? (
                      <img
                        src={player.flagUrl}
                        alt={player.nationality}
                        referrerPolicy="no-referrer"
                        className="w-4 h-3 object-cover rounded-[2px]"
                      />
                    ) : (
                      <Flag className="w-3.5 h-3.5 text-[#00a3ff]" />
                    )}
                    <span>{player.nationality}</span>
                  </span>
                )}
                {player.age !== null && (
                  <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                    <User className="w-3.5 h-3.5 text-slate-400" />
                    <span>{player.age} años</span>
                  </span>
                )}
                {player.birthDate && (
                  <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    <span>{player.birthDate}</span>
                  </span>
                )}
                {birthPlace && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    <span>{birthPlace}</span>
                  </span>
                )}
                {player.height && (
                  <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                    <Ruler className="w-3.5 h-3.5 text-slate-400" />
                    <span>{player.height}</span>
                  </span>
                )}
                {player.weight && (
                  <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                    <Scale className="w-3.5 h-3.5 text-slate-400" />
                    <span>{player.weight}</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Club Crest Box */}
          {player.teamId > 0 && (
            <Link
              to={`/equipo/${player.teamId}`}
              className="flex items-center gap-3 p-3.5 rounded-xl bg-[#05080f] border border-[#1d3054] hover:border-[#00a3ff] transition-colors shrink-0 self-start md:self-center"
            >
              <TeamBadge
                name={player.teamName}
                shortCode={player.teamShortCode}
                logo={player.teamLogo ?? undefined}
                size="lg"
              />
              <div className="min-w-0">
                <div className="text-xs text-slate-400">Club actual</div>
                <div className="text-sm font-bold text-white truncate max-w-[180px]">
                  {player.teamName}
                </div>
                <div className="text-xs text-[#00a3ff] truncate max-w-[180px]">
                  {player.leagueName}
                </div>
              </div>
            </Link>
          )}
        </div>
      </section>

      <DataSourceNotice
        source={source}
        notice={notice}
        updatedAt={updatedAt}
        onRefresh={() => void loadPlayer()}
        refreshing={loading}
      />

      {/* Primary Season Stats Strip */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {[
          { label: 'Partidos', value: statOrDash(player.appearances), accent: false },
          { label: 'Minutos', value: statOrDash(player.minutes), accent: false },
          {
            label: player.positionGroup === 'Porteros' ? 'Paradas' : 'Goles',
            value:
              player.positionGroup === 'Porteros' && player.saves !== null && player.saves !== undefined
                ? statOrDash(player.saves)
                : statOrDash(player.goals),
            accent: true,
          },
          {
            label: player.positionGroup === 'Porteros' ? 'Porterías a 0' : 'Asistencias',
            value:
              player.positionGroup === 'Porteros' &&
              player.cleanSheets !== null &&
              player.cleanSheets !== undefined
                ? statOrDash(player.cleanSheets)
                : statOrDash(player.assists),
            accent: false,
          },
          { label: 'T. Amarillas', value: statOrDash(player.yellowCards), warn: true },
          { label: 'T. Rojas', value: statOrDash(player.redCards), danger: true },
        ].map((item) => (
          <div
            key={item.label}
            className="p-3.5 rounded-xl bg-[#0a1222] border border-[#1b2b4a]"
          >
            <div className="text-xs text-slate-400">{item.label}</div>
            <div
              className={`text-2xl font-mono font-bold tabular-nums mt-1 ${
                item.accent
                  ? 'text-[#00a3ff]'
                  : item.warn
                    ? 'text-amber-400'
                    : item.danger
                      ? 'text-red-400'
                      : 'text-white'
              }`}
            >
              {item.value}
            </div>
          </div>
        ))}
      </section>

      {/* Competition Breakdown */}
      <section className="rounded-xl bg-[#0a1222] border border-[#1b2b4a] overflow-hidden">
        <div className="px-4 py-3 border-b border-[#1b2b4a] flex items-center justify-between">
          <h2 className="text-sm font-display font-bold text-white">
            Estadísticas por competición
          </h2>
          <span className="text-xs text-slate-400 font-mono tabular-nums">
            Temporada {player.seasonLabel}
          </span>
        </div>

        {competitionStats.length === 0 ? (
          <div className="p-6 text-xs sm:text-sm text-slate-400">
            No hay desglose detallado por competición disponible para esta temporada en la API.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-[#1b2b4a] bg-[#060d1b] text-[11px] uppercase tracking-wider text-slate-400">
                  <th className="py-3 px-4">Competición</th>
                  <th className="py-3 px-3 text-right font-mono">PJ</th>
                  <th className="py-3 px-3 text-right font-mono text-[#00a3ff]">Goles</th>
                  <th className="py-3 px-3 text-right font-mono">Asist.</th>
                  <th className="py-3 px-3 text-right font-mono hidden sm:table-cell">Tiros</th>
                  <th className="py-3 px-3 text-right font-mono hidden sm:table-cell">A puerta</th>
                  <th className="py-3 px-4 text-right font-mono">TA / TR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#15223c]">
                {competitionStats.map((row, idx) => (
                  <tr key={`${row.competition}-${idx}`} className="hover:bg-[#0f1b33]/70">
                    <td className="py-3 px-4 font-semibold text-white">{row.competition}</td>
                    <td className="py-3 px-3 text-right font-mono text-slate-200 tabular-nums">
                      {statOrDash(row.appearances)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-bold text-[#00a3ff] tabular-nums">
                      {statOrDash(row.goals)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-white tabular-nums">
                      {statOrDash(row.assists)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-slate-300 tabular-nums hidden sm:table-cell">
                      {statOrDash(row.shots)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-slate-300 tabular-nums hidden sm:table-cell">
                      {statOrDash(row.shotsOnTarget)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      <span className="text-amber-400">{statOrDash(row.yellowCards)}</span>
                      <span className="text-slate-600 mx-1">/</span>
                      <span className="text-red-400">{statOrDash(row.redCards)}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Trayectoria deportiva */}
      <section className="rounded-xl bg-[#0a1222] border border-[#1b2b4a] overflow-hidden">
        <div className="px-4 py-3 border-b border-[#1b2b4a] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-[#00a3ff]" />
            <h2 className="text-sm font-display font-bold text-white">
              Trayectoria deportiva
            </h2>
          </div>
          {careerHistory.length > 0 && (
            <span className="text-xs text-slate-400 font-mono tabular-nums">
              {careerHistory.length} equipos y selecciones
            </span>
          )}
        </div>

        {careerHistory.length === 0 ? (
          <div className="p-6 text-xs sm:text-sm text-slate-400">
            Datos no disponibles para el historial completo de clubes en esta consulta.
          </div>
        ) : (
          <div className="divide-y divide-[#15223c]">
            {careerHistory.map((entry, idx) => {
              const canLinkTeam = !entry.isNationalTeam && entry.teamId > 0;
              return (
                <div
                  key={`${entry.teamId}-${entry.teamName}-${idx}`}
                  className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#0f1b33]/50 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <TeamBadge
                      name={entry.teamName}
                      shortCode={entry.teamName.slice(0, 3).toUpperCase()}
                      logo={entry.teamLogo ?? undefined}
                      size="md"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        {canLinkTeam ? (
                          <Link
                            to={`/equipo/${entry.teamId}`}
                            className="text-sm font-bold text-white hover:text-[#00a3ff] transition-colors truncate"
                          >
                            {entry.teamName}
                          </Link>
                        ) : (
                          <span className="text-sm font-bold text-white truncate">
                            {entry.teamName}
                          </span>
                        )}
                        {entry.isNationalTeam && (
                          <span className="text-[11px] font-semibold text-[#00a3ff]">
                            · Selección nacional
                          </span>
                        )}
                      </div>
                      {entry.competitions.length > 0 && (
                        <p className="text-xs text-slate-400 truncate mt-0.5">
                          {entry.competitions.join(' · ')}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-4 text-xs font-mono tabular-nums shrink-0 pl-11 sm:pl-0">
                    <span className="text-white font-bold">{entry.yearsLabel}</span>
                    {entry.seasonsCount > 0 && (
                      <span className="text-slate-400">
                        {entry.seasonsCount}{' '}
                        {entry.seasonsCount === 1 ? 'temporada' : 'temporadas'}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Recent Matches + News */}
      {(recentMatches.length > 0 || relatedNews.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {recentMatches.length > 0 && (
            <section className="rounded-xl bg-[#0a1222] border border-[#1b2b4a] overflow-hidden">
              <div className="px-4 py-3 border-b border-[#1b2b4a]">
                <h2 className="text-sm font-display font-bold text-white">
                  Últimos partidos disputados
                </h2>
              </div>
              <div className="divide-y divide-[#15223c]">
                {recentMatches.map((m) => (
                  <div
                    key={m.id}
                    className="px-4 py-3 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-white truncate">
                        vs {m.opponent}
                      </div>
                      <div className="text-slate-400 truncate">
                        {m.competition}
                        {m.date ? ` · ${m.date}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 font-mono tabular-nums shrink-0">
                      <span className="text-slate-200 font-bold">{m.result}</span>
                      {m.goals !== null && m.goals > 0 && (
                        <span className="text-[#00a3ff] font-bold">{m.goals}G</span>
                      )}
                      {m.assists !== null && m.assists > 0 && (
                        <span className="text-white font-semibold">{m.assists}A</span>
                      )}
                      {m.yellowCards !== null && m.yellowCards > 0 && (
                        <span className="text-amber-400 font-bold">{m.yellowCards}TA</span>
                      )}
                      {m.redCards !== null && m.redCards > 0 && (
                        <span className="text-red-400 font-bold">{m.redCards}TR</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {relatedNews.length > 0 && (
            <section className="rounded-xl bg-[#0a1222] border border-[#1b2b4a] overflow-hidden">
              <div className="px-4 py-3 border-b border-[#1b2b4a] flex items-center gap-2">
                <Newspaper className="w-4 h-4 text-[#00a3ff]" />
                <h2 className="text-sm font-display font-bold text-white">
                  Actualidad del jugador
                </h2>
              </div>
              <div className="divide-y divide-[#15223c]">
                {relatedNews.map((item, idx) => (
                  <div key={idx} className="px-4 py-3 text-xs space-y-1">
                    {item.url ? (
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-white hover:text-[#00a3ff] transition-colors block"
                      >
                        {item.headline}
                      </a>
                    ) : (
                      <p className="font-semibold text-white">{item.headline}</p>
                    )}
                    {item.published && (
                      <div className="text-slate-400 font-mono">{item.published}</div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
