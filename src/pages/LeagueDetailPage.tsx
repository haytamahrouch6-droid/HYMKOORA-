import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  Calculator,
  CheckCircle2,
  Clock,
  ExternalLink,
  Newspaper,
  RotateCcw,
  Search,
  Star,
  Tv,
  Users,
} from 'lucide-react';
import { LeagueBadge, TeamBadge } from '../components/BrandLogo';
import { DataSourceNotice } from '../components/DataSourceNotice';
import { MatchGroupList } from '../components/MatchRow';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { StandingsTable } from '../components/StandingsTable';
import { WorldGoalsFeed } from '../components/WorldGoalsFeed';
import { useFavorites } from '../context/FavoritesContext';
import { useLocale } from '../context/LocaleContext';
import {
  fetchLeagueDetail,
  fetchLineupsDirectory,
  fetchNews,
  fetchPlayersDirectory,
  fetchWorldFootballStats,
} from '../lib/api';
import {
  COUNTRY_BROADCAST_ZONES,
  getCountryBroadcastChannels,
  OFFICIAL_PLATFORMS,
} from '../lib/broadcast';
import { HYMKOORA_AI_PHOTOS } from '../lib/editorialImages';
import { getCountryFlag } from '../lib/flags';
import {
  sanitizarGoles,
  simularClasificacionSobreBase,
  type CalculatorMatchInput,
  type TieBreakerMode,
} from '../lib/standingsCalculator';
import type {
  DataSourceMode,
  LeagueDetailPayload,
  LineupMatchItem,
  NewsArticleItem,
  WorldPlayerItem,
  WorldStatPlayerEntry,
} from '../types/football';

type LeagueTab =
  | 'overview'
  | 'standings'
  | 'teams'
  | 'players'
  | 'lineups'
  | 'scorers'
  | 'news'
  | 'tv';

const VALID_LEAGUE_TABS: LeagueTab[] = [
  'overview',
  'standings',
  'teams',
  'players',
  'lineups',
  'scorers',
  'news',
  'tv',
];

export function LeagueDetailPage() {
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const leagueId = Number(id);
  const { broadcastCountryCode } = useLocale();
  const initialTab = (searchParams.get('tab') as LeagueTab | null) ?? 'overview';
  const [tab, setTab] = useState<LeagueTab>(
    VALID_LEAGUE_TABS.includes(initialTab) ? initialTab : 'overview',
  );
  const [payload, setPayload] = useState<LeagueDetailPayload | null>(null);
  const [source, setSource] = useState<DataSourceMode>('unavailable');
  const [notice, setNotice] = useState<string | undefined>();
  const [updatedAt, setUpdatedAt] = useState<string | undefined>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [matchStatusFilter, setMatchStatusFilter] = useState<'all' | 'live' | 'upcoming' | 'finished'>('all');
  const [selectedRound, setSelectedRound] = useState<string>('all');
  const [simMode, setSimMode] = useState(false);
  const [simTieBreaker, setSimTieBreaker] = useState<TieBreakerMode>('standard');
  const [simFixtures, setSimFixtures] = useState<CalculatorMatchInput[]>([]);

  // Per-league extra sections (Functions 8, 9, 12, 13, 14)
  const [leaguePlayers, setLeaguePlayers] = useState<WorldPlayerItem[]>([]);
  const [playersLoading, setPlayersLoading] = useState(false);
  const [playersSearch, setPlayersSearch] = useState('');
  const [playersPosFilter, setPlayersPosFilter] = useState<string>('all');

  const [leagueLineups, setLeagueLineups] = useState<LineupMatchItem[]>([]);
  const [lineupsLoading, setLineupsLoading] = useState(false);

  const [cardsLeaderboard, setCardsLeaderboard] = useState<WorldStatPlayerEntry[]>([]);
  const [disciplineLoading, setDisciplineLoading] = useState(false);

  const [newsItems, setNewsItems] = useState<NewsArticleItem[]>([]);
  const [newsLoading, setNewsLoading] = useState(false);

  const [tvCountry, setTvCountry] = useState<string>(broadcastCountryCode || 'ES');

  useEffect(() => {
    setTvCountry(broadcastCountryCode || 'ES');
  }, [broadcastCountryCode]);

  useEffect(() => {
    const paramTab = searchParams.get('tab') as LeagueTab | null;
    if (paramTab && VALID_LEAGUE_TABS.includes(paramTab)) {
      setTab(paramTab);
    } else {
      setTab('overview');
    }
  }, [searchParams, leagueId]);

  useEffect(() => {
    setMatchStatusFilter('all');
    setSelectedRound('all');
    setSimMode(false);
    setSimFixtures([]);
    setLeaguePlayers([]);
    setLeagueLineups([]);
    setCardsLeaderboard([]);
    setPlayersSearch('');
    setPlayersPosFilter('all');
  }, [leagueId]);

  const handleSelectTab = (next: LeagueTab) => {
    setTab(next);
    if (next === 'overview') setSearchParams({});
    else setSearchParams({ tab: next });
  };

  const { isFavoriteLeague, toggleFavoriteLeague } = useFavorites();

  const loadLeague = useCallback(async (silent = false) => {
    if (!Number.isInteger(leagueId) || leagueId <= 0) {
      setError('Competición no válida.');
      setLoading(false);
      return;
    }
    if (!silent) {
      setLoading(true);
      setError(null);
    }
    try {
      const res = await fetchLeagueDetail(leagueId);
      setPayload(res.data);
      setSource(res.source);
      setNotice(res.notice);
      setUpdatedAt(res.updatedAt);
    } catch (err) {
      if (!silent) {
        setError(err instanceof Error ? err.message : 'No se pudo cargar la competición.');
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, [leagueId]);

  useEffect(() => {
    void loadLeague(false);
    const id = setInterval(() => {
      void loadLeague(true);
    }, 45_000);
    return () => clearInterval(id);
  }, [loadLeague]);

  useEffect(() => {
    if (!Number.isInteger(leagueId) || leagueId <= 0) return;
    let cancelled = false;

    if (tab === 'players' && leaguePlayers.length === 0) {
      setPlayersLoading(true);
      fetchPlayersDirectory({ leagueId })
        .then((res) => {
          if (!cancelled) setLeaguePlayers(res.data?.players ?? []);
        })
        .catch(() => {
          if (!cancelled) setLeaguePlayers([]);
        })
        .finally(() => {
          if (!cancelled) setPlayersLoading(false);
        });
    }

    if (tab === 'lineups' && leagueLineups.length === 0) {
      setLineupsLoading(true);
      fetchLineupsDirectory({ leagueId })
        .then((res) => {
          if (!cancelled) setLeagueLineups(res.data?.matches ?? []);
        })
        .catch(() => {
          if (!cancelled) setLeagueLineups([]);
        })
        .finally(() => {
          if (!cancelled) setLineupsLoading(false);
        });
    }

    if (tab === 'scorers' && cardsLeaderboard.length === 0) {
      setDisciplineLoading(true);
      fetchWorldFootballStats({ leagueId })
        .then((res) => {
          if (!cancelled) {
            setCardsLeaderboard(
              res.data?.cardsLeaderboard?.length
                ? res.data.cardsLeaderboard
                : res.data?.disciplineLeaderboard ?? [],
            );
          }
        })
        .catch(() => {
          if (!cancelled) setCardsLeaderboard([]);
        })
        .finally(() => {
          if (!cancelled) setDisciplineLoading(false);
        });
    }

    if (tab === 'news' && newsItems.length === 0) {
      setNewsLoading(true);
      fetchNews()
        .then((res) => {
          if (!cancelled) setNewsItems(res.data ?? []);
        })
        .catch(() => {
          if (!cancelled) setNewsItems([]);
        })
        .finally(() => {
          if (!cancelled) setNewsLoading(false);
        });
    }

    return () => {
      cancelled = true;
    };
  }, [
    tab,
    leagueId,
    leaguePlayers.length,
    leagueLineups.length,
    cardsLeaderboard.length,
    newsItems.length,
  ]);

  const liveMatches = useMemo(() => payload?.liveMatches ?? [], [payload?.liveMatches]);
  const upcomingMatches = useMemo(() => payload?.upcomingMatches ?? [], [payload?.upcomingMatches]);
  const recentMatches = useMemo(() => payload?.recentMatches ?? [], [payload?.recentMatches]);

  const allMatches = useMemo(
    () => [...liveMatches, ...upcomingMatches, ...recentMatches],
    [liveMatches, upcomingMatches, recentMatches],
  );
  const availableRounds = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const m of allMatches) {
      const r = (m.round ?? '').trim();
      if (r && !seen.has(r)) {
        seen.add(r);
        list.push(r);
      }
    }
    return list;
  }, [allMatches]);

  const filteredOverviewMatches = useMemo(() => {
    return allMatches.filter((m) => {
      if (selectedRound !== 'all' && (m.round ?? '').trim() !== selectedRound) return false;
      if (matchStatusFilter === 'live') {
        return ['LIVE', '1H', 'HT', '2H', 'ET', 'P'].includes(m.statusShort);
      }
      if (matchStatusFilter === 'upcoming') {
        return m.statusShort === 'NS' || m.statusShort === 'PST';
      }
      if (matchStatusFilter === 'finished') {
        return ['FT', 'AET', 'PEN'].includes(m.statusShort);
      }
      return true;
    });
  }, [allMatches, matchStatusFilter, selectedRound]);

  const baseSimFixtures = useMemo<CalculatorMatchInput[]>(() => {
    const candidates = [...liveMatches, ...upcomingMatches].slice(0, 16);
    return candidates.map((m, idx) => {
      const roundNum = Number.parseInt((m.round ?? '').replace(/\D+/g, ''), 10);
      return {
        id: `lg_${m.id}`,
        matchday: Number.isFinite(roundNum) && roundNum > 0 ? Math.min(99, roundNum) : idx + 1,
        homeTeam: m.homeTeam.name,
        awayTeam: m.awayTeam.name,
        homeGoals: sanitizarGoles(m.homeScore ?? 0),
        awayGoals: sanitizarGoles(m.awayScore ?? 0),
        played: false,
      };
    });
  }, [liveMatches, upcomingMatches]);

  useEffect(() => {
    setSimFixtures((prev) => {
      if (
        prev.length === baseSimFixtures.length &&
        prev.every((item, idx) => item.id === baseSimFixtures[idx]?.id)
      ) {
        return prev;
      }
      return baseSimFixtures;
    });
  }, [baseSimFixtures]);

  const simulatedDisplayStandings = useMemo(() => {
    if (!simMode || !payload?.standings || payload.standings.length === 0) {
      return payload?.standings ?? [];
    }
    return simularClasificacionSobreBase(payload.standings, simFixtures, {
      tieBreaker: simTieBreaker,
    });
  }, [simMode, payload?.standings, simFixtures, simTieBreaker]);

  const simulatedStandingGroups = useMemo(() => {
    if (!simMode || !payload?.standingGroups || payload.standingGroups.length <= 1) {
      return payload?.standingGroups;
    }
    return payload.standingGroups.map((grp) => ({
      groupName: grp.groupName,
      rows: simularClasificacionSobreBase(grp.rows, simFixtures, {
        tieBreaker: simTieBreaker,
      }),
    }));
  }, [simMode, payload?.standingGroups, simFixtures, simTieBreaker]);

  const activeSimCount = simFixtures.filter((f) => f.played).length;

  const filteredLeaguePlayers = useMemo(() => {
    const q = playersSearch.trim().toLowerCase();
    return leaguePlayers.filter((p) => {
      if (playersPosFilter !== 'all' && p.positionGroup !== playersPosFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.teamName.toLowerCase().includes(q) ||
        String(p.jerseyNumber ?? '').includes(q)
      );
    });
  }, [leaguePlayers, playersSearch, playersPosFilter]);

  const { leagueNews, showingGeneralNewsFallback } = useMemo(() => {
    if (!payload) return { leagueNews: [] as NewsArticleItem[], showingGeneralNewsFallback: false };
    const keywords = [
      payload.league.name.toLowerCase(),
      payload.league.shortName.toLowerCase(),
      payload.league.country.toLowerCase(),
      ...(payload.teams ?? []).slice(0, 20).map((tm) => tm.name.toLowerCase()),
    ].filter((k) => k.length >= 4);

    const matched = newsItems.filter((item) => {
      const hay = `${item.title} ${item.summary} ${item.category}`.toLowerCase();
      return keywords.some((kw) => hay.includes(kw));
    });
    if (matched.length > 0) {
      return { leagueNews: matched, showingGeneralNewsFallback: false };
    }
    return { leagueNews: newsItems.slice(0, 12), showingGeneralNewsFallback: newsItems.length > 0 };
  }, [newsItems, payload]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-28 rounded-[13px] bg-[#141e30] border border-[#29374c] animate-pulse" />
        <div className="h-64 rounded-[13px] bg-[#141e30] border border-[#29374c] animate-pulse" />
      </div>
    );
  }

  if (error || !payload) {
    return (
      <div className="p-6 rounded-[13px] bg-[#141e30] border border-red-500/30 text-sm text-red-300">
        {error ?? 'No se encontró la competición solicitada.'}
      </div>
    );
  }

  const { league, standings, topScorers, teams } = payload;
  const fav = isFavoriteLeague(league.id);

  const flashscoreLeagueUrl =
    league.id === 200
      ? 'https://www.flashscore.es/futbol/marruecos/botola-gnfe1/'
      : league.id === 201
        ? 'https://www.flashscore.es/futbol/marruecos/botola-2/'
        : null;

  const leagueTeams = teams && teams.length > 0
    ? teams
    : standings.map((row) => ({
        id: row.teamId,
        name: row.teamName,
        shortCode: row.teamShortCode,
        country: league.country,
        logo: row.teamLogo,
        primaryColor: row.primaryColor,
        secondaryColor: '#0F172A',
        venue: '',
        city: '',
        coach: '',
        founded: 1900,
        leagueId: league.id,
        leagueName: league.name,
      }));

  const leagueBannerImage =
    league.id === 2 || league.id === 3 || league.id === 848
      ? HYMKOORA_AI_PHOTOS.champions
      : league.id === 140 || league.id === 141 || league.id === 143
        ? HYMKOORA_AI_PHOTOS.laliga
        : league.id === 39 || league.id === 40 || league.id === 45 || league.id === 48
          ? HYMKOORA_AI_PHOTOS.premier
          : league.category === 'national-teams' || league.id === 12 || league.id === 17 || league.id === 13
            ? HYMKOORA_AI_PHOTOS.international
            : HYMKOORA_AI_PHOTOS.results;

  return (
    <div className="space-y-5">
      {/* League Header */}
      <section className="hym-electric-surface relative overflow-hidden p-5 sm:p-6 rounded-2xl bg-[#05080f] border border-[#00a3ff]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <img
          src={leagueBannerImage}
          alt={league.name}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-40 pointer-events-none select-none"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#05080f]/95 via-[#05080f]/80 to-[#002b73]/75 pointer-events-none"
        />

        <div className="relative z-10 flex items-center gap-4 min-w-0">
          <LeagueBadge
            leagueId={league.id}
            name={league.name}
            country={league.country}
            countryCode={league.countryCode}
            logo={league.logo}
            size="lg"
          />
          <div className="min-w-0">
            <div className="text-xs text-slate-300 flex items-center gap-1.5">
              <span aria-hidden="true">{getCountryFlag(league.country, league.countryCode)}</span>
              <span>{league.country} · Temporada {league.season}</span>
            </div>
            <h1 className="text-2xl font-display font-extrabold text-white truncate mt-0.5">
              {league.name}
            </h1>
          </div>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-2 shrink-0">
          {flashscoreLeagueUrl && (
            <a
              href={flashscoreLeagueUrl}
              target="_blank"
              rel="noreferrer"
              className="min-h-[42px] px-3.5 py-2 rounded-lg bg-[#05080f]/85 border border-[#00a3ff]/40 hover:border-[#00a3ff] text-xs font-medium text-slate-100 hover:text-white inline-flex items-center gap-1.5 transition-colors"
            >
              <span>Ver en Flashscore.es</span>
              <ExternalLink className="w-3.5 h-3.5 text-[#00a3ff]" />
            </a>
          )}
          <button
            type="button"
            onClick={() => toggleFavoriteLeague(league.id)}
            className={`min-h-[42px] px-4 py-2 rounded-lg border text-xs font-medium inline-flex items-center gap-2 transition-colors shrink-0 ${
              fav
                ? 'bg-[#0066ff] border-[#00a3ff] text-white'
                : 'bg-[#05080f]/85 border-[#29374c] text-slate-200 hover:text-white'
            }`}
          >
            <Star className={`w-4 h-4 ${fav ? 'fill-white text-white' : ''}`} />
            <span>{fav ? 'Competición seguida' : 'Seguir competición'}</span>
          </button>
        </div>
      </section>

      <DataSourceNotice
        source={source}
        notice={notice}
        updatedAt={updatedAt}
        onRefresh={() => void loadLeague(false)}
        refreshing={loading}
      />

      {/* Tabs */}
      <div className="flex items-center gap-1 p-1 rounded-lg bg-[#05080f] border border-[#1d2c4a] w-fit overflow-x-auto max-w-full">
        {(
          [
            ['overview', 'Vista general'],
            ['standings', 'Clasificación'],
            ['teams', `Equipos (${leagueTeams.length})`],
            ['players', 'Jugadores'],
            ['lineups', 'Alineaciones'],
            ['scorers', 'Goleadores y Tarjetas'],
            ['news', 'Noticias'],
            ['tv', 'TV y Plataformas'],
          ] as [LeagueTab, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => handleSelectTab(key)}
            className={`min-h-[36px] px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
              tab === key
                ? 'bg-[#0066ff] text-white font-semibold'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <h2 className="text-base font-display font-semibold text-white">
                Jornada y partidos ({filteredOverviewMatches.length})
              </h2>

              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ['all', `Todos (${allMatches.length})`],
                    ['live', `En directo (${liveMatches.length})`],
                    ['upcoming', `Próximos (${upcomingMatches.length})`],
                    ['finished', `Resultados (${recentMatches.length})`],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setMatchStatusFilter(key)}
                    className={`min-h-[32px] px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                      matchStatusFilter === key
                        ? 'bg-[#0066ff] text-white font-semibold'
                        : 'bg-[#0a1222] border border-[#1d2c4a] text-slate-300 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}

                {availableRounds.length > 1 && (
                  <select
                    value={selectedRound}
                    onChange={(e) => setSelectedRound(e.target.value)}
                    aria-label="Filtrar por jornada"
                    className="min-h-[32px] px-2.5 py-1 rounded-md bg-[#0a1222] border border-[#1d2c4a] text-xs font-medium text-slate-200 focus:outline-none focus:border-[#00a3ff]"
                  >
                    <option value="all">Todas las jornadas ({availableRounds.length})</option>
                    {availableRounds.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            <MatchGroupList
              matches={filteredOverviewMatches}
              emptyTitle="Sin partidos registrados en este filtro"
            />
          </div>

          {standings.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-display font-semibold text-white">Clasificación</h2>
                <div className="flex items-center gap-3">
                  {baseSimFixtures.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setSimMode(true);
                        handleSelectTab('standings');
                      }}
                      className="text-xs text-[#f5c451] hover:underline font-semibold inline-flex items-center gap-1"
                    >
                      <Calculator className="w-3.5 h-3.5" />
                      <span>Simular jornada</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleSelectTab('standings')}
                    className="text-xs text-[#00a3ff] hover:underline font-semibold"
                  >
                    Ver tabla ampliada
                  </button>
                </div>
              </div>
              <StandingsTable
                standings={standings}
                standingGroups={payload.standingGroups}
              />
            </div>
          )}
        </div>
      )}

      {tab === 'standings' && (
        <div className="space-y-4">
          {standings.length > 0 && (
            <div className="rounded-xl bg-[#0a1222] border border-[#1d2c4a] p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSimMode((v) => !v)}
                  disabled={baseSimFixtures.length === 0}
                  className={`min-h-[36px] px-3.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 ${
                    simMode
                      ? 'bg-[#0066ff] text-white'
                      : 'bg-[#05080f] border border-[#1d2c4a] text-[#00a3ff] hover:border-[#00a3ff]/60'
                  }`}
                >
                  <Calculator className="w-3.5 h-3.5" />
                  <span>{simMode ? 'Simulación activa' : 'Simular jornada'}</span>
                </button>

                {simMode && (
                  <>
                    <select
                      value={simTieBreaker}
                      onChange={(e) => setSimTieBreaker(e.target.value as TieBreakerMode)}
                      aria-label="Criterio de desempate"
                      className="min-h-[36px] px-2.5 rounded-lg bg-[#05080f] border border-[#1d2c4a] text-xs text-slate-200"
                    >
                      <option value="standard">Desempate: PTS · DIF · GF</option>
                      <option value="head_to_head">Desempate: Enfrentamiento directo</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => setSimFixtures(baseSimFixtures)}
                      className="min-h-[36px] px-3 rounded-lg bg-[#05080f] border border-[#1d2c4a] text-xs font-semibold text-slate-300 hover:text-white inline-flex items-center gap-1.5"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Restablecer tabla oficial</span>
                    </button>
                  </>
                )}
              </div>

              <div className="flex items-center gap-3 text-xs text-slate-400">
                <span>
                  {simMode
                    ? `${activeSimCount} partidos simulados · variación de puestos en tiempo real`
                    : baseSimFixtures.length > 0
                      ? `${baseSimFixtures.length} próximos partidos listos para simular`
                      : 'Sin próximos partidos pendientes para simular'}
                </span>
                <Link
                  to="/calculadora"
                  className="text-[#f5c451] hover:underline font-semibold whitespace-nowrap"
                >
                  Calculadora libre
                </Link>
              </div>
            </div>
          )}

          {simMode && simFixtures.length > 0 && (
            <div className="rounded-xl bg-[#0a1222] border border-[#1d2c4a] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-display font-bold text-white">
                  Marcadores simulados de {league.shortName} ({activeSimCount}/{simFixtures.length})
                </h2>
                <span className="text-[11px] text-slate-400">
                  Modifica los goles para recalcular la clasificación oficial sin alterar datos reales
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {simFixtures.map((fx) => (
                  <div
                    key={fx.id}
                    className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-xs ${
                      fx.played
                        ? 'bg-[#05080f] border-[#00a3ff]/60'
                        : 'bg-[#05080f]/60 border-[#1d2c4a]'
                    }`}
                  >
                    <span className="font-semibold text-white truncate flex-1 text-right">
                      {fx.homeTeam}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <input
                        type="number"
                        min={0}
                        max={99}
                        aria-label={`Goles ${fx.homeTeam}`}
                        value={fx.homeGoals}
                        onChange={(e) => {
                          const val = sanitizarGoles(Number(e.target.value));
                          setSimFixtures((prev) =>
                            prev.map((item) =>
                              item.id === fx.id ? { ...item, homeGoals: val, played: true } : item,
                            ),
                          );
                        }}
                        className="w-11 h-7 text-center rounded bg-[#0a1222] border border-[#1d2c4a] font-mono font-bold text-white tabular-nums"
                      />
                      <span className="text-slate-500 font-mono">-</span>
                      <input
                        type="number"
                        min={0}
                        max={99}
                        aria-label={`Goles ${fx.awayTeam}`}
                        value={fx.awayGoals}
                        onChange={(e) => {
                          const val = sanitizarGoles(Number(e.target.value));
                          setSimFixtures((prev) =>
                            prev.map((item) =>
                              item.id === fx.id ? { ...item, awayGoals: val, played: true } : item,
                            ),
                          );
                        }}
                        className="w-11 h-7 text-center rounded bg-[#0a1222] border border-[#1d2c4a] font-mono font-bold text-white tabular-nums"
                      />
                    </div>
                    <span className="font-semibold text-white truncate flex-1">
                      {fx.awayTeam}
                    </span>
                    <input
                      type="checkbox"
                      aria-label={`Incluir ${fx.homeTeam} contra ${fx.awayTeam}`}
                      checked={fx.played}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setSimFixtures((prev) =>
                          prev.map((item) =>
                            item.id === fx.id ? { ...item, played: checked } : item,
                          ),
                        );
                      }}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          <StandingsTable
            standings={simMode ? simulatedDisplayStandings : standings}
            standingGroups={simMode ? simulatedStandingGroups : payload.standingGroups}
          />
        </div>
      )}

      {tab === 'teams' && (
        <section className="space-y-3">
          {leagueTeams.length === 0 ? (
            <div className="p-6 rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] text-sm text-slate-400">
              No hay escudos de equipos registrados para esta competición.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
              {leagueTeams.map((tm) => (
                <Link
                  key={tm.id}
                  to={`/equipo/${tm.id}`}
                  className="group p-3.5 rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] hover:border-[#00a3ff]/60 flex flex-col items-center text-center gap-2.5 transition-colors"
                >
                  <div className="w-16 h-16 rounded-xl bg-[#05080f] border border-[#1d2c4a] flex items-center justify-center p-2">
                    <TeamBadge
                      teamId={tm.id}
                      name={tm.name}
                      shortCode={tm.shortCode}
                      logo={tm.logo}
                      primaryColor={tm.primaryColor}
                      size="lg"
                    />
                  </div>
                  <div className="w-full min-w-0">
                    <div className="text-xs font-semibold text-white truncate group-hover:text-[#00a3ff]">
                      {tm.name}
                    </div>
                    <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                      {tm.shortCode}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      )}

      {tab === 'players' && (
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-[13px] bg-[#0a1222] border border-[#1d2c4a]">
            <div>
              <h2 className="text-base font-display font-bold text-white flex items-center gap-2">
                <Users className="w-4 h-4 text-[#00a3ff]" />
                <span>Jugadores, fotografías y dorsales · {league.shortName}</span>
              </h2>
              <p className="text-xs text-slate-400">
                Pulsa cualquier futbolista para ver su perfil completo y estadísticas oficiales.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#00a3ff] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={playersSearch}
                  onChange={(e) => setPlayersSearch(e.target.value)}
                  placeholder="Buscar jugador, club o dorsal..."
                  className="min-h-[36px] pl-8 pr-3 rounded-lg bg-[#05080f] border border-[#1d2c4a] text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-[#00a3ff]"
                />
              </div>
              <select
                value={playersPosFilter}
                onChange={(e) => setPlayersPosFilter(e.target.value)}
                aria-label="Filtrar por demarcación"
                className="min-h-[36px] px-2.5 rounded-lg bg-[#05080f] border border-[#1d2c4a] text-xs text-slate-200"
              >
                <option value="all">Todas las posiciones</option>
                <option value="Porteros">Porteros</option>
                <option value="Defensas">Defensas</option>
                <option value="Centrocampistas">Centrocampistas</option>
                <option value="Delanteros">Delanteros</option>
              </select>
            </div>
          </div>

          {playersLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="h-24 rounded-xl bg-[#0a1222] border border-[#1d2c4a] animate-pulse" />
              ))}
            </div>
          ) : filteredLeaguePlayers.length === 0 ? (
            <div className="p-6 rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] text-sm text-slate-400">
              No hay futbolistas publicados para esta competición en la fuente oficial actual.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredLeaguePlayers.slice(0, 60).map((player) => (
                <Link
                  key={player.id}
                  to={`/jugador/${player.playerId}`}
                  className="group p-3 rounded-xl bg-[#0a1222] hover:bg-[#101c33] border border-[#1d2c4a] hover:border-[#00a3ff]/60 transition-colors flex items-center gap-3"
                >
                  <PlayerAvatar
                    name={player.name}
                    photo={player.photo}
                    jerseyNumber={player.jerseyNumber}
                    size="md"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-white group-hover:text-[#00a3ff] truncate">
                        {player.name}
                      </span>
                      {player.jerseyNumber !== null && (
                        <span className="font-mono text-xs font-bold text-[#f5c451] tabular-nums shrink-0">
                          #{player.jerseyNumber}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-slate-400 truncate">
                      <TeamBadge
                        teamId={player.teamId}
                        name={player.teamName}
                        shortCode={player.teamShortCode}
                        logo={player.teamLogo ?? undefined}
                        size="sm"
                      />
                      <span className="truncate">{player.teamName}</span>
                    </div>
                    <div className="text-[11px] font-mono text-slate-400 tabular-nums">
                      {player.position} · {player.goals ?? 0}G · {player.assists ?? 0}A
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      )}

      {tab === 'lineups' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 p-4 rounded-[13px] bg-[#0a1222] border border-[#1d2c4a]">
            <div>
              <h2 className="text-base font-display font-bold text-white">
                Alineaciones confirmadas y probables · {league.shortName}
              </h2>
              <p className="text-xs text-slate-400">
                Estado oficial de las formaciones antes y durante cada encuentro.
              </p>
            </div>
            <Link
              to="/alineaciones"
              className="text-xs font-semibold text-[#00a3ff] hover:underline"
            >
              Centro global de alineaciones →
            </Link>
          </div>

          {lineupsLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-32 rounded-xl bg-[#0a1222] border border-[#1d2c4a] animate-pulse" />
              ))}
            </div>
          ) : leagueLineups.length === 0 ? (
            <div className="p-6 rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] text-sm text-slate-400">
              No hay alineaciones registradas para los partidos actuales de {league.shortName}.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {leagueLineups.map((item) => {
                const confirmed = item.lineupStatus === 'CONFIRMED';
                return (
                  <div
                    key={item.matchId}
                    className="p-4 rounded-xl bg-[#0a1222] border border-[#1d2c4a] space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono text-slate-400 tabular-nums">
                        {item.date} · {item.kickoffTime}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          confirmed ? 'text-emerald-400' : 'text-[#f5c451]'
                        }`}
                      >
                        {confirmed ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : (
                          <Clock className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {confirmed
                            ? 'Confirmada'
                            : item.lineupStatus === 'PROBABLE'
                              ? 'Probable'
                              : 'Pendiente'}
                        </span>
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 min-w-0">
                        <TeamBadge
                          teamId={item.homeTeam.id}
                          name={item.homeTeam.name}
                          shortCode={item.homeTeam.shortCode}
                          logo={item.homeTeam.logo}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-semibold text-white truncate">
                            {item.homeTeam.name}
                          </div>
                          <div className="text-[11px] font-mono text-[#00a3ff]">
                            {item.homeFormation || 'Sistema pendiente'}
                          </div>
                        </div>
                      </div>

                      <span className="font-mono text-xs font-bold text-slate-400 shrink-0 tabular-nums">
                        {item.homeScore !== null && item.awayScore !== null
                          ? `${item.homeScore} - ${item.awayScore}`
                          : 'vs'}
                      </span>

                      <div className="flex items-center gap-2 min-w-0 justify-end text-right">
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-semibold text-white truncate">
                            {item.awayTeam.name}
                          </div>
                          <div className="text-[11px] font-mono text-[#00a3ff]">
                            {item.awayFormation || 'Sistema pendiente'}
                          </div>
                        </div>
                        <TeamBadge
                          teamId={item.awayTeam.id}
                          name={item.awayTeam.name}
                          shortCode={item.awayTeam.shortCode}
                          logo={item.awayTeam.logo}
                          size="sm"
                        />
                      </div>
                    </div>

                    <div className="pt-2 border-t border-[#1d2c4a] flex items-center justify-between gap-2 text-xs">
                      <Link
                        to={`/alineaciones/${item.matchId}`}
                        className="text-[#00a3ff] hover:underline font-semibold"
                      >
                        Ver XI inicial y banquillo →
                      </Link>
                      <Link
                        to={`/partido/${item.matchId}`}
                        className="text-slate-300 hover:text-white"
                      >
                        Centro de partido
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {tab === 'scorers' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-display font-bold text-white">
                Goleadores y Asistentes · {league.name}
              </h2>
              <p className="text-xs text-slate-400">
                Estadísticas reales oficiales de la temporada {league.season}.
              </p>
            </div>
            <Link
              to="/estadisticas-mundiales"
              className="min-h-[34px] px-3 py-1.5 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
            >
              <span>Ver tarjetas, faltas y todas las ligas →</span>
            </Link>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            {/* Máximos goleadores */}
            <div className="rounded-[13px] border border-[#1d2c4a] bg-[#0a1222] overflow-hidden">
              <div className="px-4 py-3 bg-[#05080f] border-b border-[#1d2c4a] flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white">Máximos goleadores</h3>
                <span className="text-[11px] font-mono text-[#f5c451] tabular-nums">
                  {topScorers.length} jugadores
                </span>
              </div>
              {topScorers.length === 0 ? (
                <div className="p-6 text-sm text-slate-400">
                  La fuente oficial no devolvió goleadores publicados para esta competición.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#1d2c4a] text-[11px] font-medium text-slate-400">
                        <th className="py-2.5 pl-4 pr-2 w-10 text-center">#</th>
                        <th className="py-2.5 px-2">Jugador</th>
                        <th className="py-2.5 px-2">Equipo</th>
                        <th className="py-2.5 px-2 text-right font-mono">PJ</th>
                        <th className="py-2.5 px-2 text-right font-mono">Asist.</th>
                        <th className="py-2.5 pl-2 pr-4 text-right font-mono text-[#f5c451]">Goles</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1d2c4a]/80 text-xs sm:text-sm">
                      {topScorers.map((sc) => {
                        const resolvedLogo =
                          sc.teamLogo ??
                          leagueTeams.find((tm) => tm.id === sc.teamId)?.logo;
                        return (
                          <tr key={`sc-${sc.rank}-${sc.player}-${sc.teamId}`} className="hover:bg-[#101c33]">
                            <td className="py-2.5 pl-4 pr-2 text-center font-mono text-xs text-[#f5c451] font-bold tabular-nums">
                              {sc.rank}
                            </td>
                            <td className="py-2.5 px-2 font-medium text-white truncate max-w-[140px]">
                              {sc.player}
                            </td>
                            <td className="py-2.5 px-2">
                              <Link
                                to={`/equipo/${sc.teamId}`}
                                className="inline-flex items-center gap-2 text-slate-300 hover:text-[#00a3ff]"
                              >
                                <TeamBadge teamId={sc.teamId} name={sc.teamName} logo={resolvedLogo} size="sm" />
                                <span className="truncate max-w-[120px]">{sc.teamName}</span>
                              </Link>
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono text-xs text-slate-400 tabular-nums">
                              {sc.appearances || '—'}
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono text-xs text-slate-300 tabular-nums">
                              {sc.assists}
                            </td>
                            <td className="py-2.5 pl-2 pr-4 text-right font-mono text-sm font-bold text-[#00a3ff] tabular-nums">
                              {sc.goals}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Máximos asistentes */}
            <div className="rounded-[13px] border border-[#29374c] bg-[#141e30] overflow-hidden">
              <div className="px-4 py-3 bg-[#101a2b] border-b border-[#29374c] flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white">Máximos asistentes</h3>
                <span className="text-[11px] font-mono text-[#38bdf8] tabular-nums">
                  {(payload.topAssists ?? []).length} jugadores
                </span>
              </div>
              {(payload.topAssists ?? []).length === 0 ? (
                <div className="p-6 text-sm text-slate-400">
                  La fuente oficial no devolvió asistentes publicados para esta competición.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#29374c] text-[11px] font-medium text-slate-400">
                        <th className="py-2.5 pl-4 pr-2 w-10 text-center">#</th>
                        <th className="py-2.5 px-2">Jugador</th>
                        <th className="py-2.5 px-2">Equipo</th>
                        <th className="py-2.5 px-2 text-right font-mono">PJ</th>
                        <th className="py-2.5 px-2 text-right font-mono">Goles</th>
                        <th className="py-2.5 pl-2 pr-4 text-right font-mono text-white">Asist.</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#29374c]/80 text-xs sm:text-sm">
                      {(payload.topAssists ?? []).map((as) => {
                        const resolvedLogo =
                          as.teamLogo ??
                          leagueTeams.find((tm) => tm.id === as.teamId)?.logo;
                        return (
                          <tr key={`as-${as.rank}-${as.player}-${as.teamId}`} className="hover:bg-[#182338]">
                            <td className="py-2.5 pl-4 pr-2 text-center font-mono text-xs text-[#38bdf8] font-bold tabular-nums">
                              {as.rank}
                            </td>
                            <td className="py-2.5 px-2 font-medium text-white truncate max-w-[140px]">
                              {as.player}
                            </td>
                            <td className="py-2.5 px-2">
                              <Link
                                to={`/equipo/${as.teamId}`}
                                className="inline-flex items-center gap-2 text-slate-300 hover:text-[#38bdf8]"
                              >
                                <TeamBadge teamId={as.teamId} name={as.teamName} logo={resolvedLogo} size="sm" />
                                <span className="truncate max-w-[120px]">{as.teamName}</span>
                              </Link>
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono text-xs text-slate-400 tabular-nums">
                              {as.appearances || '—'}
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono text-xs text-slate-300 tabular-nums">
                              {as.goals}
                            </td>
                            <td className="py-2.5 pl-2 pr-4 text-right font-mono text-sm font-bold text-[#38bdf8] tabular-nums">
                              {as.assists}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* Tarjetas y estadísticas disciplinarias */}
          <div className="rounded-[13px] border border-[#1d2c4a] bg-[#0a1222] overflow-hidden">
            <div className="px-4 py-3 bg-[#05080f] border-b border-[#1d2c4a] flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-white">
                Tarjetas y disciplina · {league.shortName}
              </h3>
              <span className="text-[11px] font-mono text-[#f5c451] tabular-nums">
                {cardsLeaderboard.length} registros
              </span>
            </div>
            {disciplineLoading ? (
              <div className="p-6 text-xs text-slate-400">Cargando estadísticas de tarjetas...</div>
            ) : cardsLeaderboard.length === 0 ? (
              <div className="p-6 text-xs text-slate-400">
                No hay tarjetas registradas para esta competición en la jornada actual.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#1d2c4a] text-[11px] font-medium text-slate-400">
                      <th className="py-2.5 pl-4 pr-2 w-10 text-center">#</th>
                      <th className="py-2.5 px-2">Jugador</th>
                      <th className="py-2.5 px-2">Equipo</th>
                      <th className="py-2.5 px-2 text-right font-mono text-[#f5c451]">Amarillas</th>
                      <th className="py-2.5 px-2 text-right font-mono text-red-400">Rojas</th>
                      <th className="py-2.5 pl-2 pr-4 text-right font-mono">Faltas</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1d2c4a]/80 text-xs sm:text-sm">
                    {cardsLeaderboard.slice(0, 15).map((entry, idx) => (
                      <tr key={`card-${entry.id}-${idx}`} className="hover:bg-[#101c33]">
                        <td className="py-2.5 pl-4 pr-2 text-center font-mono text-xs text-slate-400 tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-2 font-medium text-white truncate max-w-[160px]">
                          {entry.playerId ? (
                            <Link to={`/jugador/${entry.playerId}`} className="hover:text-[#00a3ff]">
                              {entry.name}
                            </Link>
                          ) : (
                            entry.name
                          )}
                        </td>
                        <td className="py-2.5 px-2">
                          <Link
                            to={`/equipo/${entry.teamId}`}
                            className="inline-flex items-center gap-2 text-slate-300 hover:text-[#00a3ff]"
                          >
                            <TeamBadge
                              teamId={entry.teamId}
                              name={entry.teamName}
                              logo={entry.teamLogo ?? undefined}
                              size="sm"
                            />
                            <span className="truncate max-w-[130px]">{entry.teamName}</span>
                          </Link>
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono font-bold text-[#f5c451] tabular-nums">
                          {entry.yellowCards ?? 0}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono font-bold text-red-400 tabular-nums">
                          {(entry.redCards ?? 0) + (entry.yellowRedCards ?? 0)}
                        </td>
                        <td className="py-2.5 pl-2 pr-4 text-right font-mono text-slate-300 tabular-nums">
                          {entry.foulsCommitted ?? '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <WorldGoalsFeed
            matches={allMatches}
            maxVisible={20}
            title={`Goles de ${league.shortName}`}
          />
        </div>
      )}

      {tab === 'news' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 p-4 rounded-[13px] bg-[#0a1222] border border-[#1d2c4a]">
            <div>
              <h2 className="text-base font-display font-bold text-white flex items-center gap-2">
                <Newspaper className="w-4 h-4 text-[#00a3ff]" />
                <span>Noticias de {league.name}</span>
              </h2>
              <p className="text-xs text-slate-400">
                {showingGeneralNewsFallback
                  ? `Sin titulares exclusivos recientes para ${league.shortName}; mostrando actualidad del fútbol mundial.`
                  : `Actualidad y cobertura oficial relacionada con ${league.shortName}.`}
              </p>
            </div>
            <Link to="/noticias" className="text-xs font-semibold text-[#00a3ff] hover:underline">
              Ver todas las noticias →
            </Link>
          </div>

          {newsLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-36 rounded-xl bg-[#0a1222] border border-[#1d2c4a] animate-pulse" />
              ))}
            </div>
          ) : leagueNews.length === 0 ? (
            <div className="p-6 rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] text-sm text-slate-400">
              No hay noticias disponibles en este momento.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {leagueNews.map((article) => (
                <article
                  key={article.id}
                  className="p-4 rounded-xl bg-[#0a1222] border border-[#1d2c4a] flex flex-col justify-between gap-3"
                >
                  <div className="flex gap-3">
                    {article.imageUrl && (
                      <img
                        src={article.imageUrl}
                        alt={article.title}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="w-24 h-20 object-cover rounded-lg shrink-0 bg-[#05080f]"
                      />
                    )}
                    <div className="min-w-0 space-y-1">
                      <div className="text-[11px] font-mono text-[#00a3ff]">
                        {article.sourceName} · {article.category}
                      </div>
                      <h3 className="text-sm font-display font-bold text-white line-clamp-2">
                        {article.title}
                      </h3>
                      <p className="text-xs text-slate-400 line-clamp-2">{article.summary}</p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-400 pt-2 border-t border-[#1d2c4a]">
                    <span className="font-mono">
                      {new Date(article.publishedAt).toLocaleDateString('es-ES')}
                    </span>
                    {article.externalUrl ? (
                      <a
                        href={article.externalUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[#00a3ff] hover:underline font-semibold inline-flex items-center gap-1"
                      >
                        <span>Leer noticia</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ) : (
                      <Link to="/noticias" className="text-[#00a3ff] hover:underline font-semibold">
                        Abrir en Noticias →
                      </Link>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {tab === 'tv' && (
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-[13px] bg-[#0a1222] border border-[#1d2c4a]">
            <div>
              <h2 className="text-base font-display font-bold text-white flex items-center gap-2">
                <Tv className="w-4 h-4 text-[#f5c451]" />
                <span>Televisión y plataformas oficiales · {league.shortName}</span>
              </h2>
              <p className="text-xs text-slate-400">
                Emisoras legales y plataformas de streaming según el país seleccionado.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={tvCountry}
                onChange={(e) => setTvCountry(e.target.value)}
                aria-label="País de retransmisión"
                className="min-h-[36px] px-3 rounded-lg bg-[#05080f] border border-[#1d2c4a] text-xs text-white"
              >
                {COUNTRY_BROADCAST_ZONES.map((zone) => (
                  <option key={zone.id} value={zone.id}>
                    {zone.flag} {zone.label}
                  </option>
                ))}
              </select>
              <Link
                to="/hymkoora-tv"
                className="min-h-[36px] px-3 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] text-white text-xs font-bold inline-flex items-center"
              >
                Guía HYMKOORA TV
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {getCountryBroadcastChannels(
              {
                leagueId: league.id,
                leagueName: league.name,
                leagueCountry: league.country,
              },
              tvCountry,
            ).map((ch) => (
              <a
                key={`${ch.name}-${ch.url}`}
                href={ch.url}
                target="_blank"
                rel="noreferrer"
                className="p-4 rounded-xl bg-[#0a1222] hover:bg-[#101c33] border border-[#1d2c4a] hover:border-[#00a3ff] transition-colors flex items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#f5c451]">
                    {ch.type}
                  </div>
                  <div className="text-sm font-display font-bold text-white">{ch.name}</div>
                </div>
                <ExternalLink className="w-4 h-4 text-[#00a3ff] shrink-0" />
              </a>
            ))}
          </div>

          <div className="rounded-xl bg-[#0a1222] border border-[#1d2c4a] p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
              Principales operadores oficiales globales
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {OFFICIAL_PLATFORMS.slice(0, 6).map((plat) => (
                <a
                  key={plat.id}
                  href={plat.url}
                  target="_blank"
                  rel="noreferrer"
                  className="p-3 rounded-lg bg-[#05080f] hover:bg-[#101c33] border border-[#1d2c4a] transition-colors space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white">{plat.name}</span>
                    <span className="text-[10px] font-mono text-[#00a3ff]">{plat.country}</span>
                  </div>
                  <p className="text-[11px] text-slate-400 line-clamp-2">{plat.description}</p>
                </a>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
