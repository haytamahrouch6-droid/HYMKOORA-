import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  Globe2,
  Layers,
  LayoutGrid,
  RotateCcw,
  Search,
  Shield,
  Star,
  Table2,
  Users,
} from 'lucide-react';
import { TeamBadge } from '../components/BrandLogo';
import { DataSourceNotice } from '../components/DataSourceNotice';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { useFavorites } from '../context/FavoritesContext';
import { fetchPlayersDirectory } from '../lib/api';
import type {
  DataSourceMode,
  League,
  PlayerPositionGroup,
  PlayersDirectoryPayload,
  SeasonOptionItem,
  TeamSummary,
  WorldPlayerItem,
} from '../types/football';

type PositionFilter = 'all' | PlayerPositionGroup;
type ViewMode = 'cards' | 'table';

const POSITION_GROUPS_ORDER: PlayerPositionGroup[] = [
  'Porteros',
  'Defensas',
  'Centrocampistas',
  'Delanteros',
];

const POSITION_TABS: Array<{ key: PositionFilter; label: string }> = [
  { key: 'all', label: 'Todos' },
  { key: 'Porteros', label: 'Porteros' },
  { key: 'Defensas', label: 'Defensas' },
  { key: 'Centrocampistas', label: 'Centrocampistas' },
  { key: 'Delanteros', label: 'Delanteros' },
];

const QUICK_COMPETITIONS: Array<{
  id: number | 'all';
  label: string;
  region?: 'europe' | 'south-america' | 'asia' | 'all';
}> = [
  { id: 'all', label: 'Todas', region: 'all' },
  { id: 140, label: 'LaLiga', region: 'europe' },
  { id: 39, label: 'Premier League', region: 'europe' },
  { id: 135, label: 'Serie A', region: 'europe' },
  { id: 78, label: 'Bundesliga', region: 'europe' },
  { id: 61, label: 'Ligue 1', region: 'europe' },
  { id: 2, label: 'Champions League', region: 'europe' },
  { id: 3, label: 'Europa League', region: 'europe' },
  { id: 71, label: 'Sudamérica · Brasileirão', region: 'south-america' },
  { id: 128, label: 'Sudamérica · Argentina', region: 'south-america' },
  { id: 13, label: 'Sudamérica · Libertadores', region: 'south-america' },
  { id: 307, label: 'Asia · Saudi Pro', region: 'asia' },
  { id: 98, label: 'Asia · J1 League', region: 'asia' },
];

function fmtStat(val: number | null | undefined): string {
  return val === null || val === undefined ? '—' : String(val);
}

function normalizeSearchText(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function playerProfileUrl(p: WorldPlayerItem): string {
  const qs = new URLSearchParams();
  if (p.teamId > 0) qs.set('team', String(p.teamId));
  if (p.leagueId > 0) qs.set('league', String(p.leagueId));
  if (p.season > 0) qs.set('season', String(p.season));
  return `/jugador/${p.playerId}?${qs.toString()}`;
}

function PlayerPortraitStage({
  player,
  followed,
  onToggleFollow,
}: {
  player: WorldPlayerItem;
  followed: boolean;
  onToggleFollow: () => void;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [player.photo]);

  return (
    <div className="relative h-48 sm:h-52 w-full overflow-hidden bg-gradient-to-b from-[#0c1d3d] via-[#071124] to-[#05080f] border-b border-[#162747]">
      {player.photo && !imgFailed ? (
        <img
          src={player.photo}
          alt={`Fotografía oficial de ${player.name}`}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover object-top transition-transform duration-200 group-hover:scale-[1.03] motion-reduce:transform-none"
        />
      ) : (
        <div
          className="w-full h-full flex items-end justify-center pt-5 select-none"
          aria-label={`Silueta de ${player.name}`}
        >
          <svg
            viewBox="0 0 120 120"
            className="w-32 h-32 text-[#1a3463]"
            fill="currentColor"
            aria-hidden="true"
          >
            <circle cx="60" cy="38" r="21" className="text-[#264b8a]" fill="currentColor" />
            <path
              d="M20 116c2-27 18-40 40-40s38 13 40 40H20z"
              className="text-[#162d54]"
              fill="currentColor"
            />
          </svg>
        </div>
      )}

      {/* Subtle bottom scrim for legibility over photos */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#05080f] via-[#05080f]/55 to-transparent"
        aria-hidden="true"
      />

      {/* Jersey number top-left */}
      {player.jerseyNumber !== null && (
        <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-[#05080f]/85 border border-[#0066ff]/50 font-mono text-xs font-black text-white tabular-nums">
          #{player.jerseyNumber}
        </span>
      )}

      {/* Follow alert star top-right */}
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onToggleFollow();
        }}
        aria-label={followed ? `Dejar de seguir a ${player.name}` : `Seguir alertas de ${player.name}`}
        title={followed ? 'Siguiendo alertas del jugador' : 'Seguir alertas del jugador'}
        className="absolute top-2.5 right-2.5 w-8 h-8 rounded-lg bg-[#05080f]/85 border border-[#1d3054] hover:border-[#f5c451] flex items-center justify-center transition-colors"
      >
        <Star
          className={`w-4 h-4 ${
            followed ? 'fill-[#f5c451] text-[#f5c451]' : 'text-slate-300 hover:text-[#f5c451]'
          }`}
        />
      </button>

      {/* Bottom overlay: club badge + position label */}
      <div className="absolute inset-x-3 bottom-2.5 flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-[#00a3ff] truncate">
          {player.position}
        </span>
        {player.age !== null && (
          <span className="font-mono text-[11px] font-semibold text-slate-200 tabular-nums shrink-0">
            {player.age} años
          </span>
        )}
      </div>
    </div>
  );
}

export function PlayersPage() {
  const [payload, setPayload] = useState<PlayersDirectoryPayload | null>(null);
  const [source, setSource] = useState<DataSourceMode>('unavailable');
  const [notice, setNotice] = useState<string | undefined>();
  const [updatedAt, setUpdatedAt] = useState<string | undefined>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { isFavoritePlayer, toggleFavoritePlayer } = useFavorites();

  const [leagueId, setLeagueId] = useState<number | 'all'>('all');
  const [teamId, setTeamId] = useState<number | null>(null);
  const [season, setSeason] = useState<number | undefined>(undefined);
  const [positionFilter, setPositionFilter] = useState<PositionFilter>('all');
  const [countryFilter, setCountryFilter] = useState<string>('all');
  const [searchInput, setSearchInput] = useState('');
  const [submittedSearch, setSubmittedSearch] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('cards');
  const [groupByLine, setGroupByLine] = useState<boolean>(false);

  const loadDirectory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchPlayersDirectory({
        leagueId,
        teamId,
        season,
        search: submittedSearch || undefined,
      });
      setPayload(res.data);
      setSource(res.source);
      setNotice(res.notice);
      setUpdatedAt(res.updatedAt);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudieron cargar los datos de jugadores.',
      );
    } finally {
      setLoading(false);
    }
  }, [leagueId, teamId, season, submittedSearch]);

  useEffect(() => {
    void loadDirectory();
  }, [loadDirectory]);

  const leagues: League[] = useMemo(() => payload?.leagues ?? [], [payload]);
  const allTeams: TeamSummary[] = useMemo(() => payload?.teams ?? [], [payload]);
  const availableSeasons: SeasonOptionItem[] = useMemo(
    () => payload?.availableSeasons ?? [],
    [payload],
  );

  const teamsInSelectedLeague = useMemo(() => {
    const base =
      leagueId === 'all'
        ? allTeams
        : allTeams.filter((t) => t.leagueId === leagueId);
    return [...base].sort((a, b) => a.name.localeCompare(b.name, 'es'));
  }, [allTeams, leagueId]);

  const featuredClubChips = useMemo(() => {
    const PRIORITY_IDS = [
      86, 83, 1068, 364, 382, 359, 132, 110, 160, 819, 2029, 16, 5, 929, 817, 7477,
    ];
    if (leagueId !== 'all') {
      return teamsInSelectedLeague.slice(0, 16);
    }
    const chosen: TeamSummary[] = [];
    const seen = new Set<number>();
    for (const id of PRIORITY_IDS) {
      const match = allTeams.find((t) => t.id === id);
      if (match && !seen.has(match.id)) {
        seen.add(match.id);
        chosen.push(match);
      }
    }
    for (const t of allTeams) {
      if (!seen.has(t.id)) {
        seen.add(t.id);
        chosen.push(t);
      }
      if (chosen.length >= 16) break;
    }
    return chosen;
  }, [allTeams, leagueId, teamsInSelectedLeague]);

  const availableCountries = useMemo(() => {
    const set = new Set<string>();
    for (const p of payload?.players ?? []) {
      if (p.nationality) set.add(p.nationality);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
  }, [payload]);

  const filteredPlayers = useMemo(() => {
    const raw = payload?.players ?? [];
    const q = normalizeSearchText(searchInput);
    return raw.filter((p) => {
      if (positionFilter !== 'all' && p.positionGroup !== positionFilter) return false;
      if (countryFilter !== 'all' && (p.nationality ?? '') !== countryFilter) return false;
      if (q) {
        const hay = normalizeSearchText(
          `${p.name} ${p.teamName} ${p.nationality ?? ''} ${p.country} ${p.leagueName} ${p.position}`,
        );
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [payload, positionFilter, countryFilter, searchInput]);

  const groupedSections = useMemo(() => {
    if (!groupByLine || positionFilter !== 'all') return null;
    return POSITION_GROUPS_ORDER.map((groupName) => ({
      groupName,
      players: filteredPlayers.filter((p) => p.positionGroup === groupName),
    })).filter((section) => section.players.length > 0);
  }, [filteredPlayers, groupByLine, positionFilter]);

  const selectClub = (nextTeamId: number | null) => {
    setTeamId(nextTeamId);
    setCountryFilter('all');
    if (nextTeamId !== null) {
      setGroupByLine(true);
    }
  };

  const selectCompetition = (nextLeagueId: number | 'all') => {
    setLeagueId(nextLeagueId);
    setTeamId(null);
    setCountryFilter('all');
    setGroupByLine(false);
  };

  const handleResetFilters = () => {
    setLeagueId('all');
    setTeamId(null);
    setSeason(undefined);
    setPositionFilter('all');
    setCountryFilter('all');
    setSearchInput('');
    setSubmittedSearch('');
    setGroupByLine(false);
  };

  const renderPlayerCard = (p: WorldPlayerItem) => {
    const followed = isFavoritePlayer(p.playerId);
    return (
      <Link
        key={`${p.id}-${p.teamId}-${p.season}`}
        to={playerProfileUrl(p)}
        className="group rounded-xl bg-[#0a1222] border border-[#1b2b4a] hover:border-[#00a3ff] overflow-hidden flex flex-col justify-between transition-colors"
      >
        <div>
          <PlayerPortraitStage
            player={p}
            followed={followed}
            onToggleFollow={() =>
              toggleFavoritePlayer({
                id: p.playerId,
                name: p.name,
                teamName: p.teamName,
                photo: p.photo,
              })
            }
          />

          <div className="p-4 space-y-2.5">
            <div className="space-y-1 min-w-0">
              <h2 className="text-base font-display font-bold text-white group-hover:text-[#00a3ff] transition-colors truncate">
                {p.name}
              </h2>

              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-300">
                {p.nationality ? (
                  <span className="inline-flex items-center gap-1.5 truncate max-w-[160px]">
                    {p.flagUrl && (
                      <img
                        src={p.flagUrl}
                        alt={p.nationality}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="w-4 h-2.5 object-cover rounded-[1px] shrink-0"
                      />
                    )}
                    <span className="truncate">{p.nationality}</span>
                  </span>
                ) : (
                  <span className="text-slate-500">Nacionalidad no disponible</span>
                )}
              </div>
            </div>

            <div className="pt-2.5 border-t border-[#15223c] flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <TeamBadge
                  name={p.teamName}
                  shortCode={p.teamShortCode}
                  logo={p.teamLogo ?? undefined}
                  size="sm"
                />
                <span className="font-semibold text-white truncate">{p.teamName}</span>
              </div>
              <span className="text-[11px] text-slate-400 truncate max-w-[105px] shrink-0">
                {p.leagueName}
              </span>
            </div>
          </div>
        </div>

        <div className="px-4 pb-3.5 pt-2.5 border-t border-[#15223c] grid grid-cols-4 gap-1.5 text-center bg-[#060d1c]/60">
          <div>
            <div className="text-[10px] text-slate-400">PJ</div>
            <div className="font-mono text-xs font-bold text-white tabular-nums">
              {fmtStat(p.appearances)}
            </div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400">Goles</div>
            <div className="font-mono text-xs font-bold text-[#00a3ff] tabular-nums">
              {fmtStat(p.goals)}
            </div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400">Asist.</div>
            <div className="font-mono text-xs font-bold text-white tabular-nums">
              {fmtStat(p.assists)}
            </div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400">TA/TR</div>
            <div className="font-mono text-xs font-bold tabular-nums">
              <span className="text-amber-400">{fmtStat(p.yellowCards)}</span>
              <span className="text-slate-600">/</span>
              <span className="text-red-400">{fmtStat(p.redCards)}</span>
            </div>
          </div>
        </div>
      </Link>
    );
  };

  const renderPlayersTable = (rows: WorldPlayerItem[]) => (
    <div className="rounded-xl bg-[#0a1222] border border-[#1b2b4a] overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs sm:text-sm">
          <thead>
            <tr className="border-b border-[#1b2b4a] bg-[#060d1b] text-[11px] uppercase tracking-wider text-slate-400">
              <th className="py-3 pl-4 pr-2 w-12 font-mono">#</th>
              <th className="py-3 px-3">Jugador</th>
              <th className="py-3 px-3">Posición</th>
              <th className="py-3 px-3 hidden md:table-cell">País / Edad</th>
              <th className="py-3 px-3">Equipo</th>
              <th className="py-3 px-3 text-right font-mono">PJ</th>
              <th className="py-3 px-3 text-right font-mono text-[#00a3ff]">Goles</th>
              <th className="py-3 px-3 text-right font-mono">Asist.</th>
              <th className="py-3 px-3 text-right font-mono">TA / TR</th>
              <th className="py-3 pl-2 pr-4 text-center">Seguir</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#15223c]">
            {rows.map((p) => {
              const followed = isFavoritePlayer(p.playerId);
              return (
                <tr
                  key={`${p.id}-${p.teamId}-${p.season}`}
                  className="hover:bg-[#0f1b33]/75 transition-colors"
                >
                  <td className="py-2.5 pl-4 pr-2 font-mono text-xs font-bold text-slate-400 tabular-nums">
                    {p.jerseyNumber ?? '—'}
                  </td>
                  <td className="py-2.5 px-3">
                    <Link
                      to={playerProfileUrl(p)}
                      className="inline-flex items-center gap-2.5 group"
                    >
                      <PlayerAvatar
                        name={p.name}
                        photo={p.photo}
                        jerseyNumber={p.jerseyNumber}
                        size="sm"
                      />
                      <span className="font-semibold text-white group-hover:text-[#00a3ff] transition-colors">
                        {p.name}
                      </span>
                    </Link>
                  </td>
                  <td className="py-2.5 px-3 text-xs text-slate-300">{p.position}</td>
                  <td className="py-2.5 px-3 text-xs text-slate-300 hidden md:table-cell">
                    <span>{p.nationality ?? '—'}</span>
                    {p.age !== null && (
                      <span className="text-slate-500 font-mono tabular-nums">
                        {' '}
                        · {p.age}
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-3">
                    <Link
                      to={`/equipo/${p.teamId}`}
                      className="inline-flex items-center gap-2 text-slate-200 hover:text-[#00a3ff] transition-colors"
                    >
                      <TeamBadge
                        name={p.teamName}
                        shortCode={p.teamShortCode}
                        logo={p.teamLogo ?? undefined}
                        size="sm"
                      />
                      <span className="truncate max-w-[140px]">{p.teamName}</span>
                    </Link>
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-slate-300 tabular-nums">
                    {fmtStat(p.appearances)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-bold text-[#00a3ff] tabular-nums">
                    {fmtStat(p.goals)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-semibold text-white tabular-nums">
                    {fmtStat(p.assists)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums">
                    <span className="text-amber-400">{fmtStat(p.yellowCards)}</span>
                    <span className="text-slate-600 mx-1">/</span>
                    <span className="text-red-400">{fmtStat(p.redCards)}</span>
                  </td>
                  <td className="py-2.5 pl-2 pr-4 text-center">
                    <button
                      type="button"
                      onClick={() =>
                        toggleFavoritePlayer({
                          id: p.playerId,
                          name: p.name,
                          teamName: p.teamName,
                          photo: p.photo,
                        })
                      }
                      aria-label={followed ? `Dejar de seguir a ${p.name}` : `Seguir alertas de ${p.name}`}
                      className="inline-flex items-center justify-center p-1.5 rounded-lg hover:bg-[#13223e]"
                    >
                      <Star
                        className={`w-4 h-4 ${
                          followed ? 'fill-[#f5c451] text-[#f5c451]' : 'text-slate-500 hover:text-[#f5c451]'
                        }`}
                      />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <div className="space-y-5">
      {/* HYMKOORA JUGADORES DEL MUNDO Hero Header */}
      <section className="rounded-2xl bg-gradient-to-br from-[#08152b] via-[#0a1222] to-[#05080f] border border-[#0066ff]/40 p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#00a3ff]">
              <Users className="w-4 h-4" />
              <span>Base de datos oficial · Temporada {payload?.seasonLabel ?? 'Actual'}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-display font-black text-white tracking-tight text-balance">
              HYMKOORA JUGADORES DEL MUNDO
            </h1>
            <p className="text-xs sm:text-sm font-bold tracking-wide text-[#00a3ff]">
              TODOS LOS EQUIPOS, TODOS LOS JUGADORES, TODO EL FÚTBOL MUNDIAL.
            </p>
            <p className="text-xs text-slate-300 max-w-2xl">
              Futbolistas de LaLiga, Premier League, Serie A, Bundesliga, Ligue 1, Champions, Europa League, Sudamérica, Asia y competiciones internacionales con fotografías oficiales, plantillas por línea y trayectoria deportiva.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto shrink-0">
            <Link
              to="/equipos"
              className="min-h-[40px] px-4 py-2 rounded-lg bg-[#05080f] hover:bg-[#101c33] border border-[#1d3054] text-xs font-semibold text-white inline-flex items-center gap-2 whitespace-nowrap transition-colors"
            >
              <Shield className="w-3.5 h-3.5 text-[#00a3ff]" />
              <span>Todos los equipos</span>
            </Link>
            <Link
              to="/estadisticas-mundiales"
              className="min-h-[40px] px-4 py-2 rounded-lg bg-[#0066ff] hover:bg-[#0052cc] text-xs font-bold text-white inline-flex items-center gap-2 whitespace-nowrap transition-colors"
            >
              <Award className="w-3.5 h-3.5" />
              <span>Líderes mundiales</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Quick Global Competitions Bar */}
      <section className="space-y-2">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <Globe2 className="w-3.5 h-3.5 text-[#00a3ff]" />
            <span>Ligas y competiciones del mundo</span>
          </span>
          <span className="font-mono tabular-nums text-white">
            {filteredPlayers.length} jugadores mostrados
          </span>
        </div>
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {QUICK_COMPETITIONS.map((comp) => {
            const active = leagueId === comp.id;
            return (
              <button
                key={String(comp.id)}
                type="button"
                onClick={() => selectCompetition(comp.id)}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-[#0066ff] border-[#00a3ff] text-white'
                    : 'bg-[#0a1222] border-[#1b2b4a] text-slate-300 hover:border-[#00a3ff]/60 hover:text-white'
                }`}
              >
                {comp.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Quick Club Selector Strip */}
      {featuredClubChips.length > 0 && (
        <section className="space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Explorar plantilla completa por club (agrupada por porteros, defensas, centrocampistas y delanteros)</span>
          </div>
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => selectClub(null)}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                teamId === null
                  ? 'bg-[#0066ff] border-[#00a3ff] text-white'
                  : 'bg-[#0a1222] border-[#1b2b4a] text-slate-300 hover:text-white'
              }`}
            >
              Destacados mundiales
            </button>
            {featuredClubChips.map((club) => {
              const active = teamId === club.id;
              return (
                <button
                  key={club.id}
                  type="button"
                  onClick={() => selectClub(active ? null : club.id)}
                  className={`min-h-[40px] px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-[#0066ff] border-[#00a3ff] text-white'
                      : 'bg-[#0a1222] border-[#1b2b4a] text-slate-200 hover:border-[#00a3ff]/60'
                  }`}
                >
                  <TeamBadge
                    name={club.name}
                    shortCode={club.shortCode}
                    logo={club.logo}
                    primaryColor={club.primaryColor}
                    size="sm"
                  />
                  <span>{club.name}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Search, Position, Competition, Team, Country, Season Controls */}
      <section className="rounded-xl bg-[#0a1222] border border-[#1b2b4a] p-4 space-y-3.5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Search Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setSubmittedSearch(searchInput.trim());
            }}
            className="flex items-center gap-2 flex-1"
          >
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Buscar jugador en todo el mundo por nombre, equipo, país o liga..."
                className="w-full min-h-[40px] pl-9 pr-3 rounded-lg bg-[#05080f] border border-[#1d3054] text-xs sm:text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00a3ff]"
              />
            </div>
            <button
              type="submit"
              className="min-h-[40px] px-4 rounded-lg bg-[#0066ff] hover:bg-[#0052cc] text-xs font-bold text-white whitespace-nowrap shrink-0 transition-colors"
            >
              Buscar
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
            {/* Group by Position Toggle */}
            <button
              type="button"
              onClick={() => setGroupByLine((prev) => !prev)}
              disabled={positionFilter !== 'all'}
              title={
                positionFilter !== 'all'
                  ? 'Selecciona "Todos" en demarcación para agrupar la plantilla por líneas'
                  : 'Separar por porteros, defensas, centrocampistas y delanteros'
              }
              className={`min-h-[40px] px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors disabled:opacity-45 ${
                groupByLine && positionFilter === 'all'
                  ? 'bg-[#0066ff] border-[#00a3ff] text-white'
                  : 'bg-[#05080f] border-[#1d3054] text-slate-300 hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Por líneas</span>
            </button>

            {/* View Mode Toggle */}
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#05080f] border border-[#1d3054]">
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`min-h-[34px] px-3 py-1 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${
                  viewMode === 'cards'
                    ? 'bg-[#0066ff] text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Tarjetas</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`min-h-[34px] px-3 py-1 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${
                  viewMode === 'table'
                    ? 'bg-[#0066ff] text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Table2 className="w-3.5 h-3.5" />
                <span>Tabla</span>
              </button>
            </div>
          </div>
        </div>

        {/* Position Segmented Filter */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {POSITION_TABS.map((pos) => (
            <button
              key={pos.key}
              type="button"
              onClick={() => setPositionFilter(pos.key)}
              className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                positionFilter === pos.key
                  ? 'bg-[#0066ff] text-white'
                  : 'bg-[#05080f] border border-[#1d3054] text-slate-300 hover:text-white'
              }`}
            >
              {pos.label}
            </button>
          ))}
        </div>

        {/* Competition, Club, Country, Historical Season Dropdowns */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <select
            aria-label="Filtrar por competición"
            value={leagueId}
            onChange={(e) => {
              const val = e.target.value;
              selectCompetition(val === 'all' ? 'all' : Number(val));
            }}
            className="min-h-[40px] px-3 rounded-lg bg-[#05080f] border border-[#1d3054] text-xs font-medium text-white focus:outline-none focus:border-[#00a3ff]"
          >
            <option value="all">Todas las competiciones ({leagues.length})</option>
            {leagues.map((lg) => (
              <option key={lg.id} value={lg.id}>
                {lg.name} ({lg.country})
              </option>
            ))}
          </select>

          <select
            aria-label="Seleccionar plantilla de equipo"
            value={teamId ?? 'all'}
            onChange={(e) => {
              const val = e.target.value;
              selectClub(val === 'all' ? null : Number(val));
            }}
            className="min-h-[40px] px-3 rounded-lg bg-[#05080f] border border-[#1d3054] text-xs font-medium text-white focus:outline-none focus:border-[#00a3ff]"
          >
            <option value="all">Todos los equipos ({teamsInSelectedLeague.length})</option>
            {teamsInSelectedLeague.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} ({t.leagueName})
              </option>
            ))}
          </select>

          <select
            aria-label="Filtrar por nacionalidad"
            value={countryFilter}
            onChange={(e) => setCountryFilter(e.target.value)}
            className="min-h-[40px] px-3 rounded-lg bg-[#05080f] border border-[#1d3054] text-xs font-medium text-white focus:outline-none focus:border-[#00a3ff]"
          >
            <option value="all">Todos los países ({availableCountries.length})</option>
            {availableCountries.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Temporada e historial"
            value={season ?? payload?.season ?? ''}
            onChange={(e) => {
              const val = Number(e.target.value);
              setSeason(Number.isInteger(val) && val > 0 ? val : undefined);
            }}
            className="min-h-[40px] px-3 rounded-lg bg-[#05080f] border border-[#1d3054] text-xs font-medium text-white focus:outline-none focus:border-[#00a3ff]"
          >
            {availableSeasons.map((s) => (
              <option key={s.year} value={s.year}>
                Temporada {s.label}
              </option>
            ))}
          </select>
        </div>
      </section>

      <DataSourceNotice
        source={source}
        notice={notice}
        updatedAt={updatedAt}
        onRefresh={() => void loadDirectory()}
        refreshing={loading}
      />

      {/* Loading / Error / Empty / Results */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
            <div
              key={n}
              className="h-80 rounded-xl bg-[#0a1222] border border-[#1b2b4a] animate-pulse"
            />
          ))}
        </div>
      ) : error ? (
        <div className="p-6 rounded-xl bg-[#0a1222] border border-red-500/35 text-sm text-red-300 space-y-3">
          <p>{error}</p>
          <button
            type="button"
            onClick={() => void loadDirectory()}
            className="px-4 py-2 rounded-lg bg-[#0066ff] text-white text-xs font-bold"
          >
            Reintentar
          </button>
        </div>
      ) : filteredPlayers.length === 0 ? (
        <div className="p-8 rounded-xl bg-[#0a1222] border border-[#1b2b4a] text-center space-y-3">
          <p className="text-sm font-bold text-white">
            No se encontraron jugadores con los filtros seleccionados
          </p>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            HYMKOORA solo muestra futbolistas y estadísticas reales disponibles en la API oficial para la temporada elegida.
          </p>
          <button
            type="button"
            onClick={handleResetFilters}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0066ff] hover:bg-[#0052cc] text-white text-xs font-bold"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restablecer filtros</span>
          </button>
        </div>
      ) : groupedSections ? (
        <div className="space-y-6">
          {groupedSections.map((section) => (
            <section key={section.groupName} className="space-y-3">
              <div className="flex items-center justify-between px-4 py-2.5 rounded-xl bg-[#08152b] border border-[#0066ff]/35">
                <h2 className="text-sm sm:text-base font-display font-bold text-white tracking-tight">
                  {section.groupName}
                </h2>
                <span className="font-mono text-xs font-bold text-[#00a3ff] tabular-nums">
                  {section.players.length} futbolistas
                </span>
              </div>

              {viewMode === 'cards' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {section.players.map((p) => renderPlayerCard(p))}
                </div>
              ) : (
                renderPlayersTable(section.players)
              )}
            </section>
          ))}
        </div>
      ) : viewMode === 'cards' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredPlayers.map((p) => renderPlayerCard(p))}
        </div>
      ) : (
        renderPlayersTable(filteredPlayers)
      )}
    </div>
  );
}
