import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  Bot,
  Calendar,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Globe2,
  LayoutGrid,
  List,
  ListOrdered,
  Radio,
  Search,
  Shield,
  Sparkles,
  Star,
  Trophy,
  Tv,
  Users,
} from 'lucide-react';
import { BrandLogoMark } from '../components/BrandLogo';
import { CrestShowcaseStrip } from '../components/CrestShowcaseStrip';
import { DataSourceNotice } from '../components/DataSourceNotice';
import { LeagueLogosStrip } from '../components/LeagueLogosStrip';
import { LiveVideoHub } from '../components/LiveVideoHub';
import { isMatchLive, MatchGridList, MatchGroupList } from '../components/MatchRow';
import { TopFiveWeeklySection } from '../components/TopFiveWeeklySection';
import { WhereToWatchSection } from '../components/WhereToWatchSection';
import { WorldGoalsFeed } from '../components/WorldGoalsFeed';
import { WorldOverviewBoard } from '../components/WorldOverviewBoard';
import { WorldStandingsSection } from '../components/WorldStandingsSection';
import { useFavorites } from '../context/FavoritesContext';
import { useLocale } from '../context/LocaleContext';
import { useSettings } from '../context/SettingsContext';
import { useOfflineMode } from '../hooks/useOnlineStatus';
import { fetchFixtures, fetchRobotStatus } from '../lib/api';
import { EDITORIAL_SHOWCASE_CARDS } from '../lib/editorialImages';
import { getCountryFlag } from '../lib/flags';
import type { DataSourceMode, Match } from '../types/football';

function addDays(baseIso: string, delta: number): string {
  const d = new Date(`${baseIso}T12:00:00`);
  d.setDate(d.getDate() + delta);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getTodayIso(timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function formatDateButtonLabel(
  iso: string,
  todayIso: string,
  intlLocale: string,
  labels: { today: string; yesterday: string; tomorrow: string },
): string {
  const d = new Date(`${iso}T12:00:00`);
  const ddmm = d.toLocaleDateString(intlLocale, { day: '2-digit', month: '2-digit' });
  if (iso === todayIso) return `${labels.today} ${ddmm}`;
  if (iso === addDays(todayIso, -1)) return `${labels.yesterday} ${ddmm}`;
  if (iso === addDays(todayIso, 1)) return `${labels.tomorrow} ${ddmm}`;
  const wk = d.toLocaleDateString(intlLocale, { weekday: 'short' }).replace('.', '');
  return `${wk} ${ddmm}`;
}

type StatusFilter = 'all' | 'live' | 'finished' | 'upcoming' | 'favorites';
type ViewMode = 'list' | 'cards' | 'overview';

export function HomePage() {
  const { resolvedTimeZone, intlLocale, t } = useLocale();
  const todayIso = useMemo(() => getTodayIso(resolvedTimeZone), [resolvedTimeZone]);
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [selectedCountryFilter, setSelectedCountryFilter] = useState<string>('all');
  const [selectedLeagueFilter, setSelectedLeagueFilter] = useState<number | 'all'>('all');
  const [quickSearch, setQuickSearch] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [matches, setMatches] = useState<Match[]>([]);
  const [source, setSource] = useState<DataSourceMode>('unavailable');
  const [notice, setNotice] = useState<string | undefined>();
  const [updatedAt, setUpdatedAt] = useState<string | undefined>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const { favoriteMatchIds, favoriteTeamIds, favoriteLeagueIds } = useFavorites();
  const { settings, pollingIntervalMs, updateSetting } = useSettings();
  const { isOffline } = useOfflineMode();

  const loadData = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      setError(null);
      try {
        if (selectedDate === todayIso) {
          const snap = await fetchRobotStatus();
          setMatches(snap.matches);
          setSource(snap.source);
          setNotice(snap.notice);
          setUpdatedAt(snap.lastSyncAt ?? new Date().toISOString());
        } else {
          const res = await fetchFixtures({ date: selectedDate });
          setMatches(res.data);
          setSource(res.source);
          setNotice(res.notice);
          setUpdatedAt(res.updatedAt);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'No se pudieron cargar los partidos.');
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [selectedDate, todayIso],
  );

  useEffect(() => {
    loadData(false);
    const onResync = () => {
      void loadData(false);
    };
    window.addEventListener('hymkoora:online-resync', onResync);
    return () => {
      window.removeEventListener('hymkoora:online-resync', onResync);
    };
  }, [loadData, isOffline]);

  useEffect(() => {
    if (selectedDate !== todayIso || isOffline) return;
    const id = setInterval(() => {
      loadData(true);
    }, pollingIntervalMs);
    return () => clearInterval(id);
  }, [selectedDate, todayIso, isOffline, pollingIntervalMs, loadData]);

  const countryOptions = useMemo(() => {
    const map = new Map<string, number>();
    for (const m of matches) {
      map.set(m.leagueCountry, (map.get(m.leagueCountry) ?? 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es'));
  }, [matches]);

  const leagueOptions = useMemo(() => {
    const map = new Map<number, { name: string; country: string }>();
    for (const m of matches) {
      if (selectedCountryFilter !== 'all' && m.leagueCountry !== selectedCountryFilter) continue;
      if (!map.has(m.leagueId)) map.set(m.leagueId, { name: m.leagueName, country: m.leagueCountry });
    }
    return Array.from(map.entries());
  }, [matches, selectedCountryFilter]);

  const counts = useMemo(() => {
    let live = 0;
    let upcoming = 0;
    let finished = 0;
    let favorites = 0;
    for (const m of matches) {
      if (isMatchLive(m)) live++;
      else if (m.statusShort === 'NS') upcoming++;
      else if (['FT', 'AET', 'PEN'].includes(m.statusShort)) finished++;
      if (
        favoriteMatchIds.includes(m.id) ||
        favoriteTeamIds.includes(m.homeTeam.id) ||
        favoriteTeamIds.includes(m.awayTeam.id) ||
        favoriteLeagueIds.includes(m.leagueId)
      ) {
        favorites++;
      }
    }
    return { total: matches.length, live, upcoming, finished, favorites };
  }, [matches, favoriteMatchIds, favoriteTeamIds, favoriteLeagueIds]);

  const filteredMatches = useMemo(() => {
    const q = quickSearch.trim().toLowerCase();
    return matches.filter((m) => {
      if (settings.footballScope !== 'all') {
        const isWomens = /femenin|women|liga f|uwcl|weuro|wsl|nwsl|frauen|femminile/i.test(
          `${m.leagueName} ${m.homeTeam.name} ${m.awayTeam.name}`,
        );
        if (settings.footballScope === 'women' && !isWomens) return false;
        if (settings.footballScope === 'men' && isWomens) return false;
      }
      if (selectedCountryFilter !== 'all' && m.leagueCountry !== selectedCountryFilter) return false;
      if (selectedLeagueFilter !== 'all' && m.leagueId !== selectedLeagueFilter) return false;
      if (q) {
        const hay = `${m.homeTeam.name} ${m.awayTeam.name} ${m.leagueName} ${m.leagueCountry}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (statusFilter === 'live') return isMatchLive(m);
      if (statusFilter === 'upcoming') return m.statusShort === 'NS';
      if (statusFilter === 'finished') return ['FT', 'AET', 'PEN'].includes(m.statusShort);
      if (statusFilter === 'favorites') {
        return (
          favoriteMatchIds.includes(m.id) ||
          favoriteTeamIds.includes(m.homeTeam.id) ||
          favoriteTeamIds.includes(m.awayTeam.id) ||
          favoriteLeagueIds.includes(m.leagueId)
        );
      }
      return true;
    });
  }, [
    matches,
    settings.footballScope,
    statusFilter,
    selectedCountryFilter,
    selectedLeagueFilter,
    quickSearch,
    favoriteMatchIds,
    favoriteTeamIds,
    favoriteLeagueIds,
  ]);

  return (
    <div className="space-y-3.5">
      {/* Compact HYMKOORA Live Command Header (Scoreboard leads immediately above the fold) */}
      <section className="hym-hero-panel hym-electric-surface relative overflow-hidden rounded-2xl border border-[#1d2c4a] bg-gradient-to-br from-[#05080f] via-[#0a1222] to-[#081733] p-4 sm:p-5">
        <div
          aria-hidden="true"
          className="hym-light-sweep pointer-events-none absolute -top-24 -right-20 h-64 w-64 rounded-full bg-[#0066ff]/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-16 h-56 w-56 rounded-full bg-[#f5c451]/10 blur-3xl"
        />
        <div className="relative z-10 flex flex-col gap-3.5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <BrandLogoMark className="w-11 h-11 sm:w-12 sm:h-12 shrink-0 shadow-lg ring-1 ring-[#f5c451]/60 bg-[#05080f]" />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-bold tracking-wider uppercase">
                  <span className="text-[#f5c451]">HYMKOORA</span>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span className="text-[#00a3ff]">La casa del fútbol mundial</span>
                </div>
                <h1 className="text-lg sm:text-2xl font-display font-extrabold text-white leading-tight">
                  Todo el fútbol mundial en un solo lugar
                </h1>
              </div>
            </div>

            {/* Live KPI Strip + Primary Actions */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Link
                to="/directo"
                className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shadow-md"
              >
                <span className="font-mono tabular-nums">{counts.live}</span>
                <span>{t('liveNow')}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                to="/clasificaciones"
                className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#05080f]/90 hover:bg-[#101c33] border border-[#f5c451]/45 text-xs font-bold text-[#f5c451] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <span>{t('navStandings')} 3-1-0</span>
              </Link>
              <Link
                to="/asistente"
                className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#05080f]/90 hover:bg-[#101c33] border border-[#1d2c4a] hover:border-[#00a3ff] text-xs font-bold text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#00a3ff]" />
                <span>{t('navRobot')}</span>
              </Link>
            </div>
          </div>

          {/* Search + Date Stepper + View Switcher */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-[#00a3ff] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={quickSearch}
                onChange={(e) => setQuickSearch(e.target.value)}
                placeholder={t('searchPlaceholder')}
                className="w-full min-h-[40px] pl-9 pr-3 rounded-[9px] bg-[#05080f]/95 border border-[#1d2c4a] text-xs sm:text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#00a3ff]"
              />
            </div>

            <div className="flex items-center gap-1 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  setSelectedDate(todayIso);
                  setSelectedCountryFilter('all');
                  setSelectedLeagueFilter('all');
                }}
                className={`min-h-[40px] px-2.5 rounded-lg text-xs font-bold border transition-colors whitespace-nowrap ${
                  selectedDate === todayIso
                    ? 'bg-[#0066ff] border-[#00a3ff] text-white'
                    : 'bg-[#05080f]/95 border-[#1d2c4a] text-slate-200 hover:text-white hover:border-[#00a3ff]'
                }`}
              >
                {t('todayLabel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedDate(addDays(todayIso, 1));
                  setSelectedCountryFilter('all');
                  setSelectedLeagueFilter('all');
                }}
                className={`min-h-[40px] px-2.5 rounded-lg text-xs font-bold border transition-colors whitespace-nowrap ${
                  selectedDate === addDays(todayIso, 1)
                    ? 'bg-[#0066ff] border-[#00a3ff] text-white'
                    : 'bg-[#05080f]/95 border-[#1d2c4a] text-slate-200 hover:text-white hover:border-[#00a3ff]'
                }`}
              >
                {t('tomorrowLabel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedDate((d) => addDays(d, -1));
                  setSelectedCountryFilter('all');
                  setSelectedLeagueFilter('all');
                }}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg bg-[#05080f]/95 border border-[#1d2c4a] text-slate-200 hover:text-white hover:border-[#00a3ff] transition-colors"
                aria-label="Día anterior"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <Link
                to="/calendario"
                className="min-h-[40px] px-3 rounded-lg bg-[#05080f]/95 border border-[#1d2c4a] hover:border-[#00a3ff] text-xs font-mono font-semibold text-white inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <Calendar className="w-3.5 h-3.5 text-[#f5c451]" />
                <span className="capitalize">
                  {formatDateButtonLabel(selectedDate, todayIso, intlLocale, {
                    today: t('todayLabel'),
                    yesterday: t('yesterdayLabel'),
                    tomorrow: t('tomorrowLabel'),
                  })}
                </span>
              </Link>
              <button
                type="button"
                onClick={() => {
                  setSelectedDate((d) => addDays(d, 1));
                  setSelectedCountryFilter('all');
                  setSelectedLeagueFilter('all');
                }}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg bg-[#05080f]/95 border border-[#1d2c4a] text-slate-200 hover:text-white hover:border-[#00a3ff] transition-colors"
                aria-label="Día siguiente"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#05080f]/95 border border-[#1d2c4a] overflow-x-auto max-w-full">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`min-h-[32px] px-2.5 py-1 rounded-md text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                  viewMode === 'list'
                    ? 'bg-[#0066ff] text-white font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
                aria-label={t('viewList')}
              >
                <List className="w-3.5 h-3.5" />
                <span>{t('viewList')}</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('overview')}
                className={`min-h-[32px] px-2.5 py-1 rounded-md text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                  viewMode === 'overview'
                    ? 'bg-[#0066ff] text-white font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
                aria-label={t('viewOverview')}
              >
                <Globe2 className="w-3.5 h-3.5" />
                <span>{t('viewOverview')}</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`min-h-[32px] px-2.5 py-1 rounded-md text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                  viewMode === 'cards'
                    ? 'bg-[#0066ff] text-white font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
                aria-label={t('viewCards')}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>{t('viewCards')}</span>
              </button>
            </div>
          </div>

          {/* All World Competitions Quick Jump */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 pt-2 border-t border-[#1d2c4a]">
            {[
              { to: '/liga/2', label: 'Champions League' },
              { to: '/liga/3', label: 'Europa League' },
              { to: '/liga/140', label: 'LaLiga' },
              { to: '/liga/39', label: 'Premier League' },
              { to: '/liga/135', label: 'Serie A' },
              { to: '/liga/78', label: 'Bundesliga' },
              { to: '/liga/61', label: 'Ligue 1' },
              { to: '/liga/143', label: 'Copa del Rey' },
              { to: '/liga/1', label: 'Mundial FIFA' },
              { to: '/liga/200', label: 'Botola Pro' },
              { to: '/liga/12', label: 'África CAF' },
              { to: '/liga/17', label: 'Asia AFC' },
              { to: '/liga/13', label: 'América' },
              { to: '/competiciones', label: 'Todas las ligas' },
            ].map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="min-h-[32px] px-2.5 py-1 rounded-md bg-[#05080f]/90 hover:bg-[#0066ff] border border-[#1d2c4a] hover:border-[#00a3ff] text-[11px] font-semibold text-slate-200 hover:text-white whitespace-nowrap shrink-0 transition-colors inline-flex items-center"
              >
                {item.label}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Sección Principal: PARTIDOS DE HOY */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-1">
        <div>
          <h2 className="text-lg sm:text-xl font-display font-extrabold text-white tracking-tight">
            {selectedDate === todayIso
              ? t('todayMatchesTitle')
              : selectedDate === addDays(todayIso, 1)
                ? `Partidos de ${t('tomorrowLabel')}`
                : `Partidos · ${selectedDate}`}
          </h2>
          <p className="text-xs text-slate-400">
            <span className="font-mono tabular-nums text-white">{counts.total}</span> {t('matchesWord')}
            <span aria-hidden="true"> · </span>
            <span className="font-mono tabular-nums text-[#00a3ff] font-semibold">{counts.live}</span> {t('liveNow')}
            <span aria-hidden="true"> · </span>
            <span className="font-mono tabular-nums text-[#f5c451]">{counts.upcoming}</span> {t('upcomingPlural')}
            <span aria-hidden="true"> · </span>
            <span className="font-mono tabular-nums">{counts.finished}</span> {t('finishedPlural')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {countryOptions.length > 1 && (
            <select
              value={selectedCountryFilter}
              onChange={(e) => {
                setSelectedCountryFilter(e.target.value);
                setSelectedLeagueFilter('all');
              }}
              aria-label="Filtrar por país"
              className="min-h-[36px] px-3 rounded-lg bg-[#0a1222] border border-[#1d2c4a] text-xs text-white focus:outline-none focus:border-[#00a3ff]"
            >
              <option value="all">{t('allFilter')} ({countryOptions.length})</option>
              {countryOptions.map(([country, count]) => (
                <option key={country} value={country}>
                  {getCountryFlag(country)} {country} ({count})
                </option>
              ))}
            </select>
          )}

          <Link
            to="/partidos-hoy"
            className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <span>{t('viewAll')}</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Filter Tabs Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 overflow-x-auto max-w-full pb-0.5">
          {(
            [
              ['all', `${t('allFilter')} (${counts.total})`],
              ['live', `${t('liveNow')} (${counts.live})`],
              ['finished', `${t('finishedPlural')} (${counts.finished})`],
              ['upcoming', `${t('upcomingPlural')} (${counts.upcoming})`],
            ] as [StatusFilter, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setStatusFilter(key)}
              className={`min-h-[38px] px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                statusFilter === key
                  ? 'bg-[#0066ff] text-white font-semibold'
                  : 'bg-[#0a1222] border border-[#1d2c4a] text-slate-200 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}

          <button
            type="button"
            onClick={() => setStatusFilter('favorites')}
            className={`min-h-[38px] px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-colors ${
              statusFilter === 'favorites'
                ? 'bg-[#0066ff] text-white font-semibold'
                : 'bg-[#0a1222] border border-[#1d2c4a] text-slate-200 hover:text-white'
            }`}
          >
            <Star
              className={`w-3.5 h-3.5 ${
                statusFilter === 'favorites' ? 'fill-[#f5c451] text-[#f5c451]' : 'text-[#f5c451]'
              }`}
            />
            <span>{t('myMatches')} ({counts.favorites})</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to="/vista-general"
            className="min-h-[38px] px-3 py-2 rounded-lg bg-[#0a1222] border border-[#f5c451]/45 hover:border-[#f5c451] text-xs font-semibold text-[#f5c451] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Globe2 className="w-3.5 h-3.5 shrink-0" />
            <span>Vista general · Puntos</span>
          </Link>

          <Link
            to="/equipos"
            className="min-h-[38px] px-3 py-2 rounded-lg bg-[#0a1222] border border-[#1d2c4a] hover:border-[#00a3ff]/60 text-xs font-medium text-slate-200 hover:text-[#00a3ff] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Shield className="w-3.5 h-3.5 text-[#00a3ff]" />
            <span>Escudos</span>
          </Link>

          <Link
            to="/hymkoora-tv"
            className="min-h-[38px] px-3 py-2 rounded-lg bg-[#0a1222] border border-[#1d2c4a] hover:border-[#00a3ff]/60 text-xs font-medium text-slate-200 hover:text-[#00a3ff] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Tv className="w-3.5 h-3.5 text-[#00a3ff]" />
            <span>HYMKOORA TV</span>
          </Link>

          <a
            href="https://www.flashscore.es/"
            target="_blank"
            rel="noreferrer"
            className="hidden sm:inline-flex min-h-[38px] px-3 py-2 rounded-lg bg-[#0a1222] border border-[#1d2c4a] hover:border-[#00a3ff]/60 text-xs font-medium text-slate-200 hover:text-[#00a3ff] items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <span>Flashscore.es</span>
            <ExternalLink className="w-3.5 h-3.5 text-[#00a3ff]" />
          </a>

          <Link
            to="/robot"
            className="hidden md:inline-flex min-h-[38px] px-3 py-2 rounded-lg bg-[#0a1222] border border-[#1d2c4a] hover:border-[#00a3ff]/60 text-xs font-medium text-slate-200 hover:text-[#00a3ff] items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Bot className="w-3.5 h-3.5 text-[#00a3ff]" />
            <span>Monitor en vivo</span>
          </Link>

          {selectedDate !== todayIso && (
            <button
              type="button"
              onClick={() => setSelectedDate(todayIso)}
              className="text-xs font-semibold text-[#f5c451] hover:underline whitespace-nowrap"
            >
              Volver a hoy
            </button>
          )}
        </div>
      </div>

      {/* League Quick Filter */}
      {leagueOptions.length > 1 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={() => setSelectedLeagueFilter('all')}
            className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
              selectedLeagueFilter === 'all'
                ? 'bg-[#0066ff] border-[#00a3ff] text-white font-semibold'
                : 'bg-[#0a1222] border-[#1d2c4a] text-slate-300 hover:text-white'
            }`}
          >
            Todas ({leagueOptions.length})
          </button>
          {leagueOptions.map(([lid, info]) => (
            <button
              key={lid}
              type="button"
              onClick={() => setSelectedLeagueFilter(lid)}
              className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border transition-colors inline-flex items-center gap-1.5 ${
                selectedLeagueFilter === lid
                  ? 'bg-[#0066ff] border-[#00a3ff] text-white font-semibold'
                  : 'bg-[#0a1222] border-[#1d2c4a] text-slate-300 hover:text-white'
              }`}
            >
              <span aria-hidden="true">{getCountryFlag(info.country)}</span>
              <span>{info.name}</span>
            </button>
          ))}
        </div>
      )}

      <DataSourceNotice
        source={source}
        notice={notice}
        updatedAt={updatedAt}
        onRefresh={() => loadData(false)}
        refreshing={loading}
      />

      {settings.footballScope !== 'all' && (
        <div className="px-3.5 py-2 rounded-lg bg-[#0a1222] border border-[#0066ff]/40 text-xs text-slate-200 flex flex-wrap items-center justify-between gap-2">
          <span>
            Filtro activo desde Configuración:{' '}
            <strong className="text-[#00a3ff]">
              {settings.footballScope === 'women' ? 'Solo fútbol femenino' : 'Solo fútbol masculino'}
            </strong>
          </span>
          <button
            type="button"
            onClick={() => updateSetting('footballScope', 'all')}
            className="text-xs font-semibold text-[#00a3ff] hover:underline whitespace-nowrap"
          >
            Ver masculino y femenino
          </button>
        </div>
      )}

      {/* Immediate Scoreboard Content */}
      {loading ? (
        <div className="space-y-2.5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-lg bg-[#0a1222] border border-[#1d2c4a] animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <div className="p-5 rounded-lg bg-[#0a1222] border border-red-500/30 text-sm text-red-300 flex items-center justify-between gap-4">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => loadData(false)}
            className="px-3 py-1.5 rounded-md bg-red-500/20 text-red-200 hover:bg-red-500/30 shrink-0"
          >
            Reintentar
          </button>
        </div>
      ) : viewMode === 'overview' ? (
        <WorldOverviewBoard
          matches={filteredMatches}
          emptyTitle="No hay partidos para esta selección"
          emptyDescription="Cambia el filtro de estado, texto de búsqueda o selecciona otra fecha."
        />
      ) : viewMode === 'cards' ? (
        <MatchGridList
          matches={filteredMatches}
          emptyTitle="No hay partidos para esta selección"
          emptyDescription="Cambia el filtro de estado, texto de búsqueda o selecciona otra fecha."
        />
      ) : (
        <MatchGroupList
          matches={filteredMatches}
          emptyTitle="No hay partidos para esta selección"
          emptyDescription="Cambia el filtro de estado, texto de búsqueda o selecciona otra fecha."
        />
      )}

      {!loading && !error && (
        <div className="space-y-6 pt-3">
          {/* Galería editorial de HYMKOORA */}
          <section className="space-y-3" aria-labelledby="galeria-ia-heading">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2
                  id="galeria-ia-heading"
                  className="text-base sm:text-lg font-display font-extrabold text-white"
                >
                  El universo visual de HYMKOORA
                </h2>
                <p className="text-xs text-slate-400">
                  Acceso directo a competiciones, directo, equipos, resultados y estadios.
                </p>
              </div>
              <Link
                to="/competiciones"
                className="text-xs font-semibold text-[#00a3ff] hover:underline inline-flex items-center gap-1"
              >
                <span>Ver todas las competiciones</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {EDITORIAL_SHOWCASE_CARDS.map((card) => (
                <Link
                  key={card.id}
                  to={card.to}
                  className="group relative aspect-[4/3] rounded-xl overflow-hidden bg-[#0a1222] border border-[#1d2c4a] hover:border-[#00a3ff] transition-colors block"
                >
                  <img
                    src={card.image}
                    alt={card.title}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#05080f]/95 via-[#05080f]/45 to-transparent"
                  />
                  <div className="absolute inset-x-0 bottom-0 p-3.5">
                    <div className="text-sm font-display font-bold text-white group-hover:text-[#00a3ff] transition-colors">
                      {card.title}
                    </div>
                    <div className="text-[11px] text-slate-300 mt-0.5 line-clamp-1">
                      {card.subtitle}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </section>

          <TopFiveWeeklySection />
          <LiveVideoHub matches={matches} compact />
          <LeagueLogosStrip />
          <CrestShowcaseStrip />
          <WorldGoalsFeed matches={matches} maxVisible={15} />
          <WorldStandingsSection />
          <WhereToWatchSection matches={filteredMatches} maxItems={8} />

          {/* ¿Qué encontrarás en HYMKOORA? */}
          <section className="rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] p-4 sm:p-5 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base sm:text-lg font-display font-extrabold text-white">
                ¿Qué encontrarás en HYMKOORA?
              </h2>
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#f5c451]">
                HYMKOORA – TODO EL FÚTBOL MUNDIAL EN UN SOLO LUGAR
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {[
                { to: '/partidos-hoy', Icon: Trophy, title: 'Todos los partidos de fútbol', sub: 'Hoy, Botola Pro/2 y ligas mundiales' },
                { to: '/directo', Icon: Radio, title: 'Marcadores y minutos en directo', sub: 'Goles, tarjetas, cambios y final' },
                { to: '/clasificaciones', Icon: ListOrdered, title: 'Clasificaciones 3-1-0 y Últ. 5', sub: 'Tablas automáticas y racha reciente' },
                { to: '/equipos', Icon: Shield, title: 'Equipos y escudos oficiales', sub: 'Clubes y selecciones de todo el mundo' },
                { to: '/jugadores', Icon: Users, title: 'Futbolistas, fotos y fichas', sub: 'Goles, asistencias y trayectoria real' },
                { to: '/estadisticas', Icon: BarChart3, title: 'Estadísticas y goleadores', sub: 'Tarjetas, ataques y defensas' },
                { to: '/calendario', Icon: Calendar, title: 'Calendario de partidos', sub: 'Horarios adaptados a tu zona horaria' },
                { to: '/hymkoora-tv', Icon: Tv, title: 'HYMKOORA TV y canales oficiales', sub: 'Dónde ver cada partido legalmente' },
              ].map(({ to, Icon, title, sub }) => (
                <Link
                  key={to}
                  to={to}
                  className="group p-3 rounded-lg bg-[#05080f] hover:bg-[#101c33] border border-[#1d2c4a] hover:border-[#00a3ff]/60 transition-colors flex items-start gap-2.5"
                >
                  <span className="w-8 h-8 rounded-lg bg-[#0066ff]/15 border border-[#00a3ff]/30 text-[#00a3ff] flex items-center justify-center shrink-0 mt-0.5">
                    <Icon className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white group-hover:text-[#00a3ff] transition-colors">
                      {title}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                      {sub}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
