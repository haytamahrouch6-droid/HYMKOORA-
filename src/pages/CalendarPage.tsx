import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  ExternalLink,
  Filter,
} from 'lucide-react';
import { DataSourceNotice } from '../components/DataSourceNotice';
import { MatchGroupList } from '../components/MatchRow';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { useLocale } from '../context/LocaleContext';
import { fetchFixtures } from '../lib/api';
import { buildGoogleCalendarUrl, exportMatchesToIcs } from '../lib/calendarExport';
import { getCountryFlag } from '../lib/flags';
import type { DataSourceMode, Match } from '../types/football';

type CalendarViewMode = 'day' | 'week' | 'month';

function addDays(baseIso: string, delta: number): string {
  const d = new Date(`${baseIso}T12:00:00`);
  d.setDate(d.getDate() + delta);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getWeekDays(anchorIso: string): string[] {
  const d = new Date(`${anchorIso}T12:00:00`);
  const dayOfWeek = d.getDay(); // 0=Sun..6=Sat
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = addDays(anchorIso, diffToMonday);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

function getMonthGrid(anchorIso: string): Array<{ iso: string; inMonth: boolean; dayNum: number }> {
  const [yStr, mStr] = anchorIso.split('-');
  const year = Number(yStr);
  const monthIdx = Number(mStr) - 1;
  const firstDay = new Date(year, monthIdx, 1, 12, 0, 0);
  const startDow = firstDay.getDay() === 0 ? 6 : firstDay.getDay() - 1; // 0=Mon..6=Sun
  const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();

  const cells: Array<{ iso: string; inMonth: boolean; dayNum: number }> = [];
  const firstIso = `${yStr}-${mStr}-01`;
  for (let i = -startDow; i < daysInMonth + ((7 - ((startDow + daysInMonth) % 7)) % 7); i++) {
    const iso = addDays(firstIso, i);
    const d = new Date(`${iso}T12:00:00`);
    cells.push({
      iso,
      inMonth: d.getMonth() === monthIdx,
      dayNum: d.getDate(),
    });
  }
  return cells;
}

export function CalendarPage() {
  const { intlLocale, t, resolvedTimeZone, timeFormat, formatMatchTime } = useLocale();
  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const [selectedDate, setSelectedDate] = useState<string>(() => todayIso);
  const [viewMode, setViewMode] = useState<CalendarViewMode>('day');
  const [leagueFilter, setLeagueFilter] = useState<string>('all');
  const [countryFilter, setCountryFilter] = useState<string>('all');
  const [showExportPanel, setShowExportPanel] = useState(false);

  const [matches, setMatches] = useState<Match[]>([]);
  const [weekMatchesByDay, setWeekMatchesByDay] = useState<Record<string, Match[]>>({});
  const [source, setSource] = useState<DataSourceMode>('unavailable');
  const [notice, setNotice] = useState<string | undefined>();
  const [updatedAt, setUpdatedAt] = useState<string | undefined>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const weekDates = useMemo(() => getWeekDays(selectedDate), [selectedDate]);
  const monthCells = useMemo(() => getMonthGrid(selectedDate), [selectedDate]);

  const loadCalendarData = useCallback(
    async (silent = false) => {
      if (!silent) {
        setLoading(true);
        setError(null);
      }
      try {
        if (viewMode === 'week') {
          const responses = await Promise.all(
            weekDates.map((d) => fetchFixtures({ date: d }).catch(() => null)),
          );
          const byDay: Record<string, Match[]> = {};
          const merged: Match[] = [];
          let firstSource: DataSourceMode = 'unavailable';
          let firstNotice: string | undefined;
          let latestUpdatedAt: string | undefined;

          weekDates.forEach((d, idx) => {
            const r = responses[idx];
            const list = r?.data ?? [];
            byDay[d] = list;
            merged.push(...list);
            if (r && r.source !== 'unavailable' && firstSource === 'unavailable') {
              firstSource = r.source;
            }
            if (r?.notice && !firstNotice) firstNotice = r.notice;
            if (r?.updatedAt) latestUpdatedAt = r.updatedAt;
          });

          setWeekMatchesByDay(byDay);
          setMatches(merged);
          setSource(firstSource);
          setNotice(firstNotice);
          setUpdatedAt(latestUpdatedAt);
        } else {
          const res = await fetchFixtures({ date: selectedDate });
          setMatches(res.data);
          setSource(res.source);
          setNotice(res.notice);
          setUpdatedAt(res.updatedAt);
        }
      } catch (err) {
        if (!silent) {
          setError(err instanceof Error ? err.message : 'Error al cargar el calendario.');
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [selectedDate, viewMode, weekDates],
  );

  useEffect(() => {
    void loadCalendarData(false);
    const id = setInterval(() => {
      void loadCalendarData(true);
    }, 30_000);
    return () => clearInterval(id);
  }, [loadCalendarData]);

  const availableLeagues = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of matches) {
      map.set(String(m.leagueId), m.leagueName);
    }
    return Array.from(map.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name, 'es'));
  }, [matches]);

  const availableCountries = useMemo(() => {
    const set = new Set<string>();
    for (const m of matches) {
      if (m.leagueCountry) set.add(m.leagueCountry);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
  }, [matches]);

  const filterMatch = useCallback(
    (m: Match) => {
      if (leagueFilter !== 'all' && String(m.leagueId) !== leagueFilter) return false;
      if (countryFilter !== 'all' && m.leagueCountry !== countryFilter) return false;
      return true;
    },
    [leagueFilter, countryFilter],
  );

  const filteredMatches = useMemo(() => matches.filter(filterMatch), [matches, filterMatch]);

  const stripDays = useMemo(() => {
    return [-3, -2, -1, 0, 1, 2, 3].map((offset) => {
      const iso = addDays(selectedDate, offset);
      const d = new Date(`${iso}T12:00:00`);
      return {
        iso,
        weekday: d.toLocaleDateString(intlLocale, { weekday: 'short' }).replace('.', ''),
        dayNum: d.toLocaleDateString(intlLocale, { day: '2-digit' }),
        month: d.toLocaleDateString(intlLocale, { month: 'short' }),
      };
    });
  }, [selectedDate, intlLocale]);

  const formattedSelected = new Date(`${selectedDate}T12:00:00`).toLocaleDateString(intlLocale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const formattedMonthTitle = new Date(`${selectedDate}T12:00:00`).toLocaleDateString(intlLocale, {
    month: 'long',
    year: 'numeric',
  });

  const shiftByMode = (dir: -1 | 1) => {
    if (viewMode === 'week') {
      setSelectedDate((d) => addDays(d, dir * 7));
    } else if (viewMode === 'month') {
      const d = new Date(`${selectedDate}T12:00:00`);
      d.setMonth(d.getMonth() + dir);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      setSelectedDate(`${y}-${m}-${day}`);
    } else {
      setSelectedDate((d) => addDays(d, dir));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#00a3ff]">
            <CalendarIcon className="w-4 h-4" />
            <span>{t('navCalendar')}</span>
            <span className="text-slate-500">·</span>
            <span className="inline-flex items-center gap-1 text-slate-300">
              <Clock className="w-3.5 h-3.5 text-[#00a3ff]" />
              <span>
                {resolvedTimeZone} ({timeFormat})
              </span>
            </span>
          </div>
          <h1 className="text-2xl font-display font-bold text-white mt-1 capitalize">
            {viewMode === 'month'
              ? formattedMonthTitle
              : viewMode === 'week'
                ? `Semana del ${new Date(`${weekDates[0]}T12:00:00`).toLocaleDateString(intlLocale, { day: 'numeric', month: 'short' })} al ${new Date(`${weekDates[6]}T12:00:00`).toLocaleDateString(intlLocale, { day: 'numeric', month: 'short', year: 'numeric' })}`
                : formattedSelected}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <PWAInstallButton variant="compact" />
          <div className="inline-flex rounded-lg bg-[#0a1222] border border-[#1d2c4a] p-0.5">
            {(
              [
                ['day', 'Diario'],
                ['week', 'Semanal'],
                ['month', 'Mensual'],
              ] as Array<[CalendarViewMode, string]>
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => setViewMode(mode)}
                className={`min-h-[36px] px-3 rounded-md text-xs font-semibold transition-colors ${
                  viewMode === mode
                    ? 'bg-[#0066ff] text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => shiftByMode(-1)}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg bg-[#101c33] border border-[#1d2c4a] text-slate-200 hover:text-white hover:border-[#00a3ff]/60"
            aria-label="Periodo anterior"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => {
              if (e.target.value) setSelectedDate(e.target.value);
            }}
            className="min-h-[40px] px-3 rounded-[9px] bg-[#101c33] border border-[#1d2c4a] text-sm font-mono text-white focus:outline-none focus:border-[#00a3ff]"
            aria-label="Seleccionar fecha"
          />
          <button
            type="button"
            onClick={() => shiftByMode(1)}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg bg-[#101c33] border border-[#1d2c4a] text-slate-200 hover:text-white hover:border-[#00a3ff]/60"
            aria-label="Periodo siguiente"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Filters & Export Bar */}
      <div className="rounded-xl bg-[#0a1222] border border-[#1d2c4a] p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#00a3ff] mr-1">
            <Filter className="w-3.5 h-3.5" />
            <span>Filtros:</span>
          </div>
          <select
            value={countryFilter}
            onChange={(e) => setCountryFilter(e.target.value)}
            aria-label="Filtrar por país"
            className="min-h-[38px] px-3 rounded-lg bg-[#05080f] border border-[#1d2c4a] text-xs text-white focus:outline-none focus:border-[#00a3ff]"
          >
            <option value="all">Todos los países ({availableCountries.length})</option>
            {availableCountries.map((c) => (
              <option key={c} value={c}>
                {getCountryFlag(c)} {c}
              </option>
            ))}
          </select>

          <select
            value={leagueFilter}
            onChange={(e) => setLeagueFilter(e.target.value)}
            aria-label="Filtrar por competición"
            className="min-h-[38px] px-3 rounded-lg bg-[#05080f] border border-[#1d2c4a] text-xs text-white focus:outline-none focus:border-[#00a3ff] max-w-[260px]"
          >
            <option value="all">Todas las competiciones ({availableLeagues.length})</option>
            {availableLeagues.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>

          {(leagueFilter !== 'all' || countryFilter !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setLeagueFilter('all');
                setCountryFilter('all');
              }}
              className="min-h-[36px] px-2.5 rounded-lg bg-[#05080f] border border-[#1d2c4a] text-xs text-slate-300 hover:text-white"
            >
              Limpiar
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={filteredMatches.length === 0}
            onClick={() =>
              exportMatchesToIcs(
                filteredMatches,
                `hymkoora-${viewMode}-${selectedDate}.ics`,
              )
            }
            className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] disabled:opacity-40 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Exportar vista (.ics)</span>
          </button>

          {filteredMatches.length > 0 && (
            <button
              type="button"
              onClick={() => setShowExportPanel((v) => !v)}
              className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#05080f] hover:bg-[#101c33] border border-[#1d2c4a] text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5"
            >
              <CalendarIcon className="w-3.5 h-3.5 text-[#00a3ff]" />
              <span>{showExportPanel ? 'Ocultar exportación individual' : 'Google Calendar / .ics'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Individual Match Export Drawer */}
      {showExportPanel && filteredMatches.length > 0 && (
        <section className="rounded-xl bg-[#0a1222] border border-[#00a3ff]/35 p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#00a3ff]">
              Añadir partido a tu calendario personal
            </h2>
            <span className="text-[11px] text-slate-400">
              Compatible con Google Calendar, Apple Calendar y Outlook
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-60 overflow-y-auto pr-1">
            {filteredMatches.slice(0, 20).map((m) => (
              <div
                key={`exp-${m.id}`}
                className="p-2.5 rounded-lg bg-[#05080f] border border-[#1d2c4a] flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-white truncate">
                    {m.homeTeam.shortCode} vs {m.awayTeam.shortCode}
                  </div>
                  <div className="text-[11px] text-slate-400 truncate">
                    {m.date} · {formatMatchTime(m.kickoffIso, m.kickoffTime)} · {m.leagueName}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <a
                    href={buildGoogleCalendarUrl(m)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[32px] px-2.5 rounded-md bg-[#0066ff]/20 hover:bg-[#0066ff] border border-[#00a3ff]/40 text-[11px] font-semibold text-white inline-flex items-center gap-1 transition-colors"
                  >
                    <span>Google</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                  <button
                    type="button"
                    onClick={() =>
                      exportMatchesToIcs([m], `hymkoora-${m.homeTeam.shortCode}-${m.awayTeam.shortCode}.ics`)
                    }
                    className="min-h-[32px] px-2.5 rounded-md bg-[#0a1222] hover:bg-[#101c33] border border-[#1d2c4a] text-[11px] font-semibold text-slate-200"
                  >
                    .ics
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Navigation Grid depending on viewMode */}
      {viewMode === 'month' ? (
        <section className="rounded-xl bg-[#0a1222] border border-[#1d2c4a] p-3 sm:p-4 space-y-2">
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-slate-400 uppercase pb-1">
            {['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {monthCells.map((cell) => {
              const isSelected = cell.iso === selectedDate;
              const isToday = cell.iso === todayIso;
              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => setSelectedDate(cell.iso)}
                  className={`min-h-[44px] rounded-lg border flex flex-col items-center justify-center text-xs font-mono transition-colors ${
                    isSelected
                      ? 'bg-[#0066ff] border-[#00a3ff] text-white font-bold'
                      : isToday
                        ? 'bg-[#0066ff]/20 border-[#00a3ff]/60 text-[#00a3ff] font-bold'
                        : cell.inMonth
                          ? 'bg-[#05080f] border-[#1d2c4a] text-slate-200 hover:border-[#00a3ff]/50'
                          : 'bg-[#05080f]/50 border-[#1d2c4a]/40 text-slate-600'
                  }`}
                >
                  <span>{cell.dayNum}</span>
                </button>
              );
            })}
          </div>
        </section>
      ) : (
        <div className="grid grid-cols-7 gap-1.5">
          {stripDays.map((day) => {
            const active = day.iso === selectedDate;
            return (
              <button
                key={day.iso}
                type="button"
                onClick={() => setSelectedDate(day.iso)}
                className={`py-2.5 px-1 rounded-lg border text-center transition-colors ${
                  active
                    ? 'bg-[#0066ff] text-white border-[#00a3ff] font-semibold'
                    : 'bg-[#0a1222] border-[#1d2c4a] text-slate-300 hover:border-[#00a3ff]/50'
                }`}
              >
                <div className={`text-[11px] capitalize ${active ? 'text-[#f5c451]' : 'text-slate-400'}`}>
                  {day.weekday}
                </div>
                <div className="text-sm font-mono font-bold tabular-nums">{day.dayNum}</div>
                <div className={`text-[10px] ${active ? 'text-blue-100' : 'text-slate-500'}`}>
                  {day.month}
                </div>
              </button>
            );
          })}
        </div>
      )}

      <DataSourceNotice
        source={source}
        notice={notice}
        updatedAt={updatedAt}
        onRefresh={() => void loadCalendarData(false)}
        refreshing={loading}
      />

      {loading ? (
        <div className="h-44 rounded-[13px] bg-[#141e30] border border-[#29374c] animate-pulse" />
      ) : error ? (
        <div className="p-6 rounded-[13px] bg-[#141e30] border border-red-500/30 text-sm text-red-300">
          {error}
        </div>
      ) : viewMode === 'week' ? (
        <div className="space-y-6">
          {weekDates.map((iso) => {
            const dayFiltered = (weekMatchesByDay[iso] ?? []).filter(filterMatch);
            const heading = new Date(`${iso}T12:00:00`).toLocaleDateString(intlLocale, {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
            });
            return (
              <section key={iso} className="space-y-3">
                <div className="flex items-center justify-between gap-2 border-b border-[#1d2c4a] pb-2">
                  <h2 className="text-sm sm:text-base font-display font-bold text-white capitalize">
                    {heading}
                  </h2>
                  <span className="text-xs font-mono text-[#00a3ff]">
                    {dayFiltered.length} partidos
                  </span>
                </div>
                <MatchGroupList
                  matches={dayFiltered}
                  emptyTitle="Sin partidos este día"
                  emptyDescription="Prueba otro filtro de país o competición."
                />
              </section>
            );
          })}
        </div>
      ) : (
        <MatchGroupList
          matches={filteredMatches}
          emptyTitle="Sin partidos registrados en esta fecha"
          emptyDescription="Selecciona otro día o ajusta los filtros de país y competición."
        />
      )}
    </div>
  );
}

