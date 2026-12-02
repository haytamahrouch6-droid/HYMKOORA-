import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Globe2, ListOrdered, Search, Star, Trophy } from 'lucide-react';
import { LeagueBadge } from '../components/BrandLogo';
import { DataSourceNotice } from '../components/DataSourceNotice';
import { StandingsTable } from '../components/StandingsTable';
import { useFavorites } from '../context/FavoritesContext';
import { fetchLeagueDetail, fetchLeagues } from '../lib/api';
import { HYMKOORA_AI_PHOTOS } from '../lib/editorialImages';
import { getCountryFlag } from '../lib/flags';
import {
  COMPETICIONES_36,
  COMPETICIONES_36_IDS,
  getOfficialLeagueLogo,
  PRINCIPAL_COMPETITION_LOGOS,
  PRINCIPAL_LEAGUE_IDS,
} from '../lib/leagueLogos';
import type { DataSourceMode, League, LeagueCategory, StandingRow } from '../types/football';

const CATEGORY_LABELS: Record<LeagueCategory, string> = {
  'top-leagues': 'Ligas Principales (🇲🇦 · 🇪🇸 · 🇬🇧 · 🇫🇷 · 🇮🇹 · 🇩🇪)',
  european: 'Champions League, Europa League y Copas Continentales',
  'national-teams': 'Mundial y Selecciones Internacionales',
  cups: 'Ligas del Mundo, 2.ª Divisiones, Femenino y Copas',
};

const SECOND_TIER_REGEX =
  /(hypermotion|laliga 2|championship|2\. bundesliga|serie b|ligue 2|botola 2|eerste divisie|league one|league two|expansión|primera nacional|usl|série b|segunda|primera federación|1\.ª rfef)/i;
const WOMEN_LEAGUE_REGEX = /(femenin|women|liga f|wsl|nwsl|uwcl|première ligue)/i;

const PRIORITY_COUNTRY_CHIPS = [
  { id: 'all', label: '🌍 Todas' },
  { id: '__36__', label: '🏆 Oficiales (38)' },
  { id: '__principal__', label: '⭐ Principales (15)' },
  { id: '__men__', label: '⚽ Masculinas' },
  { id: '__women__', label: '👩 Femeninas' },
  { id: '__second_tier__', label: '2.ª División / Ascenso' },
  { id: 'Europa', label: '🇪🇺 Europa' },
  { id: 'España', label: '🇪🇸 España' },
  { id: 'Inglaterra', label: '🇬🇧 Inglaterra' },
  { id: 'Alemania', label: '🇩🇪 Alemania' },
  { id: 'Italia', label: '🇮🇹 Italia' },
  { id: 'Francia', label: '🇫🇷 Francia' },
  { id: 'Portugal', label: '🇵🇹 Portugal' },
  { id: 'Países Bajos', label: '🇳🇱 Países Bajos' },
  { id: 'Marruecos', label: '🇲🇦 Marruecos' },
  { id: 'Brasil', label: '🇧🇷 Brasil' },
  { id: 'Argentina', label: '🇦🇷 Argentina' },
  { id: 'EE. UU.', label: '🇺🇸 EE. UU.' },
  { id: 'México', label: '🇲🇽 México' },
  { id: 'Arabia Saudí', label: '🇸🇦 Arabia Saudí' },
  { id: '__america__', label: '🌎 América' },
  { id: 'África', label: '🌍 África' },
  { id: 'Asia', label: '🌏 Asia' },
  { id: '__oceania__', label: '🌏 Oceanía' },
];

export function LeaguesDirectoryPage({ standingsMode = false }: { standingsMode?: boolean }) {
  const [leagues, setLeagues] = useState<League[]>([]);
  const [source, setSource] = useState<DataSourceMode>('unavailable');
  const [notice, setNotice] = useState<string | undefined>();
  const [updatedAt, setUpdatedAt] = useState<string | undefined>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [leagueQuery, setLeagueQuery] = useState('');
  const [countryFilter, setCountryFilter] = useState<string>('all');
  const [groupBy, setGroupBy] = useState<'country' | 'category'>('country');

  // For Clasificaciones hub mode (default to Copa Mundial FIFA / Mundial, id=1)
  const [selectedStandingLeagueId, setSelectedStandingLeagueId] = useState<number>(1);
  const [standings, setStandings] = useState<StandingRow[]>([]);
  const [standingGroups, setStandingGroups] = useState<
    { groupName: string; rows: StandingRow[] }[] | undefined
  >();
  const [standingsLoading, setStandingsLoading] = useState(false);

  const { isFavoriteLeague, toggleFavoriteLeague } = useFavorites();

  const loadLeagues = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchLeagues();
      setLeagues(res.data);
      setSource(res.source);
      setNotice(res.notice);
      setUpdatedAt(res.updatedAt);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar competiciones.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadLeagues();
  }, [loadLeagues]);

  useEffect(() => {
    if (!standingsMode) return;
    let cancelled = false;
    setStandingsLoading(true);
    fetchLeagueDetail(selectedStandingLeagueId)
      .then((res) => {
        if (!cancelled) {
          setStandings(res.data?.standings ?? []);
          setStandingGroups(res.data?.standingGroups);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setStandings([]);
          setStandingGroups(undefined);
        }
      })
      .finally(() => {
        if (!cancelled) setStandingsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [standingsMode, selectedStandingLeagueId]);

  const categories: LeagueCategory[] = ['top-leagues', 'european', 'national-teams', 'cups'];

  const isWomensLeague = (l: League) => WOMEN_LEAGUE_REGEX.test(`${l.name} ${l.shortName}`);

  const filteredLeagues = useMemo(() => {
    const q = leagueQuery.trim().toLowerCase();
    return leagues.filter((l) => {
      if (countryFilter === '__36__') {
        if (!COMPETICIONES_36_IDS.has(l.id)) return false;
      } else if (countryFilter === '__principal__') {
        if (!PRINCIPAL_LEAGUE_IDS.has(l.id)) return false;
      } else if (countryFilter === '__women__') {
        if (!isWomensLeague(l)) return false;
      } else if (countryFilter === '__men__') {
        if (isWomensLeague(l)) return false;
      } else if (countryFilter === '__second_tier__') {
        const hay = `${l.name} ${l.shortName}`;
        if (!SECOND_TIER_REGEX.test(hay)) return false;
      } else if (countryFilter === '__oceania__') {
        if (!['Australia', 'Nueva Zelanda', 'Oceanía'].includes(l.country)) return false;
      } else if (countryFilter === '__america__') {
        if (
          ![
            'Sudamérica',
            'Norteamérica',
            'Argentina',
            'Brasil',
            'Estados Unidos',
            'EE. UU.',
            'México',
            'Colombia',
            'Chile',
            'Uruguay',
            'Perú',
            'Ecuador',
            'Paraguay',
            'Venezuela',
            'Bolivia',
            'Canadá',
            'Costa Rica',
            'Honduras',
            'América',
          ].includes(l.country)
        ) {
          return false;
        }
      } else if (countryFilter !== 'all' && l.country !== countryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        l.name.toLowerCase().includes(q) ||
        l.shortName.toLowerCase().includes(q) ||
        l.country.toLowerCase().includes(q)
      );
    });
  }, [leagues, leagueQuery, countryFilter]);

  const standingLeagues = useMemo(() => {
    const list = filteredLeagues.filter((l) => l.standingsAvailable);
    const priority = new Map<number, number>([
      [1, 0],
      [200, 1],
      [201, 2],
      [140, 3],
      [141, 4],
      [39, 5],
      [40, 6],
      [61, 7],
      [62, 8],
      [135, 9],
      [136, 10],
      [78, 11],
      [2, 12],
      [3, 13],
      [848, 14],
      [5, 15],
    ]);
    return [...list].sort((a, b) => {
      const pa = priority.get(a.id) ?? 99;
      const pb = priority.get(b.id) ?? 99;
      if (pa !== pb) return pa - pb;
      return a.name.localeCompare(b.name);
    });
  }, [filteredLeagues]);

  const leaguesByCountry = useMemo(() => {
    const map = new Map<string, { country: string; countryCode: string; items: League[] }>();
    for (const l of filteredLeagues) {
      const existing = map.get(l.country);
      if (existing) {
        existing.items.push(l);
      } else {
        map.set(l.country, { country: l.country, countryCode: l.countryCode, items: [l] });
      }
    }
    const countryOrder = new Map<string, number>([
      ['Europa', 0],
      ['España', 1],
      ['Inglaterra', 2],
      ['Alemania', 3],
      ['Italia', 4],
      ['Francia', 5],
      ['Portugal', 6],
      ['Países Bajos', 7],
      ['Marruecos', 8],
      ['Brasil', 9],
      ['Argentina', 10],
      ['EE. UU.', 11],
      ['México', 12],
      ['Arabia Saudí', 13],
      ['Selecciones', 14],
      ['Selecciones Europa', 15],
    ]);
    return Array.from(map.values()).sort((a, b) => {
      const oa = countryOrder.get(a.country) ?? 99;
      const ob = countryOrder.get(b.country) ?? 99;
      if (oa !== ob) return oa - ob;
      return a.country.localeCompare(b.country, 'es');
    });
  }, [filteredLeagues]);

  const showPrincipalShowcase =
    !standingsMode && !leagueQuery.trim() && (countryFilter === 'all' || countryFilter === '__principal__');

  const renderLeagueLogoCard = (league: League) => {
    const fav = isFavoriteLeague(league.id);
    const targetUrl = standingsMode ? `/liga/${league.id}?tab=standings` : `/liga/${league.id}`;
    const women = isWomensLeague(league);
    const resolvedLogo = getOfficialLeagueLogo(league.id, league.logo);

    return (
      <div
        key={league.id}
        className="group relative rounded-2xl bg-[#05080f] hover:bg-[#0d182d] border border-[#1d2c4a] hover:border-[#00a3ff] transition-colors flex flex-col justify-between p-3.5 sm:p-4"
      >
        <button
          type="button"
          onClick={() => toggleFavoriteLeague(league.id)}
          className="absolute top-2.5 right-2.5 min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-slate-400 hover:text-[#f5c451] hover:bg-[#0a1222] transition-colors z-10"
          aria-label={fav ? 'Quitar competición de favoritos' : 'Añadir competición a favoritos'}
        >
          <Star className={`w-4 h-4 ${fav ? 'text-[#f5c451] fill-[#f5c451]' : ''}`} />
        </button>

        <Link to={targetUrl} className="flex flex-col items-center text-center gap-3 pt-1">
          <LeagueBadge
            leagueId={league.id}
            name={league.name}
            country={league.country}
            countryCode={league.countryCode}
            logo={resolvedLogo}
            size="xl"
          />

          <div className="min-w-0 w-full space-y-1">
            <h3 className="text-xs sm:text-sm font-display font-bold text-white group-hover:text-[#00a3ff] transition-colors line-clamp-2 leading-snug">
              {league.name}
            </h3>
            <div className="text-[11px] text-slate-400 flex items-center justify-center gap-1.5 truncate">
              <span aria-hidden="true">{getCountryFlag(league.country, league.countryCode)}</span>
              <span className="truncate">{league.country}</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#60aaff] font-medium">
                {women ? 'Femenino' : league.category === 'national-teams' ? 'Selecciones' : 'Masculino'}
              </span>
            </div>
          </div>
        </Link>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="hym-electric-surface relative overflow-hidden rounded-2xl border border-[#00a3ff]/40 bg-[#05080f] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <img
          src={standingsMode ? HYMKOORA_AI_PHOTOS.international : HYMKOORA_AI_PHOTOS.champions}
          alt={standingsMode ? 'Clasificaciones mundiales HYMKOORA' : 'Logos oficiales de todas las ligas HYMKOORA'}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-35 pointer-events-none select-none"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#05080f]/95 via-[#05080f]/85 to-[#003388]/75 pointer-events-none"
        />

        <div className="relative z-10 max-w-2xl">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#00a3ff]">
            {standingsMode ? <ListOrdered className="w-4 h-4" /> : <Trophy className="w-4 h-4" />}
            <span>
              {standingsMode
                ? 'Clasificación mundial y tablas oficiales de todas las ligas'
                : 'Fuentes oficiales autorizadas · Competiciones masculinas y femeninas'}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-white mt-1">
            {standingsMode
              ? 'Clasificación Mundial y Ligas'
              : `Logos oficiales de todas las ligas (${leagues.length})`}
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-1">
            Pulsa cualquier logotipo oficial para abrir la ficha completa, partidos, clasificación, goles y equipos de esa competición.
          </p>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-[#00a3ff] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={leagueQuery}
              onChange={(e) => setLeagueQuery(e.target.value)}
              placeholder="Buscar liga, competición o país..."
              aria-label="Buscador de ligas"
              className="w-full min-h-[40px] pl-9 pr-3 rounded-[10px] bg-[#05080f]/95 border border-[#00a3ff]/50 text-xs sm:text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#00a3ff]"
            />
          </div>
        </div>
      </section>

      <DataSourceNotice
        source={source}
        notice={notice}
        updatedAt={updatedAt}
        onRefresh={loadLeagues}
        refreshing={loading}
      />

      {standingsMode && standingLeagues.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {standingLeagues.map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => setSelectedStandingLeagueId(l.id)}
                className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border transition-colors inline-flex items-center gap-2 ${
                  selectedStandingLeagueId === l.id
                    ? 'bg-[#0066ff] text-white border-[#00a3ff] font-semibold'
                    : 'bg-[#0a1222] border-[#1d2c4a] text-slate-300 hover:text-white'
                }`}
              >
                <LeagueBadge
                  leagueId={l.id}
                  name={l.name}
                  country={l.country}
                  countryCode={l.countryCode}
                  logo={l.logo}
                  size="sm"
                />
                <span>{l.shortName}</span>
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-display font-semibold text-white">
              {leagues.find((l) => l.id === selectedStandingLeagueId)?.name ?? 'Clasificación'}
            </h2>
            <Link
              to={`/liga/${selectedStandingLeagueId}`}
              className="text-xs text-[#00a3ff] hover:underline inline-flex items-center gap-1 shrink-0"
            >
              <span>Ver ficha completa de la competición</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {standingsLoading ? (
            <div className="h-64 rounded-[13px] bg-[#141e30] border border-[#29374c] animate-pulse" />
          ) : (
            <StandingsTable standings={standings} standingGroups={standingGroups} />
          )}
        </section>
      )}

      {/* 36 Official Competitions Quick Showcase */}
      {!standingsMode && countryFilter === '__36__' && (
        <section className="rounded-2xl bg-[#0a1222] border border-[#00a3ff]/35 p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#1d2c4a] pb-3">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#00a3ff]">
                HYMKOORA · Todas las Ligas del Mundo
              </div>
              <h2 className="text-base sm:text-lg font-display font-extrabold text-white">
                Competiciones Oficiales ({COMPETICIONES_36.length})
              </h2>
            </div>
            <span className="text-xs text-slate-400">
              Pulsa cualquier logotipo oficial para abrir calendario, tabla, jugadores y TV
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
            {COMPETICIONES_36.map((comp) => {
              const fav = isFavoriteLeague(comp.id);
              return (
                <div
                  key={comp.id}
                  className="group relative rounded-2xl bg-[#05080f] hover:bg-[#0e1c36] border border-[#1d2c4a] hover:border-[#00a3ff] transition-colors p-3.5 flex flex-col items-center text-center"
                >
                  <button
                    type="button"
                    onClick={() => toggleFavoriteLeague(comp.id)}
                    className="absolute top-2 right-2 min-h-[30px] min-w-[30px] flex items-center justify-center rounded-lg text-slate-400 hover:text-[#f5c451] transition-colors"
                    aria-label={fav ? 'Quitar de favoritos' : 'Añadir a favoritos'}
                  >
                    <Star className={`w-3.5 h-3.5 ${fav ? 'text-[#f5c451] fill-[#f5c451]' : ''}`} />
                  </button>
                  <Link
                    to={`/liga/${comp.id}`}
                    className="flex flex-col items-center text-center gap-2.5 w-full pt-1"
                  >
                    <LeagueBadge
                      leagueId={comp.id}
                      name={comp.name}
                      country={comp.country}
                      countryCode={comp.countryCode}
                      logo={comp.logo}
                      size="lg"
                    />
                    <div className="min-w-0 w-full space-y-0.5">
                      <div className="text-xs font-display font-bold text-white group-hover:text-[#00a3ff] transition-colors line-clamp-2 leading-snug">
                        {comp.name}
                      </div>
                      <div className="text-[10px] text-slate-400 truncate">
                        {comp.country} · {comp.group}
                      </div>
                    </div>
                  </Link>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Priority 15 Principal Competitions Logo Showcase */}
      {showPrincipalShowcase && (
        <section className="rounded-2xl bg-[#0a1222] border border-[#1d2c4a] p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#1d2c4a] pb-3">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#00a3ff]">
                Selección destacada HYMKOORA
              </div>
              <h2 className="text-base sm:text-lg font-display font-extrabold text-white">
                Competiciones principales del mundo (15)
              </h2>
            </div>
            <span className="text-xs text-slate-400">
              Pulsa un logotipo para abrir su ficha oficial
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
            {PRINCIPAL_COMPETITION_LOGOS.map((comp) => {
              const fav = isFavoriteLeague(comp.id);
              return (
                <div
                  key={comp.id}
                  className="group relative rounded-2xl bg-[#05080f] hover:bg-[#0e1c36] border border-[#1d2c4a] hover:border-[#00a3ff] transition-colors p-4 flex flex-col items-center text-center"
                >
                  <button
                    type="button"
                    onClick={() => toggleFavoriteLeague(comp.id)}
                    className="absolute top-2.5 right-2.5 min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg text-slate-400 hover:text-[#f5c451] transition-colors"
                    aria-label={fav ? 'Quitar de favoritos' : 'Añadir a favoritos'}
                  >
                    <Star className={`w-4 h-4 ${fav ? 'text-[#f5c451] fill-[#f5c451]' : ''}`} />
                  </button>

                  <Link
                    to={`/liga/${comp.id}`}
                    className="flex flex-col items-center text-center gap-3 w-full"
                  >
                    <LeagueBadge
                      leagueId={comp.id}
                      name={comp.name}
                      country={comp.country}
                      countryCode={comp.countryCode}
                      logo={comp.logo}
                      size="2xl"
                    />
                    <div className="min-w-0 w-full space-y-1">
                      <div className="text-xs sm:text-sm font-display font-bold text-white group-hover:text-[#00a3ff] transition-colors line-clamp-2 leading-snug">
                        {comp.name}
                      </div>
                      <div className="text-[11px] text-slate-400 flex items-center justify-center gap-1">
                        <span aria-hidden="true">{getCountryFlag(comp.country, comp.countryCode)}</span>
                        <span>{comp.country}</span>
                      </div>
                    </div>
                  </Link>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => (
            <div key={i} className="h-44 rounded-2xl bg-[#0a1222] border border-[#1d2c4a] animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <div className="p-6 rounded-[13px] bg-[#0a1222] border border-red-500/30 text-sm text-red-300">
          {error}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Country, Gender & Category Filter Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {PRIORITY_COUNTRY_CHIPS.map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => setCountryFilter(chip.id)}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
                  countryFilter === chip.id
                    ? 'bg-[#0066ff] text-white border-[#00a3ff] font-semibold'
                    : 'bg-[#0a1222] border-[#1d2c4a] text-slate-300 hover:text-white'
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>

          {/* Grouping switch & quick links */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-[13px] bg-[#0a1222] border border-[#1d2c4a]">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setGroupBy('country')}
                className={`min-h-[36px] px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                  groupBy === 'country'
                    ? 'bg-[#0066ff] text-white font-semibold'
                    : 'bg-[#05080f] text-slate-300 hover:text-white'
                }`}
              >
                Por país y competición ({leaguesByCountry.length})
              </button>
              <button
                type="button"
                onClick={() => setGroupBy('category')}
                className={`min-h-[36px] px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                  groupBy === 'category'
                    ? 'bg-[#0066ff] text-white font-semibold'
                    : 'bg-[#05080f] text-slate-300 hover:text-white'
                }`}
              >
                Por categoría
              </button>
              <span className="text-xs font-mono text-slate-400 px-2 tabular-nums">
                {filteredLeagues.length} ligas
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
              <Link
                to="/futbol-femenino"
                className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-[#05080f] border border-[#1d2c4a] text-slate-200 hover:border-[#00a3ff]/60 hover:text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <span>Fútbol femenino</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                to="/paises"
                className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-[#0066ff]/15 border border-[#00a3ff]/50 text-[#00a3ff] hover:bg-[#0066ff]/25 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Globe2 className="w-3.5 h-3.5" />
                <span>Países del mundo</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {filteredLeagues.length === 0 ? (
            <div className="p-8 rounded-2xl bg-[#0a1222] border border-[#1d2c4a] text-center space-y-2">
              <p className="text-sm font-semibold text-white">
                No se encontraron ligas con ese criterio de búsqueda
              </p>
              <button
                type="button"
                onClick={() => {
                  setLeagueQuery('');
                  setCountryFilter('all');
                }}
                className="min-h-[36px] px-4 py-1.5 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] text-white text-xs font-bold transition-colors"
              >
                Mostrar todas las ligas
              </button>
            </div>
          ) : groupBy === 'category' ? (
            categories.map((cat) => {
              const items = filteredLeagues.filter((l) => l.category === cat);
              if (items.length === 0) return null;
              return (
                <section key={cat} className="space-y-3">
                  <h2 className="text-sm font-semibold text-slate-200 border-b border-[#1d2c4a] pb-2 flex items-center justify-between">
                    <span>{CATEGORY_LABELS[cat]}</span>
                    <span className="text-xs font-mono text-[#00a3ff] tabular-nums">{items.length}</span>
                  </h2>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
                    {items.map(renderLeagueLogoCard)}
                  </div>
                </section>
              );
            })
          ) : (
            leaguesByCountry.map((group) => (
              <section key={group.country} className="space-y-3">
                <h2 className="text-sm sm:text-base font-display font-bold text-white border-b border-[#1d2c4a] pb-2 flex items-center justify-between">
                  <span className="inline-flex items-center gap-2">
                    <span aria-hidden="true" className="text-lg leading-none">
                      {getCountryFlag(group.country, group.countryCode)}
                    </span>
                    <span>{group.country}</span>
                  </span>
                  <span className="text-xs font-mono text-slate-400 tabular-nums">
                    {group.items.length} {group.items.length === 1 ? 'competición' : 'competiciones'}
                  </span>
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
                  {group.items.map(renderLeagueLogoCard)}
                </div>
              </section>
            ))
          )}
        </div>
      )}
    </div>
  );
}
