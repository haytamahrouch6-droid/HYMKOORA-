import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, ExternalLink, Globe2, Goal, ListOrdered } from 'lucide-react';
import { fetchLeagueDetail } from '../lib/api';
import type { LeagueDetailPayload } from '../types/football';
import { StandingsTable } from './StandingsTable';

const WORLD_STANDINGS_TABS = [
  { id: 1, label: '🌍 Mundial FIFA' },
  { id: 200, label: '🇲🇦 Botola Pro' },
  { id: 201, label: '🇲🇦 Botola 2' },
  { id: 140, label: '🇪🇸 LaLiga' },
  { id: 141, label: '🇪🇸 LaLiga 2' },
  { id: 39, label: '🇬🇧 Premier League' },
  { id: 40, label: '🇬🇧 Championship' },
  { id: 61, label: '🇫🇷 Ligue 1' },
  { id: 62, label: '🇫🇷 Ligue 2' },
  { id: 135, label: '🇮🇹 Serie A' },
  { id: 136, label: '🇮🇹 Serie B' },
  { id: 78, label: '🇩🇪 Bundesliga' },
  { id: 2, label: '🌍 Champions' },
  { id: 3, label: '🌍 Europa League' },
  { id: 848, label: '🌍 Conference' },
  { id: 5, label: '🌍 Nations League' },
  { id: 12, label: '🌍 CAF Champions' },
  { id: 20, label: '🌍 CAF Confed' },
  { id: 17, label: '🌏 AFC Champions' },
  { id: 98, label: '🇯🇵 Japón J1' },
  { id: 288, label: '🇿🇦 Sudáfrica PSL' },
  { id: 399, label: '🇳🇬 Nigeria NPFL' },
  { id: 13, label: '🌎 Libertadores' },
  { id: 11, label: '🌎 Sudamericana' },
  { id: 307, label: '🇸🇦 Saudi Pro' },
  { id: 128, label: '🇦🇷 Argentina' },
  { id: 71, label: '🇧🇷 Brasileirão' },
  { id: 262, label: '🇲🇽 Liga MX' },
  { id: 253, label: '🇺🇸 MLS' },
  { id: 88, label: '🇳🇱 Eredivisie' },
  { id: 94, label: '🇵🇹 Portugal' },
  { id: 203, label: '🇹🇷 Turquía' },
  { id: 144, label: '🇧🇪 Bélgica' },
  { id: 179, label: '🇬🇧 Escocia' },
  { id: 239, label: '🇨🇴 Colombia' },
  { id: 265, label: '🇨🇱 Chile' },
  { id: 235, label: '🇷🇺 Rusia' },
  { id: 197, label: '🇬🇷 Grecia' },
  { id: 207, label: '🇨🇭 Suiza' },
  { id: 218, label: '🇦🇹 Austria' },
  { id: 119, label: '🇩🇰 Dinamarca' },
  { id: 113, label: '🇸🇪 Suecia' },
  { id: 106, label: '🇵🇱 Polonia' },
  { id: 242, label: '🇪🇨 Ecuador' },
  { id: 268, label: '🇺🇾 Uruguay' },
  { id: 250, label: '🇵🇾 Paraguay' },
  { id: 702, label: '🇪🇸 Liga F' },
  { id: 704, label: '🇬🇧 WSL' },
];

export function WorldStandingsSection() {
  const [selectedLeagueId, setSelectedLeagueId] = useState<number>(1);
  const [payload, setPayload] = useState<LeagueDetailPayload | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [showAllRows, setShowAllRows] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setShowAllRows(false);
    const runFetch = (silent: boolean) => {
      fetchLeagueDetail(selectedLeagueId)
        .then((res) => {
          if (!cancelled) {
            setPayload(res.data);
          }
        })
        .catch(() => {
          if (!cancelled && !silent) setPayload(null);
        })
        .finally(() => {
          if (!cancelled && !silent) setLoading(false);
        });
    };

    runFetch(false);
    const id = setInterval(() => runFetch(true), 60_000);

    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [selectedLeagueId]);

  const standingGroups = payload?.standingGroups;
  const isMultiGroup = Boolean(standingGroups && standingGroups.length > 1);
  const visibleGroups = isMultiGroup
    ? showAllRows
      ? standingGroups
      : standingGroups?.slice(0, 4)
    : undefined;
  const visibleRows = !isMultiGroup
    ? showAllRows
      ? (payload?.standings ?? [])
      : (payload?.standings ?? []).slice(0, 10)
    : (visibleGroups ?? []).flatMap((g) => g.rows);

  return (
    <section
      className="space-y-3.5"
      aria-labelledby="clasificacion-mundial-heading"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Globe2 className="w-4 h-4 text-[#f5c451] shrink-0" />
          <h2
            id="clasificacion-mundial-heading"
            className="text-base sm:text-lg font-display font-bold text-white tracking-tight"
          >
            Los puntos · Clasificación Mundial y Ligas del Mundo
          </h2>
        </div>

        <div className="flex items-center gap-3">
          <Link
            to="/vista-general"
            className="text-xs font-medium text-[#00a3ff] hover:underline inline-flex items-center gap-1"
          >
            <span>Vista general (Partidos + Puntos)</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
          <a
            href="https://www.flashscore.es/"
            target="_blank"
            rel="noreferrer"
            className="hidden sm:inline-flex text-xs font-medium text-slate-300 hover:text-[#00a3ff] items-center gap-1"
          >
            <span>Flashscore.es</span>
            <ExternalLink className="w-3 h-3" />
          </a>
          <Link
            to="/clasificaciones"
            className="text-xs font-medium text-[#f5c451] hover:underline inline-flex items-center gap-1"
          >
            <span>Todas las clasificaciones</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* World Leagues & World Cup Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
        {WORLD_STANDINGS_TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setSelectedLeagueId(item.id)}
            className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
              selectedLeagueId === item.id
                ? 'bg-[#0066ff] border-[#00a3ff] text-white font-semibold'
                : 'bg-[#0a1222] border-[#1d2c4a] text-slate-300 hover:text-white'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="h-56 rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] animate-pulse" />
      ) : (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2 text-xs text-slate-300">
              <ListOrdered className="w-3.5 h-3.5 text-[#f5c451]" />
              <span className="font-semibold text-white">
                {payload?.league.name ?? 'Clasificación'}
              </span>
              {payload?.league.country && (
                <span className="text-slate-400">· {payload.league.country}</span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                to={`/liga/${selectedLeagueId}?tab=scorers`}
                className="text-xs text-slate-300 hover:text-[#f5c451] inline-flex items-center gap-1"
              >
                <Goal className="w-3.5 h-3.5 text-[#f5c451]" />
                <span>Goleadores y goles</span>
              </Link>
              <Link
                to={`/liga/${selectedLeagueId}?tab=standings`}
                className="text-xs text-[#00a3ff] hover:underline inline-flex items-center gap-1"
              >
                <span>Abrir tabla completa</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          <StandingsTable
            standings={visibleRows}
            standingGroups={visibleGroups}
          />

          {((isMultiGroup && (standingGroups?.length ?? 0) > 4) ||
            (!isMultiGroup && (payload?.standings.length ?? 0) > 10)) && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => setShowAllRows((v) => !v)}
                className="min-h-[36px] px-4 py-1.5 rounded-lg bg-[#0a1222] border border-[#1d2c4a] hover:border-[#00a3ff]/60 text-xs font-semibold text-[#00a3ff] transition-colors"
              >
                {showAllRows
                  ? 'Contraer clasificación'
                  : isMultiGroup
                    ? `Ver todos los grupos (${standingGroups?.length})`
                    : `Ver clasificación completa (${payload?.standings.length} equipos)`}
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
