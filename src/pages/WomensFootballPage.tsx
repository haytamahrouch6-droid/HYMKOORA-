import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Globe2, ListOrdered, Trophy } from 'lucide-react';
import { LeagueBadge } from '../components/BrandLogo';
import { DataSourceNotice } from '../components/DataSourceNotice';
import { MatchGroupList } from '../components/MatchRow';
import { StandingsTable } from '../components/StandingsTable';
import { fetchFixtures, fetchLeagueDetail } from '../lib/api';
import { HYMKOORA_AI_PHOTOS } from '../lib/editorialImages';
import { getCountryFlag } from '../lib/flags';
import type { DataSourceMode, LeagueDetailPayload, Match } from '../types/football';

const WOMENS_LEAGUES = [
  { id: 702, name: 'Liga F Femenina', country: 'España', code: 'ES' },
  { id: 704, name: 'WSL Inglaterra', country: 'Inglaterra', code: 'GB' },
  { id: 254, name: 'NWSL EE. UU.', country: 'Estados Unidos', code: 'US' },
  { id: 64, name: 'Arkema Première Ligue', country: 'Francia', code: 'FR' },
  { id: 525, name: 'UEFA Women’s Champions', country: 'Europa', code: 'EU' },
  { id: 905, name: 'Eurocopa Femenina', country: 'Europa', code: 'EU' },
  { id: 31, name: 'Mundial Femenino FIFA', country: 'Selecciones', code: 'INT' },
  { id: 906, name: 'A-League Women', country: 'Australia', code: 'AU' },
];

export function WomensFootballPage() {
  const [selectedLeagueId, setSelectedLeagueId] = useState<number>(702);
  const [detail, setDetail] = useState<LeagueDetailPayload | null>(null);
  const [matches, setMatches] = useState<Match[]>([]);
  const [source, setSource] = useState<DataSourceMode>('unavailable');
  const [notice, setNotice] = useState<string | undefined>();
  const [updatedAt, setUpdatedAt] = useState<string | undefined>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadWomensData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [leagueRes, fixturesRes] = await Promise.all([
        fetchLeagueDetail(selectedLeagueId),
        fetchFixtures({ leagueId: selectedLeagueId }),
      ]);
      setDetail(leagueRes.data ?? null);
      const combinedMatches = [
        ...(leagueRes.data?.liveMatches ?? []),
        ...(fixturesRes.data ?? []),
        ...(leagueRes.data?.upcomingMatches ?? []),
        ...(leagueRes.data?.recentMatches ?? []),
      ];
      const uniqueById = new Map<number, Match>();
      for (const m of combinedMatches) {
        if (!uniqueById.has(m.id)) uniqueById.set(m.id, m);
      }
      setMatches(Array.from(uniqueById.values()));
      setSource(leagueRes.source !== 'unavailable' ? leagueRes.source : fixturesRes.source);
      setNotice(leagueRes.notice || fixturesRes.notice);
      setUpdatedAt(leagueRes.updatedAt || fixturesRes.updatedAt);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo cargar la información del fútbol femenino.',
      );
    } finally {
      setLoading(false);
    }
  }, [selectedLeagueId]);

  useEffect(() => {
    void loadWomensData();
  }, [loadWomensData]);

  const activeMeta = WOMENS_LEAGUES.find((l) => l.id === selectedLeagueId) ?? WOMENS_LEAGUES[0];

  return (
    <div className="space-y-5">
      <section className="relative overflow-hidden rounded-2xl border border-[#00a3ff]/40 bg-[#05080f] p-5 sm:p-6">
        <img
          src={HYMKOORA_AI_PHOTOS.international}
          alt="Fútbol femenino mundial HYMKOORA"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-35 pointer-events-none select-none"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#05080f]/95 via-[#05080f]/85 to-[#003388]/70 pointer-events-none"
        />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#00a3ff]">
              <Trophy className="w-4 h-4 shrink-0" />
              <span>Fútbol femenino internacional · Europa, América y Oceanía</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-white tracking-tight text-balance">
              HYMKOORA <span className="text-[#00a3ff]">Fútbol femenino</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-300">
              Liga F, WSL, NWSL, Arkema Première Ligue, Champions League Femenina, Eurocopa y A-League Women en tiempo real.
            </p>
          </div>

          <Link
            to={`/liga/${selectedLeagueId}`}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] text-white text-xs font-bold inline-flex items-center gap-1.5 self-start lg:self-auto shrink-0 transition-colors"
          >
            <span>Ficha de {activeMeta.name}</span>
            <ChevronRight className="w-4 h-4" />
          </Link>
        </div>
      </section>

      {/* Competition Switcher */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {WOMENS_LEAGUES.map((league) => {
          const active = selectedLeagueId === league.id;
          return (
            <button
              key={league.id}
              type="button"
              onClick={() => setSelectedLeagueId(league.id)}
              className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border inline-flex items-center gap-2 transition-colors ${
                active
                  ? 'bg-[#0066ff] border-[#00a3ff] text-white font-semibold'
                  : 'bg-[#0a1222] border-[#1d2c4a] text-slate-300 hover:text-white'
              }`}
            >
              <LeagueBadge leagueId={league.id} name={league.name} country={league.country} countryCode={league.code} size="sm" />
              <span>{league.name}</span>
            </button>
          );
        })}
      </div>

      <DataSourceNotice
        source={source}
        notice={notice}
        updatedAt={updatedAt}
        onRefresh={() => void loadWomensData()}
        refreshing={loading}
      />

      {loading ? (
        <div className="space-y-4">
          <div className="h-44 rounded-xl bg-[#0a1222] border border-[#1d2c4a] animate-pulse" />
          <div className="h-64 rounded-xl bg-[#0a1222] border border-[#1d2c4a] animate-pulse" />
        </div>
      ) : error ? (
        <div className="p-6 rounded-xl bg-[#0a1222] border border-red-500/40 text-sm text-red-300">
          {error}
        </div>
      ) : (
        <div className="space-y-6">
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-display font-bold text-white flex items-center gap-2">
                <Globe2 className="w-4 h-4 text-[#00a3ff]" />
                <span>Partidos · {activeMeta.name}</span>
              </h2>
              <span className="text-xs font-mono text-slate-400 tabular-nums">
                {matches.length} encuentros
              </span>
            </div>
            <MatchGroupList
              matches={matches}
              emptyTitle="Datos no disponibles"
              emptyDescription="No hay partidos programados o recientes en esta fecha para la competición seleccionada."
            />
          </section>

          <section className="space-y-3">
            <h2 className="text-base font-display font-bold text-white flex items-center gap-2">
              <ListOrdered className="w-4 h-4 text-[#00a3ff]" />
              <span>Clasificación · {activeMeta.name}</span>
            </h2>
            <StandingsTable
              standings={detail?.standings ?? []}
              standingGroups={detail?.standingGroups}
            />
          </section>
        </div>
      )}
    </div>
  );
}
