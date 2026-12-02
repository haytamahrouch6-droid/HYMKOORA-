import { useCallback, useEffect, useState } from 'react';
import { Clock } from 'lucide-react';
import { DataSourceNotice } from '../components/DataSourceNotice';
import { MatchGroupList } from '../components/MatchRow';
import { fetchFixtures } from '../lib/api';
import type { DataSourceMode, Match } from '../types/football';

export function UpcomingPage() {
  const [matches, setMatches] = useState<Match[]>([]);
  const [source, setSource] = useState<DataSourceMode>('unavailable');
  const [notice, setNotice] = useState<string | undefined>();
  const [updatedAt, setUpdatedAt] = useState<string | undefined>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadUpcoming = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setError(null);
    }
    try {
      const res = await fetchFixtures({ upcomingOnly: true });
      setMatches(res.data);
      setSource(res.source);
      setNotice(res.notice);
      setUpdatedAt(res.updatedAt);
    } catch (err) {
      if (!silent) {
        setError(err instanceof Error ? err.message : 'Error al cargar próximos partidos.');
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUpcoming(false);
    const id = setInterval(() => {
      void loadUpcoming(true);
    }, 60_000);
    return () => clearInterval(id);
  }, [loadUpcoming]);

  // Group by date first, then league inside each date block
  const dates = Array.from(new Set(matches.map((m) => m.date))).sort();

  return (
    <div className="space-y-5">
      <div>
        <div className="flex items-center gap-2 text-xs font-medium text-[#00a3ff]">
          <Clock className="w-4 h-4" />
          <span>Agenda de próximas jornadas</span>
        </div>
        <h1 className="text-2xl font-display font-bold text-white mt-1">
          Próximos partidos ({matches.length})
        </h1>
      </div>

      <DataSourceNotice
        source={source}
        notice={notice}
        updatedAt={updatedAt}
        onRefresh={() => void loadUpcoming(false)}
        refreshing={loading}
      />

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-32 rounded-[13px] bg-[#141e30] border border-[#29374c] animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <div className="p-6 rounded-[13px] bg-[#141e30] border border-red-500/30 text-sm text-red-300">
          {error}
        </div>
      ) : dates.length === 0 ? (
        <MatchGroupList matches={[]} emptyTitle="No hay próximos partidos programados" />
      ) : (
        <div className="space-y-7">
          {dates.map((dateStr) => {
            const label = new Date(`${dateStr}T12:00:00`).toLocaleDateString('es-ES', {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
            });
            const dayMatches = matches.filter((m) => m.date === dateStr);
            return (
              <div key={dateStr} className="space-y-3">
                <h2 className="text-sm font-semibold text-slate-200 capitalize border-b border-[#29374c] pb-2">
                  {label}
                </h2>
                <MatchGroupList matches={dayMatches} />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
