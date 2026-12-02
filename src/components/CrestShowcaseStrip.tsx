import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Search, Shield, Star } from 'lucide-react';
import { useFavorites } from '../context/FavoritesContext';
import { fetchAllTeams } from '../lib/api';
import { getCountryFlag } from '../lib/flags';
import type { TeamSummary } from '../types/football';
import { TeamBadge } from './BrandLogo';

type StripFilter = 'all' | 'top5' | 'continental' | 'nations';

const TOP5_IDS = new Set([140, 39, 135, 78, 61]);
const CONTINENTAL_IDS = new Set([2, 3, 848, 13, 11]);

export function CrestShowcaseStrip() {
  const [teams, setTeams] = useState<TeamSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<StripFilter>('all');
  const [query, setQuery] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(24);
  const { isFavoriteTeam, toggleFavoriteTeam } = useFavorites();

  useEffect(() => {
    let cancelled = false;
    fetchAllTeams()
      .then((res) => {
        if (!cancelled) setTeams(res.data);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return teams.filter((t) => {
      if (filter === 'top5' && !TOP5_IDS.has(t.leagueId)) return false;
      if (filter === 'continental' && !CONTINENTAL_IDS.has(t.leagueId)) return false;
      if (filter === 'nations' && !t.leagueName.startsWith('Selecciones')) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.shortCode.toLowerCase().includes(q) ||
        t.country.toLowerCase().includes(q) ||
        t.leagueName.toLowerCase().includes(q)
      );
    });
  }, [teams, filter, query]);

  const shown = filtered.slice(0, visibleLimit);

  return (
    <section
      aria-label="Escudos y equipos del mundo"
      className="rounded-xl bg-[#0a1222] border border-[#1d2c4a] p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#00a3ff]">
            <Shield className="w-4 h-4" />
            <span>Galería oficial · <span className="font-mono tabular-nums">{teams.length}</span> escudos y equipos</span>
          </div>
          <h2 className="text-base sm:text-lg font-display font-bold text-white mt-0.5">
            Todos los escudos y equipos del mundo
          </h2>
        </div>

        <Link
          to="/equipos"
          className="min-h-[38px] px-3.5 py-2 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 w-fit"
        >
          <span>Ver directorio completo ({teams.length})</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {(
            [
              ['all', 'Todos'],
              ['top5', 'Top 5 Ligas'],
              ['continental', 'Champions y Copas'],
              ['nations', 'Selecciones FIFA'],
            ] as [StripFilter, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setFilter(id);
                setVisibleLimit(24);
              }}
              className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                filter === id
                  ? 'bg-[#0066ff] text-white font-semibold'
                  : 'bg-[#05080f] border border-[#1d2c4a] text-slate-300 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setVisibleLimit(24);
            }}
            placeholder="Buscar escudo, club o país..."
            className="w-full min-h-[36px] pl-9 pr-3 rounded-[9px] bg-[#05080f] border border-[#1d2c4a] text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-[#00a3ff]"
          />
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-8 gap-2.5">
          {Array.from({ length: 16 }).map((_, i) => (
            <div
              key={i}
              className="h-24 rounded-xl bg-[#141e30] border border-[#29374c] animate-pulse"
            />
          ))}
        </div>
      ) : shown.length === 0 ? (
        <div className="p-6 rounded-xl bg-[#141e30] border border-[#29374c] text-center text-xs text-slate-400">
          No se encontraron equipos con «{query}».
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-2.5">
            {shown.map((team) => {
              const fav = isFavoriteTeam(team.id);
              const accent = team.primaryColor || '#0066ff';
              return (
                <div
                  key={team.id}
                  className="group relative rounded-xl bg-[#05080f] border border-[#1d2c4a] hover:border-[#00a3ff]/70 p-2.5 flex flex-col items-center text-center gap-1.5 transition-colors overflow-hidden"
                >
                  <div
                    className="pointer-events-none absolute inset-x-0 top-0 h-12 opacity-20 group-hover:opacity-35 transition-opacity"
                    style={{
                      background: `radial-gradient(circle at 50% 0%, ${accent}, transparent 75%)`,
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => toggleFavoriteTeam(team.id)}
                    className="absolute top-1.5 right-1.5 z-10 min-h-[26px] min-w-[26px] flex items-center justify-center rounded text-slate-500 hover:text-[#f5c451]"
                    aria-label={fav ? `Quitar ${team.name} de favoritos` : `Seguir a ${team.name}`}
                  >
                    <Star className={`w-3 h-3 ${fav ? 'text-[#f5c451] fill-[#f5c451]' : ''}`} />
                  </button>

                  <Link
                    to={`/equipo/${team.id}`}
                    className="relative z-0 flex flex-col items-center gap-1.5 w-full pt-1"
                  >
                    <div className="w-12 h-12 rounded-xl bg-[#0a1222] border border-[#1d2c4a] flex items-center justify-center p-1.5 group-hover:scale-105 transition-transform">
                      <TeamBadge
                        name={team.name}
                        shortCode={team.shortCode}
                        logo={team.logo}
                        primaryColor={team.primaryColor}
                        size="md"
                      />
                    </div>
                    <div className="w-full min-w-0">
                      <div className="text-[11px] font-semibold text-white truncate group-hover:text-[#00a3ff] transition-colors">
                        {team.name}
                      </div>
                      <div className="text-[10px] font-mono text-slate-400 truncate">
                        {getCountryFlag(team.country)} {team.shortCode} · {team.country}
                      </div>
                    </div>
                  </Link>
                </div>
              );
            })}
          </div>

          {filtered.length > visibleLimit && (
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => setVisibleLimit((v) => v + 48)}
                className="min-h-[38px] px-4 py-1.5 rounded-lg bg-[#05080f] hover:bg-[#101c33] border border-[#1d2c4a] hover:border-[#00a3ff] text-xs font-semibold text-white transition-colors"
              >
                Cargar más escudos (+{Math.min(48, filtered.length - visibleLimit)})
              </button>
              <Link
                to="/equipos"
                className="text-xs font-semibold text-[#f5c451] hover:underline"
              >
                Explorar los {filtered.length} en la galería completa
              </Link>
            </div>
          )}
        </>
      )}
    </section>
  );
}
