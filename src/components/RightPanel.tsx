import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, ListOrdered, Sparkles } from 'lucide-react';
import { fetchLeagueDetail } from '../lib/api';
import type { StandingRow } from '../types/football';
import { TeamBadge } from './BrandLogo';

const MINI_LEAGUES = [
  { id: 1, label: 'Mundial' },
  { id: 140, label: 'LaLiga' },
  { id: 39, label: 'Premier' },
  { id: 78, label: 'Bundesliga' },
  { id: 135, label: 'Serie A' },
  { id: 2, label: 'Champions' },
];

export function RightPanel() {
  const [leagueId, setLeagueId] = useState(140);
  const [standings, setStandings] = useState<StandingRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchLeagueDetail(leagueId)
      .then((res) => {
        if (!cancelled) {
          setStandings(res.data?.standings ?? []);
        }
      })
      .catch(() => {
        if (!cancelled) setStandings([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [leagueId]);

  return (
    <aside className="hidden xl:block w-[300px] shrink-0 border-l border-[#1d2c4a] bg-[#0a1222]">
      <div className="sticky top-14 max-h-[calc(100vh-3.5rem)] overflow-y-auto p-3.5 space-y-4">
        {/* Mini Live Standings Widget */}
        <section className="rounded-xl border border-[#1d2c4a] bg-[#0e172a] overflow-hidden">
          <div className="px-3 py-2.5 bg-[#05080f] border-b border-[#1d2c4a] flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
              <ListOrdered className="w-3.5 h-3.5 text-[#f5c451]" />
              <span>Clasificación rápida</span>
            </div>
            <Link
              to={`/liga/${leagueId}?tab=standings`}
              className="text-[11px] text-[#00a3ff] hover:underline inline-flex items-center gap-0.5"
            >
              <span>Completa</span>
              <ChevronRight className="w-3 h-3" />
            </Link>
          </div>

          <div className="p-2 flex items-center gap-1 overflow-x-auto border-b border-[#1d2c4a]">
            {MINI_LEAGUES.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setLeagueId(item.id)}
                className={`px-2 py-1 rounded text-[11px] font-medium whitespace-nowrap transition-colors ${
                  leagueId === item.id
                    ? 'bg-[#0066ff] text-white font-semibold'
                    : 'bg-[#101c33] text-slate-300 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="p-3 space-y-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <div key={n} className="h-6 rounded bg-[#101c33] animate-pulse" />
              ))}
            </div>
          ) : standings.length === 0 ? (
            <div className="p-4 text-xs text-slate-400">Sin tabla disponible.</div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#1d2c4a] text-[10px] text-slate-400">
                  <th className="py-1.5 pl-3 pr-1 w-7 text-center">#</th>
                  <th className="py-1.5 px-1">Equipo</th>
                  <th className="py-1.5 px-1.5 text-right font-mono">PJ</th>
                  <th className="py-1.5 pl-1.5 pr-3 text-right font-mono text-[#f5c451]">PTS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1d2c4a]/80 text-xs">
                {standings.slice(0, 8).map((row) => (
                  <tr key={row.teamId} className="hover:bg-[#101c33]">
                    <td className="py-1.5 pl-3 pr-1 text-center font-mono text-[11px] font-semibold text-[#f5c451] tabular-nums">
                      {row.rank}
                    </td>
                    <td className="py-1.5 px-1 max-w-[145px]">
                      <Link
                        to={`/equipo/${row.teamId}`}
                        className="flex items-center gap-1.5 min-w-0 hover:text-[#00a3ff]"
                      >
                        <TeamBadge
                          name={row.teamName}
                          shortCode={row.teamShortCode}
                          logo={row.teamLogo}
                          primaryColor={row.primaryColor}
                          size="sm"
                        />
                        <span className="truncate text-slate-200">{row.teamName}</span>
                      </Link>
                    </td>
                    <td className="py-1.5 px-1.5 text-right font-mono text-[11px] text-slate-400 tabular-nums">
                      {row.played}
                    </td>
                    <td className="py-1.5 pl-1.5 pr-3 text-right font-mono text-xs font-bold text-white tabular-nums">
                      {row.points}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        {/* HYMKOORA Assistant Quick Card */}
        <section className="rounded-xl border border-[#1d2c4a] bg-gradient-to-br from-[#0a1222] to-[#05080f] p-3.5 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-white">
            <Sparkles className="w-4 h-4 text-[#f5c451] shrink-0" />
            <span>Asistente HYMKOORA</span>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            Consulta análisis tácticos, horarios de la jornada o criterios de desempate al instante.
          </p>
          <Link
            to="/asistente"
            className="w-full min-h-[38px] px-3 py-2 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] text-white font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors"
          >
            <span>Abrir Asistente</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </section>
      </div>
    </aside>
  );
}
