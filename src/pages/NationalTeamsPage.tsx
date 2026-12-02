import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Globe2 } from 'lucide-react';
import { DataSourceNotice } from '../components/DataSourceNotice';
import { MatchGroupList } from '../components/MatchRow';
import { StandingsTable } from '../components/StandingsTable';
import { WorldCountriesExplorer } from '../components/WorldCountriesExplorer';
import { fetchLeagueDetail, fetchWorldCountries } from '../lib/api';
import type { DataSourceMode, LeagueDetailPayload, WorldCountry } from '../types/football';

export function NationalTeamsPage() {
  const [worldCup, setWorldCup] = useState<LeagueDetailPayload | null>(null);
  const [nations, setNations] = useState<LeagueDetailPayload | null>(null);
  const [countries, setCountries] = useState<WorldCountry[]>([]);
  const [source, setSource] = useState<DataSourceMode>('unavailable');
  const [notice, setNotice] = useState<string | undefined>();
  const [updatedAt, setUpdatedAt] = useState<string | undefined>();
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [wcRes, nlRes, countriesRes] = await Promise.all([
        fetchLeagueDetail(1),
        fetchLeagueDetail(5),
        fetchWorldCountries(),
      ]);
      setWorldCup(wcRes.data);
      setNations(nlRes.data);
      setCountries(countriesRes.data);
      setSource(wcRes.source);
      setNotice(wcRes.notice);
      setUpdatedAt(wcRes.updatedAt);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const combinedMatches = [
    ...(worldCup?.liveMatches ?? []),
    ...(nations?.liveMatches ?? []),
    ...(worldCup?.upcomingMatches ?? []),
    ...(nations?.upcomingMatches ?? []),
    ...(worldCup?.recentMatches ?? []),
    ...(nations?.recentMatches ?? []),
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-[#00a3ff]">
            <Globe2 className="w-4 h-4" />
            <span>Fútbol internacional · Todas las federaciones FIFA</span>
          </div>
          <h1 className="text-2xl font-display font-bold text-white mt-1">
            Mundial y Países del Mundo ({countries.length || '...'})
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/paises"
            className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] text-white font-semibold text-xs inline-flex items-center gap-1.5 transition-colors"
          >
            <span>Todos los países</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
          <Link
            to="/liga/1"
            className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#0a1222] border border-[#1d2c4a] text-slate-200 hover:text-white hover:border-[#f5c451]/60 font-medium text-xs inline-flex items-center gap-1.5 transition-colors"
          >
            <span>Copa Mundial FIFA</span>
            <ChevronRight className="w-3.5 h-3.5 text-[#f5c451]" />
          </Link>
          <Link
            to="/liga/5"
            className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#0a1222] border border-[#1d2c4a] text-slate-200 hover:text-white hover:border-[#00a3ff]/60 font-medium text-xs inline-flex items-center gap-1.5 transition-colors"
          >
            <span>Nations League</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      <DataSourceNotice
        source={source}
        notice={notice}
        updatedAt={updatedAt}
        onRefresh={loadData}
        refreshing={loading}
      />

      {/* All World Countries & National Teams Explorer */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-display font-semibold text-white">
            Directorio completo de países y selecciones FIFA
          </h2>
          <Link to="/paises" className="text-xs text-[#f5c451] hover:underline font-semibold">
            Abrir vista completa →
          </Link>
        </div>
        <WorldCountriesExplorer countries={countries} loading={loading} />
      </section>

      {!loading && (
        <>
          <section className="space-y-3">
            <h2 className="text-base font-display font-semibold text-white">
              Partidos de selecciones y clasificatorios
            </h2>
            <MatchGroupList
              matches={combinedMatches}
              emptyTitle="No hay partidos de selecciones en la ventana actual"
            />
          </section>

          {worldCup && worldCup.standings.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-base font-display font-semibold text-white">
                Clasificación Mundial · Copa Mundial FIFA (Todos los grupos)
              </h2>
              <StandingsTable
                standings={worldCup.standings}
                standingGroups={worldCup.standingGroups}
              />
            </section>
          )}

          {nations && nations.standings.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-base font-display font-semibold text-white">
                Clasificación UEFA Nations League
              </h2>
              <StandingsTable
                standings={nations.standings}
                standingGroups={nations.standingGroups}
              />
            </section>
          )}
        </>
      )}
    </div>
  );
}
