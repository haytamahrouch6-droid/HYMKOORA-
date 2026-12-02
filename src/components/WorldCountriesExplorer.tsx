import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Globe2, Search, Star, Trophy } from 'lucide-react';
import { useFavorites } from '../context/FavoritesContext';
import type { WorldContinent, WorldCountry } from '../types/football';
import { TeamBadge } from './BrandLogo';

type ContinentFilter = 'all' | 'worldcup' | WorldContinent;

const CONTINENT_TABS: { id: ContinentFilter; label: string }[] = [
  { id: 'all', label: 'Todos los países' },
  { id: 'worldcup', label: 'Mundial FIFA' },
  { id: 'Europa', label: 'Europa · UEFA' },
  { id: 'África', label: 'África · CAF' },
  { id: 'Sudamérica', label: 'Sudamérica · CONMEBOL' },
  { id: 'Norteamérica y Caribe', label: 'Norteamérica y Caribe · CONCACAF' },
  { id: 'Asia', label: 'Asia · AFC' },
  { id: 'Oceanía', label: 'Oceanía · OFC' },
];

const CONTINENT_ORDER: WorldContinent[] = [
  'Europa',
  'Sudamérica',
  'África',
  'Norteamérica y Caribe',
  'Asia',
  'Oceanía',
];

function CountryCard({ country }: { country: WorldCountry }) {
  const { isFavoriteTeam, toggleFavoriteTeam } = useFavorites();
  const fav = isFavoriteTeam(country.id);

  return (
    <div className="flex flex-col justify-between gap-2.5 p-3.5 rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] hover:border-[#00a3ff]/60 transition-colors">
      <div className="flex items-start justify-between gap-2.5">
        <Link to={`/equipo/${country.id}`} className="flex items-center gap-3 min-w-0 flex-1 group">
          <TeamBadge
            name={country.name}
            shortCode={country.shortCode}
            logo={country.logo}
            primaryColor={country.primaryColor}
            size="md"
          />
          <div className="min-w-0">
            <div className="text-sm font-semibold text-white group-hover:text-[#00a3ff] transition-colors truncate">
              {country.name}
            </div>
            <div className="text-[11px] text-slate-400 truncate">
              <span className="font-mono text-slate-300">{country.shortCode}</span>
              <span> · {country.confederation}</span>
              {country.inWorldCup && (
                <span className="text-[#f5c451]"> · Mundial</span>
              )}
            </div>
          </div>
        </Link>

        <button
          type="button"
          onClick={() => toggleFavoriteTeam(country.id)}
          className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-md text-slate-500 hover:text-[#f5c451] shrink-0"
          aria-label={fav ? `Quitar ${country.name} de favoritos` : `Seguir a ${country.name}`}
          title={fav ? 'Siguiendo selección' : 'Seguir selección'}
        >
          <Star className={`w-4 h-4 ${fav ? 'text-[#f5c451] fill-[#f5c451]' : ''}`} />
        </button>
      </div>

      <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#1d2c4a]/80 text-[11px]">
        <Link
          to={`/equipo/${country.id}`}
          className="text-slate-300 hover:text-[#00a3ff] font-medium truncate"
        >
          Ver selección y partidos
        </Link>
        {country.domesticLeagueId && country.domesticLeagueName && (
          <Link
            to={`/liga/${country.domesticLeagueId}`}
            className="inline-flex items-center gap-1 text-[#f5c451] hover:underline font-medium shrink-0"
          >
            <Trophy className="w-3 h-3" />
            <span>{country.domesticLeagueName}</span>
          </Link>
        )}
      </div>
    </div>
  );
}

export function WorldCountriesExplorer({
  countries,
  loading,
  error,
}: {
  countries: WorldCountry[];
  loading: boolean;
  error?: string | null;
}) {
  const [continentFilter, setContinentFilter] = useState<ContinentFilter>('all');
  const [query, setQuery] = useState('');

  const counts = useMemo(() => {
    const map: Record<string, number> = {
      all: countries.length,
      worldcup: countries.filter((c) => c.inWorldCup).length,
    };
    for (const cont of CONTINENT_ORDER) {
      map[cont] = countries.filter((c) => c.continent === cont).length;
    }
    return map;
  }, [countries]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return countries.filter((c) => {
      if (continentFilter === 'worldcup' && !c.inWorldCup) return false;
      if (
        continentFilter !== 'all' &&
        continentFilter !== 'worldcup' &&
        c.continent !== continentFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.englishName.toLowerCase().includes(q) ||
        c.shortCode.toLowerCase().includes(q) ||
        c.confederation.toLowerCase().includes(q) ||
        c.continent.toLowerCase().includes(q) ||
        (c.domesticLeagueName?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [countries, continentFilter, query]);

  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
        {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
          <div
            key={i}
            className="h-24 rounded-[13px] bg-[#141e30] border border-[#29374c] animate-pulse"
          />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 rounded-[13px] bg-[#141e30] border border-red-500/30 text-sm text-red-300">
        {error}
      </div>
    );
  }

  const showGroupedByContinent = continentFilter === 'all' && !query.trim();

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar país, código FIFA o liga..."
            className="w-full min-h-[40px] pl-9 pr-3 rounded-[9px] bg-[#0a1222] border border-[#1d2c4a] text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#00a3ff]"
          />
        </div>
        <div className="text-xs text-slate-400 flex items-center gap-1.5">
          <Globe2 className="w-3.5 h-3.5 text-[#00a3ff]" />
          <span>
            Mostrando <strong className="text-white font-mono tabular-nums">{filtered.length}</strong> de{' '}
            <strong className="text-white font-mono tabular-nums">{countries.length}</strong> países
          </span>
        </div>
      </div>

      {/* Continent / Confederation Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {CONTINENT_TABS.map((tab) => {
          const count = counts[tab.id] ?? 0;
          const active = continentFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setContinentFilter(tab.id)}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
                active
                  ? 'bg-[#0066ff] text-white border-[#00a3ff] font-semibold'
                  : 'bg-[#0a1222] border-[#1d2c4a] text-slate-300 hover:text-white'
              }`}
            >
              {tab.label} ({count})
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="p-8 rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] text-center space-y-2">
          <p className="text-sm font-medium text-white">No hay países que coincidan con tu búsqueda</p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setContinentFilter('all');
            }}
            className="text-xs text-[#00a3ff] hover:underline"
          >
            Mostrar los {countries.length} países del mundo
          </button>
        </div>
      ) : showGroupedByContinent ? (
        <div className="space-y-6">
          {CONTINENT_ORDER.map((continent) => {
            const items = filtered.filter((c) => c.continent === continent);
            if (items.length === 0) return null;
            return (
              <section key={continent} className="space-y-3">
                <div className="flex items-center justify-between border-b border-[#1d2c4a] pb-2">
                  <h2 className="text-sm font-semibold text-white">
                    {continent} · {items[0]?.confederation}
                  </h2>
                  <span className="text-xs font-mono text-slate-400 tabular-nums">
                    {items.length} países
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                  {items.map((country) => (
                    <CountryCard key={country.id} country={country} />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {filtered.map((country) => (
            <CountryCard key={country.id} country={country} />
          ))}
        </div>
      )}
    </div>
  );
}
