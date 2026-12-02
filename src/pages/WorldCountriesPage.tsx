import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Globe2, Trophy } from 'lucide-react';
import { DataSourceNotice } from '../components/DataSourceNotice';
import { WorldCountriesExplorer } from '../components/WorldCountriesExplorer';
import { fetchWorldCountries } from '../lib/api';
import type { DataSourceMode, WorldCountry } from '../types/football';

export function WorldCountriesPage() {
  const [countries, setCountries] = useState<WorldCountry[]>([]);
  const [source, setSource] = useState<DataSourceMode>('unavailable');
  const [notice, setNotice] = useState<string | undefined>();
  const [updatedAt, setUpdatedAt] = useState<string | undefined>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadCountries = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchWorldCountries();
      setCountries(res.data);
      setSource(res.source);
      setNotice(res.notice);
      setUpdatedAt(res.updatedAt);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron cargar los países del mundo.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCountries();
  }, [loadCountries]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-[#00a3ff]">
            <Globe2 className="w-4 h-4" />
            <span>Federaciones FIFA de los 6 continentes</span>
          </div>
          <h1 className="text-2xl font-display font-bold text-white mt-1">
            Todos los países del mundo ({countries.length || '...'})
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Explora cada país, su selección nacional, próximos partidos, ligas locales y clasificación mundial.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link
            to="/liga/1"
            className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#f5c451] hover:bg-[#ffd66b] text-[#05080f] font-bold text-xs inline-flex items-center gap-1.5 transition-colors"
          >
            <Trophy className="w-3.5 h-3.5" />
            <span>Copa Mundial FIFA</span>
          </Link>
          <Link
            to="/competiciones"
            className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#0a1222] border border-[#1d2c4a] text-slate-200 hover:text-white hover:border-[#00a3ff]/60 font-medium text-xs inline-flex items-center gap-1.5 transition-colors"
          >
            <span>Ligas del mundo</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      <DataSourceNotice
        source={source}
        notice={notice}
        updatedAt={updatedAt}
        onRefresh={loadCountries}
        refreshing={loading}
      />

      <WorldCountriesExplorer countries={countries} loading={loading} error={error} />
    </div>
  );
}
