import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronRight,
  Eye,
  Film,
  Globe2,
  Search,
  Shield,
  Star,
  Trophy,
  X,
} from 'lucide-react';
import { TeamBadge } from '../components/BrandLogo';
import { DataSourceNotice } from '../components/DataSourceNotice';
import { useFavorites } from '../context/FavoritesContext';
import { fetchAllTeams } from '../lib/api';
import { HYMKOORA_AI_PHOTOS } from '../lib/editorialImages';
import { getCountryFlag } from '../lib/flags';
import type { DataSourceMode, TeamSummary } from '../types/football';

type TeamCategoryFilter = 'all' | 'top5' | 'continental' | 'world-leagues' | 'nations' | 'favorites';

const TOP5_LEAGUE_IDS = new Set([140, 39, 135, 78, 61]);
const CONTINENTAL_LEAGUE_IDS = new Set([2, 3, 848, 13, 11]);
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

function TeamLogoCard({
  team,
  compact = false,
  onInspect,
}: {
  team: TeamSummary;
  compact?: boolean;
  onInspect: (team: TeamSummary) => void;
}) {
  const { isFavoriteTeam, toggleFavoriteTeam } = useFavorites();
  const fav = isFavoriteTeam(team.id);
  const accent = team.primaryColor || '#0066ff';

  if (compact) {
    return (
      <div className="relative group rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] hover:border-[#00a3ff]/70 p-3 flex flex-col items-center text-center gap-2 transition-colors overflow-hidden">
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-[2px] opacity-80"
          style={{ backgroundColor: accent }}
        />
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-16 opacity-20 group-hover:opacity-35 transition-opacity"
          style={{
            background: `radial-gradient(circle at 50% 0%, ${accent}, transparent 75%)`,
          }}
        />

        <div className="absolute top-2 left-2 right-2 z-10 flex items-center justify-between">
          <button
            type="button"
            onClick={() => onInspect(team)}
            className="min-h-[26px] min-w-[26px] flex items-center justify-center rounded text-slate-400 hover:text-white bg-[#05080f]/80"
            aria-label={`Ampliar escudo de ${team.name}`}
            title="Ver escudo en grande"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => toggleFavoriteTeam(team.id)}
            className="min-h-[26px] min-w-[26px] flex items-center justify-center rounded text-slate-400 hover:text-[#f5c451] bg-[#05080f]/80"
            aria-label={fav ? `Quitar ${team.name} de favoritos` : `Seguir a ${team.name}`}
          >
            <Star className={`w-3.5 h-3.5 ${fav ? 'text-[#f5c451] fill-[#f5c451]' : ''}`} />
          </button>
        </div>

        <Link
          to={`/equipo/${team.id}`}
          className="relative z-0 flex flex-col items-center gap-2 w-full pt-4"
        >
          <div className="w-16 h-16 rounded-2xl bg-[#05080f] border border-[#1d2c4a] flex items-center justify-center p-2 group-hover:border-[#00a3ff]/60 group-hover:scale-105 transition-transform">
            <TeamBadge
              name={team.name}
              shortCode={team.shortCode}
              logo={team.logo}
              primaryColor={team.primaryColor}
              size="lg"
            />
          </div>
          <div className="w-full min-w-0">
            <div className="text-xs font-semibold text-white truncate group-hover:text-[#00a3ff] transition-colors">
              {team.name}
            </div>
            <div className="text-[10px] font-mono text-slate-400 truncate mt-0.5">
              {getCountryFlag(team.country)} {team.shortCode} · {team.leagueName}
            </div>
          </div>
        </Link>
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden flex flex-col justify-between gap-2.5 p-3.5 rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] hover:border-[#00a3ff]/60 transition-colors">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[2px] opacity-80"
        style={{ backgroundColor: accent }}
      />
      <div className="flex items-center justify-between gap-3">
        <Link to={`/equipo/${team.id}`} className="flex items-center gap-3 min-w-0 flex-1 group">
          <div className="w-12 h-12 rounded-xl bg-[#05080f] border border-[#1d2c4a] flex items-center justify-center p-1.5 shrink-0 group-hover:scale-105 transition-transform">
            <TeamBadge
              name={team.name}
              shortCode={team.shortCode}
              logo={team.logo}
              primaryColor={team.primaryColor}
              size="md"
            />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-white truncate group-hover:text-[#00a3ff] transition-colors">
              {team.name}
            </div>
            <div className="text-[11px] text-slate-400 truncate">
              <span className="font-mono text-slate-300">{team.shortCode}</span>
              <span> · {getCountryFlag(team.country)} {team.country}</span>
            </div>
          </div>
        </Link>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onInspect(team)}
            className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-md text-slate-400 hover:text-white"
            aria-label={`Ampliar escudo de ${team.name}`}
            title="Ver escudo en grande"
          >
            <Eye className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => toggleFavoriteTeam(team.id)}
            className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-md text-slate-500 hover:text-[#f5c451]"
            aria-label={fav ? `Quitar ${team.name} de favoritos` : `Seguir a ${team.name}`}
            title={fav ? 'En favoritos' : 'Seguir equipo'}
          >
            <Star className={`w-4 h-4 ${fav ? 'text-[#f5c451] fill-[#f5c451]' : ''}`} />
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#1d2c4a]/80 text-[11px]">
        <Link
          to={`/equipo/${team.id}`}
          className="text-slate-300 hover:text-[#00a3ff] font-medium truncate"
        >
          Ficha y partidos
        </Link>
        <Link
          to={`/liga/${team.leagueId}`}
          className="inline-flex items-center gap-1 text-[#f5c451] hover:underline font-medium shrink-0 max-w-[55%] truncate"
        >
          <Trophy className="w-3 h-3 shrink-0" />
          <span className="truncate">{team.leagueName}</span>
        </Link>
      </div>
    </div>
  );
}

export function TeamsDirectoryPage() {
  const [teams, setTeams] = useState<TeamSummary[]>([]);
  const [source, setSource] = useState<DataSourceMode>('unavailable');
  const [notice, setNotice] = useState<string | undefined>();
  const [updatedAt, setUpdatedAt] = useState<string | undefined>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<TeamCategoryFilter>('all');
  const [selectedLeague, setSelectedLeague] = useState<string>('all');
  const [selectedLetter, setSelectedLetter] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'crests' | 'grouped'>('crests');
  const [inspectedTeam, setInspectedTeam] = useState<TeamSummary | null>(null);

  const { favoriteTeamIds, isFavoriteTeam, toggleFavoriteTeam } = useFavorites();

  const loadTeams = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAllTeams();
      setTeams(res.data);
      setSource(res.source);
      setNotice(res.notice);
      setUpdatedAt(res.updatedAt);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron cargar los equipos.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTeams();
  }, [loadTeams]);

  const leagueOptions = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of teams) {
      map.set(t.leagueName, (map.get(t.leagueName) ?? 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0], 'es'));
  }, [teams]);

  const counts = useMemo(() => {
    return {
      all: teams.length,
      top5: teams.filter((t) => TOP5_LEAGUE_IDS.has(t.leagueId)).length,
      continental: teams.filter((t) => CONTINENTAL_LEAGUE_IDS.has(t.leagueId)).length,
      worldLeagues: teams.filter(
        (t) =>
          !TOP5_LEAGUE_IDS.has(t.leagueId) &&
          !CONTINENTAL_LEAGUE_IDS.has(t.leagueId) &&
          !t.leagueName.startsWith('Selecciones'),
      ).length,
      nations: teams.filter((t) => t.leagueName.startsWith('Selecciones')).length,
      favorites: teams.filter((t) => favoriteTeamIds.includes(t.id)).length,
    };
  }, [teams, favoriteTeamIds]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return teams.filter((t) => {
      if (category === 'top5' && !TOP5_LEAGUE_IDS.has(t.leagueId)) return false;
      if (category === 'continental' && !CONTINENTAL_LEAGUE_IDS.has(t.leagueId)) return false;
      if (
        category === 'world-leagues' &&
        (TOP5_LEAGUE_IDS.has(t.leagueId) ||
          CONTINENTAL_LEAGUE_IDS.has(t.leagueId) ||
          t.leagueName.startsWith('Selecciones'))
      ) {
        return false;
      }
      if (category === 'nations' && !t.leagueName.startsWith('Selecciones')) return false;
      if (category === 'favorites' && !favoriteTeamIds.includes(t.id)) return false;

      if (selectedLeague !== 'all' && t.leagueName !== selectedLeague) return false;
      if (
        selectedLetter !== 'all' &&
        !t.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().startsWith(selectedLetter)
      ) {
        return false;
      }

      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.shortCode.toLowerCase().includes(q) ||
        t.leagueName.toLowerCase().includes(q) ||
        t.country.toLowerCase().includes(q)
      );
    });
  }, [teams, category, selectedLeague, selectedLetter, query, favoriteTeamIds]);

  const groupedByLeague = useMemo(() => {
    const map = new Map<string, { leagueId: number; leagueName: string; items: TeamSummary[] }>();
    for (const t of filtered) {
      const existing = map.get(t.leagueName);
      if (existing) {
        existing.items.push(t);
      } else {
        map.set(t.leagueName, { leagueId: t.leagueId, leagueName: t.leagueName, items: [t] });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.leagueName.localeCompare(b.leagueName, 'es'));
  }, [filtered]);

  const withLogosCount = useMemo(() => teams.filter((t) => Boolean(t.logo)).length, [teams]);

  return (
    <div className="space-y-5">
      {/* Equipos y Estadios AI Banner */}
      <section className="hym-electric-surface relative overflow-hidden rounded-2xl border border-[#00a3ff]/40 bg-[#05080f] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <img
          src={HYMKOORA_AI_PHOTOS.teams}
          alt="Equipos y estadios oficiales en HYMKOORA"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-40 pointer-events-none select-none"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#05080f]/95 via-[#05080f]/80 to-[#002b73]/75 pointer-events-none"
        />

        <div className="relative z-10">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#00a3ff]">
            <Shield className="w-4 h-4" />
            <span>
              Clubes y Selecciones Oficiales · <span className="font-mono tabular-nums">{withLogosCount}</span> escudos HD cargados
            </span>
          </div>
          <h1 className="text-2xl font-display font-extrabold text-white mt-1">
            Todos los equipos y escudos ({teams.length || '...'})
          </h1>
          <p className="text-xs sm:text-sm text-slate-200 mt-1">
            Escudos oficiales de todas las ligas del mundo, competiciones continentales y selecciones FIFA con vista ampliada al instante.
          </p>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-2 shrink-0">
          <Link
            to="/video"
            className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#05080f]/85 border border-[#00a3ff]/40 hover:border-[#00a3ff] text-white font-medium text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Film className="w-3.5 h-3.5 text-[#f5c451]" />
            <span>HYMKOORA TV</span>
          </Link>
          <Link
            to="/paises"
            className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#05080f]/85 border border-[#00a3ff]/40 hover:border-[#00a3ff] text-slate-100 hover:text-white font-medium text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Globe2 className="w-3.5 h-3.5 text-[#00a3ff]" />
            <span>Países del mundo</span>
          </Link>
          <Link
            to="/competiciones"
            className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] text-white font-bold text-xs inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <span>Competiciones</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </section>

      <DataSourceNotice
        source={source}
        notice={notice}
        updatedAt={updatedAt}
        onRefresh={loadTeams}
        refreshing={loading}
      />

      {/* Search & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar equipo, escudo, liga o país..."
              className="w-full min-h-[40px] pl-9 pr-3 rounded-[9px] bg-[#0a1222] border border-[#1d2c4a] text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#00a3ff]"
            />
          </div>

          <select
            value={selectedLeague}
            onChange={(e) => setSelectedLeague(e.target.value)}
            aria-label="Filtrar por competición"
            className="min-h-[40px] px-3 rounded-[9px] bg-[#0a1222] border border-[#1d2c4a] text-xs sm:text-sm text-white focus:outline-none focus:border-[#00a3ff]"
          >
            <option value="all">Todas las ligas y selecciones ({teams.length})</option>
            {leagueOptions.map(([name, count]) => (
              <option key={name} value={name}>
                {name} ({count})
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setViewMode('crests')}
            className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
              viewMode === 'crests'
                ? 'bg-[#0066ff] text-white border-[#00a3ff] font-semibold'
                : 'bg-[#0a1222] border-[#1d2c4a] text-slate-300 hover:text-white'
            }`}
          >
            Mosaico de escudos
          </button>
          <button
            type="button"
            onClick={() => setViewMode('grouped')}
            className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
              viewMode === 'grouped'
                ? 'bg-[#0066ff] text-white border-[#00a3ff] font-semibold'
                : 'bg-[#0a1222] border-[#1d2c4a] text-slate-300 hover:text-white'
            }`}
          >
            Por competición
          </button>
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(
          [
            ['all', `Todos (${counts.all})`],
            ['top5', `Top 5 Ligas (${counts.top5})`],
            ['continental', `Champions y Copas (${counts.continental})`],
            ['world-leagues', `Ligas del Mundo (${counts.worldLeagues})`],
            ['nations', `Selecciones FIFA (${counts.nations})`],
            ['favorites', `Mis favoritos (${counts.favorites})`],
          ] as [TeamCategoryFilter, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setCategory(id)}
            className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
              category === id
                ? 'bg-[#0066ff] text-white border-[#00a3ff] font-semibold'
                : 'bg-[#0a1222] border-[#1d2c4a] text-slate-300 hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* A-Z Quick Jump Strip */}
      <div className="flex items-center gap-1 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setSelectedLetter('all')}
          className={`min-h-[30px] px-2.5 rounded-md text-[11px] font-mono font-semibold shrink-0 border transition-colors ${
            selectedLetter === 'all'
              ? 'bg-[#0066ff] border-[#00a3ff] text-white'
              : 'bg-[#0a1222] border-[#1d2c4a] text-slate-400 hover:text-white'
          }`}
        >
          A-Z
        </button>
        {ALPHABET.map((letter) => (
          <button
            key={letter}
            type="button"
            onClick={() => setSelectedLetter(letter)}
            className={`min-h-[30px] min-w-[28px] px-1.5 rounded-md text-[11px] font-mono font-semibold shrink-0 border transition-colors ${
              selectedLetter === letter
                ? 'bg-[#0066ff] border-[#00a3ff] text-white'
                : 'bg-[#0a1222] border-[#1d2c4a] text-slate-400 hover:text-white'
            }`}
          >
            {letter}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
          {Array.from({ length: 12 }).map((_, i) => (
            <div
              key={i}
              className="h-32 rounded-[13px] bg-[#141e30] border border-[#29374c] animate-pulse"
            />
          ))}
        </div>
      ) : error ? (
        <div className="p-6 rounded-[13px] bg-[#141e30] border border-red-500/30 text-sm text-red-300">
          {error}
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-8 rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] text-center space-y-2">
          <p className="text-sm font-medium text-white">No hay equipos que coincidan con los filtros</p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setCategory('all');
              setSelectedLeague('all');
              setSelectedLetter('all');
            }}
            className="text-xs text-[#00a3ff] hover:underline"
          >
            Mostrar todos los equipos ({teams.length})
          </button>
        </div>
      ) : viewMode === 'crests' ? (
        <div className="space-y-3">
          <div className="text-xs text-slate-400">
            Mostrando <strong className="text-white font-mono tabular-nums">{filtered.length}</strong> escudos oficiales
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
            {filtered.map((team) => (
              <TeamLogoCard key={team.id} team={team} compact onInspect={setInspectedTeam} />
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-7">
          {groupedByLeague.map((group) => (
            <section key={group.leagueName} className="space-y-3">
              <div className="flex items-center justify-between border-b border-[#1d2c4a] pb-2">
                <Link
                  to={`/liga/${group.leagueId}`}
                  className="text-sm font-semibold text-white hover:text-[#00a3ff] transition-colors"
                >
                  {group.leagueName}
                </Link>
                <span className="text-xs font-mono text-slate-400 tabular-nums">
                  {group.items.length} equipos
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                {group.items.map((team) => (
                  <TeamLogoCard key={team.id} team={team} onInspect={setInspectedTeam} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Crest Studio Spotlight Modal */}
      {inspectedTeam && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          onClick={() => setInspectedTeam(null)}
          role="dialog"
          aria-modal="true"
          aria-label={`Escudo oficial de ${inspectedTeam.name}`}
        >
          <div
            className="relative w-full max-w-sm rounded-2xl bg-[#0a1222] border border-[#1d2c4a] shadow-2xl overflow-hidden p-6 text-center space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="pointer-events-none absolute inset-x-0 top-0 h-32 opacity-30"
              style={{
                background: `radial-gradient(circle at 50% 0%, ${
                  inspectedTeam.primaryColor || '#0066ff'
                }, transparent 75%)`,
              }}
            />
            <button
              type="button"
              onClick={() => setInspectedTeam(null)}
              className="absolute top-3 right-3 z-10 min-h-[34px] min-w-[34px] rounded-lg bg-[#05080f] hover:bg-[#101c33] text-slate-300 hover:text-white flex items-center justify-center"
              aria-label="Cerrar vista de escudo"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="relative z-10 mx-auto w-28 h-28 rounded-3xl bg-[#05080f] border border-[#1d2c4a] p-4 flex items-center justify-center shadow-xl">
              {inspectedTeam.logo ? (
                <img
                  src={inspectedTeam.logo}
                  alt={inspectedTeam.name}
                  referrerPolicy="no-referrer"
                  className="w-20 h-20 object-contain"
                />
              ) : (
                <TeamBadge
                  name={inspectedTeam.name}
                  shortCode={inspectedTeam.shortCode}
                  primaryColor={inspectedTeam.primaryColor}
                  size="lg"
                />
              )}
            </div>

            <div className="relative z-10 space-y-1">
              <h3 className="text-lg font-display font-bold text-white">
                {inspectedTeam.name}
              </h3>
              <p className="text-xs text-slate-400">
                <span className="font-mono text-[#f5c451]">{inspectedTeam.shortCode}</span>
                <span aria-hidden="true"> · </span>
                <span>{getCountryFlag(inspectedTeam.country)} {inspectedTeam.country}</span>
                <span aria-hidden="true"> · </span>
                <span>{inspectedTeam.leagueName}</span>
              </p>
            </div>

            <div className="relative z-10 flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => toggleFavoriteTeam(inspectedTeam.id)}
                className="flex-1 min-h-[40px] px-3 rounded-lg bg-[#05080f] hover:bg-[#101c33] border border-[#1d2c4a] text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5"
              >
                <Star
                  className={`w-3.5 h-3.5 ${
                    isFavoriteTeam(inspectedTeam.id)
                      ? 'text-[#f5c451] fill-[#f5c451]'
                      : 'text-slate-400'
                  }`}
                />
                <span>{isFavoriteTeam(inspectedTeam.id) ? 'Siguiendo' : 'Seguir equipo'}</span>
              </button>
              <Link
                to={`/equipo/${inspectedTeam.id}`}
                onClick={() => setInspectedTeam(null)}
                className="flex-1 min-h-[40px] px-3 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] text-white text-xs font-bold inline-flex items-center justify-center gap-1 transition-colors"
              >
                <span>Ver ficha</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
