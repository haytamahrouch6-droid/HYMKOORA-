import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, Calendar, ChevronRight, MapPin, Search, Users } from 'lucide-react';
import { TeamBadge } from '../components/BrandLogo';
import { DataSourceNotice } from '../components/DataSourceNotice';
import { fetchStadiums } from '../lib/api';
import { getCountryFlag } from '../lib/flags';
import type { DataSourceMode, StadiumItem } from '../types/football';

export function StadiumsPage() {
  const [stadiums, setStadiums] = useState<StadiumItem[]>([]);
  const [source, setSource] = useState<DataSourceMode>('unavailable');
  const [notice, setNotice] = useState<string | undefined>();
  const [updatedAt, setUpdatedAt] = useState<string | undefined>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [countryFilter, setCountryFilter] = useState('all');

  const loadStadiums = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchStadiums();
      setStadiums(res.data ?? []);
      setSource(res.source);
      setNotice(res.notice);
      setUpdatedAt(res.updatedAt);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron cargar los estadios.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStadiums();
  }, [loadStadiums]);

  const countries = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of stadiums) {
      if (!s.country || s.country === 'Datos no disponibles') continue;
      counts.set(s.country, (counts.get(s.country) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es'))
      .slice(0, 14)
      .map(([country]) => country);
  }, [stadiums]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return stadiums.filter((s) => {
      if (countryFilter !== 'all' && s.country !== countryFilter) return false;
      if (!q) return true;
      const hay = [
        s.name,
        s.city,
        s.country,
        ...s.homeTeams.map((t) => `${t.name} ${t.leagueName}`),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [stadiums, countryFilter, searchQuery]);

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-[#00a3ff]/40 bg-gradient-to-r from-[#05080f] via-[#0a1428] to-[#003388]/50 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#00a3ff]">
            <Building2 className="w-4 h-4 shrink-0" />
            <span>Estadios del fútbol mundial · Sedes oficiales y clubes locales</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-white tracking-tight text-balance">
            HYMKOORA <span className="text-[#00a3ff]">Estadios</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-300">
            Directorio de recintos deportivos conectados a las competiciones oficiales de Europa, África, América, Asia y Oceanía.
          </p>
        </div>

        <div className="w-full lg:w-72 relative">
          <Search className="w-4 h-4 text-[#00a3ff] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar estadio, ciudad o club..."
            aria-label="Buscar estadios por nombre, ciudad o club"
            className="w-full min-h-[42px] pl-9 pr-3 rounded-lg bg-[#05080f] border border-[#00a3ff]/40 text-xs sm:text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#00a3ff]"
          />
        </div>
      </section>

      {countries.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setCountryFilter('all')}
            className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 border transition-colors ${
              countryFilter === 'all'
                ? 'bg-[#0066ff] border-[#00a3ff] text-white'
                : 'bg-[#0a1222] border-[#1d2c4a] text-slate-300 hover:text-white'
            }`}
          >
            Todos ({stadiums.length})
          </button>
          {countries.map((country) => (
            <button
              key={country}
              type="button"
              onClick={() => setCountryFilter(country)}
              className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
                countryFilter === country
                  ? 'bg-[#0066ff] border-[#00a3ff] text-white font-semibold'
                  : 'bg-[#0a1222] border-[#1d2c4a] text-slate-300 hover:text-white'
              }`}
            >
              {getCountryFlag(country)} {country}
            </button>
          ))}
        </div>
      )}

      <DataSourceNotice
        source={source}
        notice={notice}
        updatedAt={updatedAt}
        onRefresh={() => void loadStadiums()}
        refreshing={loading}
      />

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-56 rounded-xl bg-[#0a1222] border border-[#1d2c4a] animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <div className="p-6 rounded-xl bg-[#0a1222] border border-red-500/40 text-sm text-red-300">
          {error}
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-8 rounded-xl bg-[#0a1222] border border-[#1d2c4a] text-center space-y-2">
          <p className="text-sm font-semibold text-white">Datos no disponibles</p>
          <p className="text-xs text-slate-400">
            No se encontraron estadios con los filtros seleccionados.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((stadium) => (
            <article
              key={stadium.id}
              className="rounded-xl bg-[#0a1222] border border-[#1d2c4a] hover:border-[#00a3ff]/60 overflow-hidden flex flex-col justify-between transition-colors"
            >
              {stadium.imageUrl ? (
                <div className="h-40 w-full bg-[#05080f] overflow-hidden">
                  <img
                    src={stadium.imageUrl}
                    alt={stadium.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                </div>
              ) : (
                <div className="h-28 w-full bg-gradient-to-br from-[#05080f] via-[#0a1833] to-[#003388] flex items-center justify-center">
                  <Building2 className="w-8 h-8 text-[#00a3ff]/80" />
                </div>
              )}

              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-400">
                    <span className="inline-flex items-center gap-1 text-[#00a3ff] font-medium">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      <span>{stadium.city || 'Datos no disponibles'}</span>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {getCountryFlag(stadium.country)} {stadium.country || 'Datos no disponibles'}
                    </span>
                  </div>

                  <h2 className="text-base font-display font-bold text-white leading-snug">
                    {stadium.name}
                  </h2>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-300 font-mono tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 text-[#00a3ff]" />
                      <span>
                        Aforo:{' '}
                        {stadium.capacity !== null
                          ? stadium.capacity.toLocaleString('es-ES')
                          : 'Datos no disponibles'}
                      </span>
                    </span>
                    <span aria-hidden="true" className="text-slate-600">
                      ·
                    </span>
                    <span className="font-sans text-slate-400">
                      Superficie: {stadium.surface || 'Datos no disponibles'}
                    </span>
                  </div>

                  {stadium.homeTeams.length > 0 && (
                    <div className="pt-2 flex flex-wrap gap-2">
                      {stadium.homeTeams.slice(0, 3).map((team) => (
                        <Link
                          key={`${stadium.id}-${team.id}`}
                          to={`/equipo/${team.id}`}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-200 hover:text-[#00a3ff] transition-colors"
                        >
                          <TeamBadge name={team.name} logo={team.logo} size="sm" />
                          <span className="truncate max-w-[140px]">{team.name}</span>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>

                {stadium.recentMatch && (
                  <Link
                    to={`/partido/${stadium.recentMatch.id}`}
                    className="pt-2.5 border-t border-[#1d2c4a] flex items-center justify-between gap-2 text-xs text-slate-300 hover:text-[#00a3ff] transition-colors"
                  >
                    <span className="inline-flex items-center gap-1.5 min-w-0">
                      <Calendar className="w-3.5 h-3.5 text-[#00a3ff] shrink-0" />
                      <span className="truncate">
                        {stadium.recentMatch.homeTeamName} vs {stadium.recentMatch.awayTeamName}
                      </span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                  </Link>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
