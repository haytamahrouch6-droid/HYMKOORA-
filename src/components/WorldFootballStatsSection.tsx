import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Award,
  Globe2,
  Goal,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import { fetchWorldFootballStats } from '../lib/api';
import { useLocale } from '../context/LocaleContext';
import type {
  DataSourceMode,
  WorldFootballStatsPayload,
  WorldStatPlayerEntry,
  WorldStatTabKey,
} from '../types/football';
import { BrandLogoMark, TeamBadge } from './BrandLogo';

const TABS: Array<{
  key: WorldStatTabKey;
  label: string;
  shortLabel: string;
  icon: typeof Goal;
}> = [
  { key: 'scorers', label: 'Máximos goleadores', shortLabel: 'Goleadores', icon: Goal },
  { key: 'assists', label: 'Máximos asistentes', shortLabel: 'Asistentes', icon: Sparkles },
  { key: 'cards', label: 'Tarjetas amarillas y rojas', shortLabel: 'Tarjetas', icon: AlertTriangle },
  {
    key: 'discipline',
    label: 'Disciplina: faltas, expulsiones y sanciones',
    shortLabel: 'Disciplina',
    icon: ShieldAlert,
  },
];

const QUICK_LEAGUES: Array<{ id: number | 'all'; label: string }> = [
  { id: 'all', label: 'Top Mundial' },
  { id: 140, label: 'LaLiga' },
  { id: 39, label: 'Premier League' },
  { id: 135, label: 'Serie A' },
  { id: 78, label: 'Bundesliga' },
  { id: 61, label: 'Ligue 1' },
  { id: 2, label: 'Champions League' },
  { id: 253, label: 'MLS' },
];

function PlayerAvatar({ name, photo }: { name: string; photo: string | null }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [photo]);

  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  if (photo && !failed) {
    return (
      <img
        src={photo}
        alt={name}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-9 h-9 rounded-full object-cover bg-[#05080f] border border-[#007BFF]/50 shrink-0"
      />
    );
  }

  return (
    <span
      className="w-9 h-9 rounded-full bg-[#091529] border border-[#007BFF]/50 text-[#38bdf8] font-mono text-xs font-bold flex items-center justify-center shrink-0 select-none"
      aria-hidden="true"
    >
      {initials || 'JG'}
    </span>
  );
}

function MetricCell({
  value,
  highlight = false,
  tone = 'neutral',
}: {
  value: number | string | null | undefined;
  highlight?: boolean;
  tone?: 'neutral' | 'blue' | 'amber' | 'red';
}) {
  if (value === null || value === undefined || value === '') {
    return (
      <span
        className="font-mono text-xs text-slate-500 tabular-nums"
        title="Dato no proporcionado por la fuente oficial para esta competición"
      >
        —
      </span>
    );
  }

  const toneClass =
    tone === 'blue'
      ? 'text-[#38bdf8] font-bold'
      : tone === 'amber'
        ? 'text-amber-400 font-bold'
        : tone === 'red'
          ? 'text-rose-400 font-bold'
          : highlight
            ? 'text-white font-bold'
            : 'text-slate-200';

  return <span className={`font-mono text-sm tabular-nums ${toneClass}`}>{value}</span>;
}

function formatLocalTime(
  iso?: string,
  timeZone?: string,
  intlLocale = 'es-ES',
  timeFormat: '24h' | '12h' = '24h',
): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const hour12 = timeFormat === '12h';
  return new Intl.DateTimeFormat(intlLocale, {
    ...(timeZone ? { timeZone } : {}),
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12,
    hourCycle: hour12 ? 'h12' : 'h23',
  }).format(d);
}

export function WorldFootballStatsSection() {
  const { resolvedTimeZone, intlLocale, timeFormat } = useLocale();
  const [activeTab, setActiveTab] = useState<WorldStatTabKey>('scorers');
  const [country, setCountry] = useState<string>('all');
  const [leagueId, setLeagueId] = useState<number | 'all'>('all');
  const [season, setSeason] = useState<number>(() => new Date().getFullYear());
  const [searchInput, setSearchInput] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');

  const [payload, setPayload] = useState<WorldFootballStatsPayload | null>(null);
  const [source, setSource] = useState<DataSourceMode>('unavailable');
  const [notice, setNotice] = useState<string | undefined>();
  const [updatedAt, setUpdatedAt] = useState<string | undefined>();
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 320);
    return () => clearTimeout(t);
  }, [searchInput]);

  const loadWorldStats = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchWorldFootballStats({
        country,
        leagueId,
        season,
        search: debouncedSearch,
      });
      setPayload(res.data);
      setSource(res.source);
      setNotice(res.notice);
      setUpdatedAt(res.updatedAt);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudieron cargar las estadísticas mundiales en este momento.',
      );
    } finally {
      setLoading(false);
    }
  }, [country, leagueId, season, debouncedSearch]);

  useEffect(() => {
    void loadWorldStats();
  }, [loadWorldStats]);

  const availableLeagues = useMemo(() => {
    const all = payload?.leagues ?? [];
    if (country === 'all') return all;
    return all.filter((l) => l.country === country);
  }, [payload?.leagues, country]);

  const availableQuickLeagues = useMemo(() => {
    const ids = new Set((payload?.leagues ?? []).map((l) => l.id));
    return QUICK_LEAGUES.filter((q) => q.id === 'all' || ids.size === 0 || ids.has(q.id));
  }, [payload?.leagues]);

  const rawRows: WorldStatPlayerEntry[] = useMemo(() => {
    if (!payload) return [];
    if (activeTab === 'scorers') return payload.topScorers;
    if (activeTab === 'assists') return payload.topAssists;
    if (activeTab === 'cards') return payload.cardsLeaderboard;
    return payload.disciplineLeaderboard;
  }, [payload, activeTab]);

  // Instant local text match while server debounces
  const visibleRows = useMemo(() => {
    const q = searchInput
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    if (!q) return rawRows;
    return rawRows.filter((p) => {
      const hay = `${p.name} ${p.teamName} ${p.leagueName} ${p.country}`
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
      return hay.includes(q);
    });
  }, [rawRows, searchInput]);

  const handleCountryChange = (nextCountry: string) => {
    setCountry(nextCountry);
    setLeagueId('all');
  };

  const handleLeagueChange = (rawVal: string) => {
    if (rawVal === 'all') {
      setLeagueId('all');
      return;
    }
    const parsed = Number.parseInt(rawVal, 10);
    if (Number.isFinite(parsed) && parsed > 0) {
      setLeagueId(parsed);
      const found = (payload?.leagues ?? []).find((l) => l.id === parsed);
      if (found && country !== 'all' && found.country !== country) {
        setCountry(found.country);
      }
    }
  };

  const handleResetFilters = () => {
    setCountry('all');
    setLeagueId('all');
    setSeason(new Date().getFullYear());
    setSearchInput('');
    setDebouncedSearch('');
  };

  const sourceLabel =
    source === 'api-football'
      ? 'API-Football v3'
      : source === 'espn'
        ? 'ESPN Fútbol Oficial'
        : source === 'database'
          ? 'Base de datos local'
          : 'Datos no disponibles';

  return (
    <section
      aria-labelledby="hymkoora-world-stats-heading"
      className="rounded-2xl overflow-hidden border border-[#007BFF]/35 bg-[#05080f] shadow-lg"
    >
      {/* Electric Blue, Black & White Athletic Header */}
      <div className="hym-electric-surface bg-gradient-to-br from-[#04070d] via-[#07152e] to-[#0052cc] px-4 sm:px-6 py-5 sm:py-6 border-b border-[#007BFF]/40">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-bold tracking-wider uppercase text-[#38bdf8]">
              <BrandLogoMark className="w-5 h-5" />
              <span>HYMKOORA WORLD FOOTBALL STATS</span>
              <span aria-hidden="true" className="text-white/40">
                ·
              </span>
              <span className="text-white/90">{sourceLabel}</span>
            </div>

            <h1
              id="hymkoora-world-stats-heading"
              className="text-2xl sm:text-3xl font-display font-extrabold tracking-tight text-white [text-wrap:balance]"
            >
              ESTADÍSTICAS MUNDIALES HYMKOORA
            </h1>

            <p className="text-xs sm:text-sm text-slate-200 max-w-2xl leading-relaxed">
              Clasificaciones reales de goleadores, asistentes, tarjetas y disciplina en las competiciones de fútbol del mundo. Sin datos inventados.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="text-xs text-slate-200 bg-black/50 border border-white/15 rounded-lg px-3 py-2">
              <div className="text-[10px] uppercase tracking-wider text-[#38bdf8] font-semibold">
                Última actualización
              </div>
              <div className="font-mono text-xs font-semibold text-white tabular-nums mt-0.5">
                {formatLocalTime(updatedAt, resolvedTimeZone, intlLocale, timeFormat)} ({resolvedTimeZone})
              </div>
            </div>

            <button
              type="button"
              onClick={() => void loadWorldStats()}
              disabled={loading}
              className="min-h-[40px] px-4 py-2 rounded-lg bg-[#007BFF] hover:bg-[#0066d6] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Actualizar</span>
            </button>
          </div>
        </div>

        {/* Four Mandatory Tabs */}
        <div
          role="tablist"
          aria-label="Categorías de estadísticas mundiales"
          className="mt-5 grid grid-cols-2 lg:grid-cols-4 gap-2"
        >
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.key)}
                className={`min-h-[42px] px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-center sm:justify-start gap-2 transition-colors border cursor-pointer ${
                  isActive
                    ? 'bg-white text-[#05080f] border-white font-bold'
                    : 'bg-black/45 text-white border-white/15 hover:border-[#38bdf8]/60 hover:bg-[#0b1933]'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#007BFF]' : 'text-[#38bdf8]'}`}
                />
                <span className="hidden sm:inline truncate">{tab.label}</span>
                <span className="sm:hidden truncate">{tab.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Filters Bar: Country, League, Season, Search + Quick Competition Filters */}
      <div className="bg-[#090f1d] border-b border-[#1c2942] px-4 sm:px-6 py-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* País */}
          <label className="block space-y-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              País
            </span>
            <select
              value={country}
              onChange={(e) => handleCountryChange(e.target.value)}
              className="w-full min-h-[38px] px-3 rounded-lg bg-[#05080f] border border-[#24344f] focus:border-[#007BFF] text-xs font-medium text-white outline-none"
            >
              <option value="all">Todos los países ({payload?.countries.length ?? 0})</option>
              {(payload?.countries ?? []).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>

          {/* Liga / Competición */}
          <label className="block space-y-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Liga o competición
            </span>
            <select
              value={leagueId === 'all' ? 'all' : String(leagueId)}
              onChange={(e) => handleLeagueChange(e.target.value)}
              className="w-full min-h-[38px] px-3 rounded-lg bg-[#05080f] border border-[#24344f] focus:border-[#007BFF] text-xs font-medium text-white outline-none"
            >
              <option value="all">
                {country === 'all'
                  ? `Principales ligas del mundo (${availableLeagues.length} disponibles)`
                  : `Todas las competiciones de ${country} (${availableLeagues.length})`}
              </option>
              {availableLeagues.map((l) => (
                <option key={l.id} value={String(l.id)}>
                  {l.name} ({l.country})
                </option>
              ))}
            </select>
          </label>

          {/* Temporada */}
          <label className="block space-y-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Temporada
            </span>
            <select
              value={String(season)}
              onChange={(e) => setSeason(Number(e.target.value))}
              className="w-full min-h-[38px] px-3 rounded-lg bg-[#05080f] border border-[#24344f] focus:border-[#007BFF] text-xs font-mono font-medium text-white outline-none"
            >
              {(payload?.seasons ?? [season, season - 1, season - 2]).map((yr) => (
                <option key={yr} value={String(yr)}>
                  {yr}/{String(yr + 1).slice(-2)} (Temp. {yr})
                </option>
              ))}
            </select>
          </label>

          {/* Buscador */}
          <label className="block space-y-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Buscador de jugadores y equipos
            </span>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#38bdf8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Ej. Mbappé, Lamine, Real Madrid..."
                className="w-full min-h-[38px] pl-8 pr-8 rounded-lg bg-[#05080f] border border-[#24344f] focus:border-[#007BFF] text-xs text-white placeholder:text-slate-500 outline-none"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput('');
                    setDebouncedSearch('');
                  }}
                  aria-label="Limpiar búsqueda"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </label>
        </div>

        {/* Quick Competition Filters */}
        <div className="flex items-center gap-1.5 flex-wrap pt-1">
          <span className="text-[11px] font-medium text-slate-400 mr-1 inline-flex items-center gap-1">
            <Globe2 className="w-3.5 h-3.5 text-[#007BFF]" />
            <span>Competiciones rápidas:</span>
          </span>
          {availableQuickLeagues.map((ql) => {
            const active =
              ql.id === 'all' ? leagueId === 'all' && country === 'all' : leagueId === ql.id;
            return (
              <button
                key={String(ql.id)}
                type="button"
                onClick={() => {
                  if (ql.id === 'all') {
                    setCountry('all');
                    setLeagueId('all');
                  } else {
                    const matched = (payload?.leagues ?? []).find((l) => l.id === ql.id);
                    if (matched) setCountry(matched.country);
                    else setCountry('all');
                    setLeagueId(ql.id);
                  }
                }}
                className={`min-h-[30px] px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer border ${
                  active
                    ? 'bg-[#007BFF] border-[#007BFF] text-white'
                    : 'bg-[#05080f] border-[#24344f] text-slate-300 hover:border-[#007BFF]/60 hover:text-white'
                }`}
              >
                {ql.label}
              </button>
            );
          })}
        </div>

        {/* Honest Source Notice */}
        {notice && (
          <div className="text-[11px] text-slate-300 bg-[#05080f] border border-[#1c2942] rounded-lg px-3 py-2 flex flex-wrap items-center justify-between gap-2">
            <span>{notice}</span>
            {payload && !payload.dataAvailability.hasPhotos && (
              <span className="text-slate-400">
                Retratos no disponibles para algunos jugadores en la fuente actual; mostrando silueta oficial del jugador.
              </span>
            )}
          </div>
        )}
      </div>

      {/* Main Content Area */}
      <div className="p-4 sm:p-6 bg-[#05080f]">
        {loading ? (
          <div className="space-y-2.5" aria-busy="true" aria-label="Cargando estadísticas">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((row) => (
              <div
                key={row}
                className="h-12 rounded-lg bg-[#0b1324] border border-[#1c2942] animate-pulse"
              />
            ))}
          </div>
        ) : error ? (
          <div className="p-6 rounded-xl bg-[#0b1324] border border-rose-500/40 text-center space-y-3">
            <p className="text-sm font-medium text-rose-300">{error}</p>
            <button
              type="button"
              onClick={() => void loadWorldStats()}
              className="min-h-[36px] px-4 py-1.5 rounded-lg bg-[#007BFF] text-white text-xs font-bold"
            >
              Reintentar carga
            </button>
          </div>
        ) : visibleRows.length === 0 ? (
          <div className="p-8 rounded-xl bg-[#0b1324] border border-[#1c2942] text-center space-y-3">
            <Award className="w-8 h-8 text-[#007BFF] mx-auto" />
            <h2 className="text-base font-display font-bold text-white">
              Sin estadísticas disponibles para este filtro
            </h2>
            <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
              La fuente oficial no devolvió registros en esta categoría para la selección actual. HYMKOORA nunca inventa cifras cuando la competición o temporada no publica los datos.
            </p>
            <button
              type="button"
              onClick={handleResetFilters}
              className="min-h-[36px] px-4 py-1.5 rounded-lg bg-[#007BFF] hover:bg-[#0066d6] text-white text-xs font-bold cursor-pointer"
            >
              Restablecer filtros
            </button>
          </div>
        ) : (
          <>
            {/* Summary Strip (unboxed clean metrics) */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-[#1c2942] text-xs text-slate-400">
              <span>
                Mostrando <strong className="text-white font-mono tabular-nums">{visibleRows.length}</strong> registros ordenados automáticamente
              </span>
              <span>
                Temporada <strong className="text-[#38bdf8] font-mono tabular-nums">{season}/{String(season + 1).slice(-2)}</strong>
                <span aria-hidden="true" className="mx-1.5">·</span>
                <span>Valores ausentes mostrados como «—»</span>
              </span>
            </div>

            {/* Desktop & Tablet Data Grid */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#1c2942] text-[11px] uppercase tracking-wider text-slate-400">
                    <th className="py-2.5 px-2.5 w-10 text-center">#</th>
                    <th className="py-2.5 px-3">Jugador</th>
                    <th className="py-2.5 px-3">Equipo</th>
                    <th className="py-2.5 px-3">Competición</th>
                    <th className="py-2.5 px-2.5 text-right">PJ</th>
                    {activeTab === 'scorers' && (
                      <>
                        <th className="py-2.5 px-3 text-right text-[#38bdf8]">Goles</th>
                        <th className="py-2.5 px-3 text-right">Penaltis</th>
                        <th className="py-2.5 px-3 text-right">Tiros puerta</th>
                        <th className="py-2.5 px-3 text-right">Asist.</th>
                      </>
                    )}
                    {activeTab === 'assists' && (
                      <>
                        <th className="py-2.5 px-3 text-right text-[#38bdf8]">Asistencias</th>
                        <th className="py-2.5 px-3 text-right">Pases clave</th>
                        <th className="py-2.5 px-3 text-right">Goles</th>
                        <th className="py-2.5 px-3 text-right">Minutos</th>
                      </>
                    )}
                    {activeTab === 'cards' && (
                      <>
                        <th className="py-2.5 px-3 text-right text-amber-400">Amarillas</th>
                        <th className="py-2.5 px-3 text-right">2.ª Amarilla</th>
                        <th className="py-2.5 px-3 text-right text-rose-400">Rojas</th>
                        <th className="py-2.5 px-3 text-right">Pts. tarjetas</th>
                      </>
                    )}
                    {activeTab === 'discipline' && (
                      <>
                        <th className="py-2.5 px-3 text-right text-[#38bdf8]">Faltas com.</th>
                        <th className="py-2.5 px-3 text-right">Faltas rec.</th>
                        <th className="py-2.5 px-3 text-right text-rose-400">Expulsiones</th>
                        <th className="py-2.5 px-3 text-left">Sanción / Estado</th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#131d33]">
                  {visibleRows.map((p, idx) => {
                    const rank = idx + 1;
                    const expulsions =
                      p.redCards !== null || p.yellowRedCards !== null
                        ? (p.redCards ?? 0) + (p.yellowRedCards ?? 0)
                        : null;
                    return (
                      <tr
                        key={p.id}
                        className="hover:bg-[#0c162b] transition-colors h-[52px]"
                      >
                        <td className="py-2 px-2.5 text-center font-mono text-xs font-bold tabular-nums">
                          <span
                            className={
                              rank <= 3 ? 'text-[#38bdf8]' : 'text-slate-400'
                            }
                          >
                            {rank}
                          </span>
                        </td>
                        <td className="py-2 px-3">
                          <div className="flex items-center gap-2.5 min-w-[180px]">
                            <PlayerAvatar name={p.name} photo={p.photo} />
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-white truncate">
                                {p.name}
                              </div>
                              <div className="text-[11px] text-slate-400 truncate">
                                {p.position ?? 'Jugador'}
                                {p.nationality ? ` · ${p.nationality}` : ''}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-2 px-3">
                          {p.teamId > 0 ? (
                            <Link
                              to={`/equipo/${p.teamId}`}
                              className="inline-flex items-center gap-2 text-slate-200 hover:text-[#38bdf8] transition-colors min-w-0"
                            >
                              <TeamBadge
                                name={p.teamName}
                                shortCode={p.teamShortCode}
                                logo={p.teamLogo ?? undefined}
                                size="sm"
                              />
                              <span className="truncate max-w-[160px] font-medium">
                                {p.teamName}
                              </span>
                            </Link>
                          ) : (
                            <span className="inline-flex items-center gap-2 text-slate-200">
                              <TeamBadge
                                name={p.teamName}
                                shortCode={p.teamShortCode}
                                logo={p.teamLogo ?? undefined}
                                size="sm"
                              />
                              <span className="truncate max-w-[160px] font-medium">
                                {p.teamName}
                              </span>
                            </span>
                          )}
                        </td>
                        <td className="py-2 px-3">
                          <Link
                            to={`/liga/${p.leagueId}`}
                            className="text-slate-300 hover:text-[#38bdf8] transition-colors truncate block max-w-[175px]"
                          >
                            {p.leagueName}
                          </Link>
                          <span className="text-[10px] text-slate-500">{p.country}</span>
                        </td>
                        <td className="py-2 px-2.5 text-right">
                          <MetricCell value={p.appearances} />
                        </td>

                        {activeTab === 'scorers' && (
                          <>
                            <td className="py-2 px-3 text-right">
                              <MetricCell value={p.goals} tone="blue" />
                            </td>
                            <td className="py-2 px-3 text-right">
                              <MetricCell value={p.penalties} />
                            </td>
                            <td className="py-2 px-3 text-right">
                              <MetricCell value={p.shotsOnTarget} />
                            </td>
                            <td className="py-2 px-3 text-right">
                              <MetricCell value={p.assists} />
                            </td>
                          </>
                        )}

                        {activeTab === 'assists' && (
                          <>
                            <td className="py-2 px-3 text-right">
                              <MetricCell value={p.assists} tone="blue" />
                            </td>
                            <td className="py-2 px-3 text-right">
                              <MetricCell value={p.keyPasses} />
                            </td>
                            <td className="py-2 px-3 text-right">
                              <MetricCell value={p.goals} />
                            </td>
                            <td className="py-2 px-3 text-right">
                              <MetricCell value={p.minutes} />
                            </td>
                          </>
                        )}

                        {activeTab === 'cards' && (
                          <>
                            <td className="py-2 px-3 text-right">
                              <MetricCell value={p.yellowCards} tone="amber" />
                            </td>
                            <td className="py-2 px-3 text-right">
                              <MetricCell value={p.yellowRedCards} />
                            </td>
                            <td className="py-2 px-3 text-right">
                              <MetricCell value={p.redCards} tone="red" />
                            </td>
                            <td className="py-2 px-3 text-right">
                              <MetricCell value={p.disciplinePoints} highlight />
                            </td>
                          </>
                        )}

                        {activeTab === 'discipline' && (
                          <>
                            <td className="py-2 px-3 text-right">
                              <MetricCell value={p.foulsCommitted} tone="blue" />
                            </td>
                            <td className="py-2 px-3 text-right">
                              <MetricCell value={p.foulsDrawn} />
                            </td>
                            <td className="py-2 px-3 text-right">
                              <MetricCell value={expulsions} tone="red" />
                            </td>
                            <td className="py-2 px-3 text-left text-[11px] text-slate-300">
                              {p.sanctionStatus ?? (
                                <span className="text-slate-500">Sin sanciones activas registradas</span>
                              )}
                            </td>
                          </>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Responsive Cards (< md) */}
            <div className="md:hidden space-y-2.5">
              {visibleRows.map((p, idx) => {
                const rank = idx + 1;
                const expulsions =
                  p.redCards !== null || p.yellowRedCards !== null
                    ? (p.redCards ?? 0) + (p.yellowRedCards ?? 0)
                    : null;
                return (
                  <article
                    key={p.id}
                    className="rounded-xl bg-[#0b1324] border border-[#1c2942] p-3 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`font-mono text-xs font-bold w-5 text-center shrink-0 tabular-nums ${
                            rank <= 3 ? 'text-[#38bdf8]' : 'text-slate-400'
                          }`}
                        >
                          {rank}
                        </span>
                        <PlayerAvatar name={p.name} photo={p.photo} />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">{p.name}</div>
                          <div className="flex items-center gap-1.5 text-[11px] text-slate-400 truncate">
                            <TeamBadge
                              name={p.teamName}
                              shortCode={p.teamShortCode}
                              logo={p.teamLogo ?? undefined}
                              size="sm"
                            />
                            <span className="truncate">{p.teamName}</span>
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        {activeTab === 'scorers' && (
                          <div>
                            <div className="text-[10px] text-slate-400">Goles</div>
                            <MetricCell value={p.goals} tone="blue" />
                          </div>
                        )}
                        {activeTab === 'assists' && (
                          <div>
                            <div className="text-[10px] text-slate-400">Asistencias</div>
                            <MetricCell value={p.assists} tone="blue" />
                          </div>
                        )}
                        {activeTab === 'cards' && (
                          <div>
                            <div className="text-[10px] text-slate-400">Pts. tarjetas</div>
                            <MetricCell value={p.disciplinePoints} tone="amber" />
                          </div>
                        )}
                        {activeTab === 'discipline' && (
                          <div>
                            <div className="text-[10px] text-slate-400">Faltas com.</div>
                            <MetricCell value={p.foulsCommitted} tone="blue" />
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-400 pt-2 border-t border-[#16223b]">
                      <span className="truncate">
                        {p.leagueName} · {p.country}
                      </span>
                      <div className="flex items-center gap-3 shrink-0 font-mono tabular-nums">
                        {activeTab === 'scorers' && (
                          <>
                            <span>PJ: {p.appearances ?? '—'}</span>
                            <span>Pen: {p.penalties ?? '—'}</span>
                            <span>Asist: {p.assists ?? '—'}</span>
                          </>
                        )}
                        {activeTab === 'assists' && (
                          <>
                            <span>PJ: {p.appearances ?? '—'}</span>
                            <span>Clave: {p.keyPasses ?? '—'}</span>
                            <span>Gol: {p.goals ?? '—'}</span>
                          </>
                        )}
                        {activeTab === 'cards' && (
                          <>
                            <span className="text-amber-400">TA: {p.yellowCards ?? '—'}</span>
                            <span>2A: {p.yellowRedCards ?? '—'}</span>
                            <span className="text-rose-400">TR: {p.redCards ?? '—'}</span>
                          </>
                        )}
                        {activeTab === 'discipline' && (
                          <>
                            <span>Rec: {p.foulsDrawn ?? '—'}</span>
                            <span className="text-rose-400">Exp: {expulsions ?? '—'}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
