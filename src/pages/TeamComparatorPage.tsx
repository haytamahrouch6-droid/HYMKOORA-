import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeftRight, ChevronRight, Scale, Search, Swords } from 'lucide-react';
import { TeamBadge } from '../components/BrandLogo';
import { DataSourceNotice } from '../components/DataSourceNotice';
import { fetchAllTeams, fetchTeamDetail } from '../lib/api';
import { getCountryFlag } from '../lib/flags';
import type { DataSourceMode, TeamDetailPayload, TeamSummary } from '../types/football';

function FormStrip({ form }: { form: string }) {
  if (!form) {
    return <span className="text-xs text-slate-400">Datos no disponibles</span>;
  }
  return (
    <div className="flex items-center gap-1">
      {form
        .slice(-5)
        .split('')
        .map((c, idx) => {
          const u = c.toUpperCase();
          const label = u === 'W' ? 'G' : u === 'D' ? 'E' : u === 'L' ? 'P' : u;
          const cls =
            u === 'W'
              ? 'bg-[#0066ff]/25 text-[#00a3ff] border-[#00a3ff]/50'
              : u === 'D'
                ? 'bg-white/10 text-white border-white/30'
                : 'bg-rose-500/15 text-rose-400 border-rose-500/35';
          return (
            <span
              key={idx}
              className={`w-6 h-6 rounded inline-flex items-center justify-center font-mono text-[11px] font-bold border ${cls}`}
            >
              {label}
            </span>
          );
        })}
    </div>
  );
}

const RIVALRY_PRESETS = [
  { label: 'El Clásico (Real Madrid vs FC Barcelona)', a: 86, b: 83 },
  { label: 'Premier (Liverpool vs Arsenal)', a: 364, b: 359 },
  { label: 'Europa (PSG vs Bayern Múnich)', a: 160, b: 132 },
  { label: 'Selecciones (Marruecos vs España)', a: 2869, b: 164 },
];

export function TeamComparatorPage() {
  const [teams, setTeams] = useState<TeamSummary[]>([]);
  const [teamAId, setTeamAId] = useState<number>(86);
  const [teamBId, setTeamBId] = useState<number>(83);
  const [searchA, setSearchA] = useState('');
  const [searchB, setSearchB] = useState('');

  const [detailA, setDetailA] = useState<TeamDetailPayload | null>(null);
  const [detailB, setDetailB] = useState<TeamDetailPayload | null>(null);
  const [source, setSource] = useState<DataSourceMode>('unavailable');
  const [notice, setNotice] = useState<string | undefined>();
  const [updatedAt, setUpdatedAt] = useState<string | undefined>();
  const [loadingTeams, setLoadingTeams] = useState(true);
  const [loadingComparison, setLoadingComparison] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoadingTeams(true);
    fetchAllTeams()
      .then((res) => {
        if (cancelled) return;
        const list = res.data ?? [];
        setTeams(list);
        if (list.length >= 2) {
          if (!list.some((t) => t.id === teamAId)) setTeamAId(list[0].id);
          if (!list.some((t) => t.id === teamBId)) setTeamBId(list[1].id);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'No se pudieron cargar los equipos.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingTeams(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const loadComparison = useCallback(async () => {
    if (!teamAId || !teamBId) return;
    setLoadingComparison(true);
    setError(null);
    try {
      const [resA, resB] = await Promise.all([
        fetchTeamDetail(teamAId),
        fetchTeamDetail(teamBId),
      ]);
      setDetailA(resA.data ?? null);
      setDetailB(resB.data ?? null);
      setSource(resA.source !== 'unavailable' ? resA.source : resB.source);
      setNotice(resA.notice || resB.notice);
      setUpdatedAt(resA.updatedAt || resB.updatedAt);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo realizar la comparativa en este momento.',
      );
    } finally {
      setLoadingComparison(false);
    }
  }, [teamAId, teamBId]);

  useEffect(() => {
    void loadComparison();
  }, [loadComparison]);

  const filteredTeamsA = useMemo(() => {
    const q = searchA.trim().toLowerCase();
    if (!q) return teams.slice(0, 120);
    return teams
      .filter((t) => `${t.name} ${t.country} ${t.leagueName}`.toLowerCase().includes(q))
      .slice(0, 120);
  }, [teams, searchA]);

  const filteredTeamsB = useMemo(() => {
    const q = searchB.trim().toLowerCase();
    if (!q) return teams.slice(0, 120);
    return teams
      .filter((t) => `${t.name} ${t.country} ${t.leagueName}`.toLowerCase().includes(q))
      .slice(0, 120);
  }, [teams, searchB]);

  const sharedMatches = useMemo(() => {
    if (!detailA || !detailB) return [];
    const bId = detailB.team.id;
    const matchesA = [...detailA.recentMatches, ...detailA.upcomingMatches];
    return matchesA.filter((m) => m.homeTeam.id === bId || m.awayTeam.id === bId);
  }, [detailA, detailB]);

  const comparisonRows = useMemo(() => {
    if (!detailA || !detailB) return [];
    const a = detailA.seasonStats;
    const b = detailB.seasonStats;
    const gdA = a.goalsFor - a.goalsAgainst;
    const gdB = b.goalsFor - b.goalsAgainst;
    return [
      {
        label: 'Posición en liga',
        valA: detailA.currentRank !== null ? `#${detailA.currentRank}` : 'Datos no disponibles',
        valB: detailB.currentRank !== null ? `#${detailB.currentRank}` : 'Datos no disponibles',
        numA: detailA.currentRank !== null ? -detailA.currentRank : null,
        numB: detailB.currentRank !== null ? -detailB.currentRank : null,
      },
      {
        label: 'Puntos totales (3-1-0)',
        valA: detailA.points !== null ? detailA.points : 'Datos no disponibles',
        valB: detailB.points !== null ? detailB.points : 'Datos no disponibles',
        numA: detailA.points,
        numB: detailB.points,
      },
      { label: 'Partidos jugados', valA: a.played, valB: b.played, numA: a.played, numB: b.played },
      { label: 'Victorias', valA: a.wins, valB: b.wins, numA: a.wins, numB: b.wins },
      { label: 'Empates', valA: a.draws, valB: b.draws, numA: null, numB: null },
      { label: 'Derrotas', valA: a.losses, valB: b.losses, numA: -a.losses, numB: -b.losses },
      { label: 'Goles a favor', valA: a.goalsFor, valB: b.goalsFor, numA: a.goalsFor, numB: b.goalsFor },
      { label: 'Goles en contra', valA: a.goalsAgainst, valB: b.goalsAgainst, numA: -a.goalsAgainst, numB: -b.goalsAgainst },
      {
        label: 'Diferencia de goles',
        valA: gdA > 0 ? `+${gdA}` : gdA,
        valB: gdB > 0 ? `+${gdB}` : gdB,
        numA: gdA,
        numB: gdB,
      },
      {
        label: 'Porterías a cero',
        valA: a.cleanSheets !== null ? a.cleanSheets : 'Datos no disponibles',
        valB: b.cleanSheets !== null ? b.cleanSheets : 'Datos no disponibles',
        numA: a.cleanSheets,
        numB: b.cleanSheets,
      },
      {
        label: 'Posesión media',
        valA: a.avgPossession !== null ? `${a.avgPossession}%` : 'Datos no disponibles',
        valB: b.avgPossession !== null ? `${b.avgPossession}%` : 'Datos no disponibles',
        numA: a.avgPossession,
        numB: b.avgPossession,
      },
    ];
  }, [detailA, detailB]);

  const swapTeams = () => {
    setTeamAId(teamBId);
    setTeamBId(teamAId);
  };

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-[#00a3ff]/40 bg-gradient-to-r from-[#05080f] via-[#0a1428] to-[#003388]/50 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#00a3ff]">
              <Scale className="w-4 h-4 shrink-0" />
              <span>Comparador oficial cara a cara · Estadísticas reales de temporada</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-white tracking-tight text-balance">
              Comparador de <span className="text-[#00a3ff]">Equipos</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-300">
              Selecciona dos clubes o selecciones del mundo para comparar puntos, goles, racha de últimos cinco partidos y enfrentamientos directos.
            </p>
          </div>

          <button
            type="button"
            onClick={swapTeams}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] text-white text-xs font-bold inline-flex items-center gap-1.5 self-start lg:self-auto shrink-0 transition-colors"
          >
            <ArrowLeftRight className="w-4 h-4" />
            <span>Intercambiar equipos</span>
          </button>
        </div>

        {/* Quick Rivalry Presets */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {RIVALRY_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                setTeamAId(preset.a);
                setTeamBId(preset.b);
              }}
              className="min-h-[34px] px-3 py-1 rounded-lg bg-[#05080f] hover:bg-[#101c33] border border-[#1d2c4a] hover:border-[#00a3ff]/60 text-xs font-medium text-slate-200 whitespace-nowrap shrink-0 transition-colors"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </section>

      {/* Selectors */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[
          {
            label: 'Equipo A',
            selectedId: teamAId,
            onSelect: setTeamAId,
            search: searchA,
            onSearch: setSearchA,
            options: filteredTeamsA,
          },
          {
            label: 'Equipo B',
            selectedId: teamBId,
            onSelect: setTeamBId,
            search: searchB,
            onSearch: setSearchB,
            options: filteredTeamsB,
          },
        ].map((slot) => (
          <div
            key={slot.label}
            className="rounded-xl bg-[#0a1222] border border-[#1d2c4a] p-4 space-y-2.5"
          >
            <div className="text-xs font-bold text-[#00a3ff]">{slot.label}</div>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={slot.search}
                onChange={(e) => slot.onSearch(e.target.value)}
                placeholder={`Filtrar lista para ${slot.label}...`}
                aria-label={`Filtrar lista para ${slot.label}`}
                className="w-full min-h-[38px] pl-8 pr-3 rounded-lg bg-[#05080f] border border-[#1d2c4a] text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-[#00a3ff]"
              />
            </div>
            <select
              value={slot.selectedId}
              onChange={(e) => slot.onSelect(Number(e.target.value))}
              disabled={loadingTeams}
              aria-label={`Seleccionar ${slot.label}`}
              className="w-full min-h-[42px] px-3 rounded-lg bg-[#05080f] border border-[#0066ff]/40 text-xs sm:text-sm text-white focus:outline-none focus:border-[#00a3ff]"
            >
              {slot.options.map((team) => (
                <option key={`${slot.label}-${team.id}`} value={team.id}>
                  {team.name} · {team.leagueName} ({team.country})
                </option>
              ))}
            </select>
          </div>
        ))}
      </section>

      <DataSourceNotice
        source={source}
        notice={notice}
        updatedAt={updatedAt}
        onRefresh={() => void loadComparison()}
        refreshing={loadingComparison}
      />

      {loadingComparison ? (
        <div className="h-80 rounded-xl bg-[#0a1222] border border-[#1d2c4a] animate-pulse" />
      ) : error ? (
        <div className="p-6 rounded-xl bg-[#0a1222] border border-red-500/40 text-sm text-red-300">
          {error}
        </div>
      ) : !detailA || !detailB ? (
        <div className="p-8 rounded-xl bg-[#0a1222] border border-[#1d2c4a] text-center text-sm text-slate-400">
          Datos no disponibles para la comparativa seleccionada.
        </div>
      ) : (
        <div className="space-y-5">
          {/* Team Banners Side by Side */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[detailA, detailB].map((detail, idx) => (
              <div
                key={`${detail.team.id}-${idx}`}
                className="rounded-xl bg-[#0a1222] border border-[#1d2c4a] p-4 flex items-center justify-between gap-3"
              >
                <Link
                  to={`/equipo/${detail.team.id}`}
                  className="flex items-center gap-3 min-w-0 flex-1 group"
                >
                  <TeamBadge
                    name={detail.team.name}
                    shortCode={detail.team.shortCode}
                    logo={detail.team.logo}
                    primaryColor={detail.team.primaryColor}
                    size="lg"
                  />
                  <div className="min-w-0 space-y-1">
                    <div className="text-base font-display font-bold text-white group-hover:text-[#00a3ff] truncate transition-colors">
                      {detail.team.name}
                    </div>
                    <div className="text-xs text-slate-400 truncate">
                      {getCountryFlag(detail.team.country)} {detail.team.country} · {detail.team.leagueName}
                    </div>
                    <FormStrip form={detail.form} />
                  </div>
                </Link>
                <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
              </div>
            ))}
          </div>

          {/* Metrics Comparison Table */}
          <section className="rounded-xl bg-[#0a1222] border border-[#1d2c4a] overflow-hidden">
            <div className="px-4 py-3 bg-[#05080f] border-b border-[#1d2c4a] grid grid-cols-3 items-center text-xs font-bold text-white">
              <span className="truncate">{detailA.team.shortCode}</span>
              <span className="text-center text-[#00a3ff]">Comparativa</span>
              <span className="text-right truncate">{detailB.team.shortCode}</span>
            </div>
            <div className="divide-y divide-[#1d2c4a]/80">
              {comparisonRows.map((row) => {
                const aBetter =
                  row.numA !== null && row.numB !== null && row.numA > row.numB;
                const bBetter =
                  row.numA !== null && row.numB !== null && row.numB > row.numA;
                return (
                  <div
                    key={row.label}
                    className="px-4 py-3 grid grid-cols-3 items-center gap-2 text-xs sm:text-sm"
                  >
                    <span
                      className={`font-mono tabular-nums font-bold ${
                        aBetter ? 'text-[#00a3ff]' : 'text-white'
                      }`}
                    >
                      {row.valA}
                    </span>
                    <span className="text-center text-xs text-slate-400">{row.label}</span>
                    <span
                      className={`text-right font-mono tabular-nums font-bold ${
                        bBetter ? 'text-[#00a3ff]' : 'text-white'
                      }`}
                    >
                      {row.valB}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Direct Matches Between Both Selected Teams */}
          <section className="rounded-xl bg-[#0a1222] border border-[#1d2c4a] p-4 space-y-3">
            <div className="flex items-center gap-2 text-sm font-display font-bold text-white">
              <Swords className="w-4 h-4 text-[#00a3ff]" />
              <span>Cruces recientes o programados entre ambos</span>
            </div>
            {sharedMatches.length === 0 ? (
              <p className="text-xs text-slate-400">
                No figuran enfrentamientos recientes o próximos entre {detailA.team.name} y {detailB.team.name} en el calendario actual de esta fuente.
              </p>
            ) : (
              <div className="divide-y divide-[#1d2c4a]">
                {sharedMatches.map((m) => (
                  <Link
                    key={m.id}
                    to={`/partido/${m.id}`}
                    className="py-2.5 flex items-center justify-between gap-3 text-xs sm:text-sm hover:text-[#00a3ff] transition-colors"
                  >
                    <span className="text-slate-400 font-mono tabular-nums shrink-0">
                      {m.date}
                    </span>
                    <span className="text-white font-medium truncate">
                      {m.homeTeam.name} {m.homeScore !== null ? m.homeScore : '-'} :{' '}
                      {m.awayScore !== null ? m.awayScore : '-'} {m.awayTeam.name}
                    </span>
                    <span className="text-slate-400 truncate hidden sm:inline">
                      {m.leagueName}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </section>

          {/* Recent Performance (Rendimiento reciente - últimos partidos) */}
          <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[detailA, detailB].map((detail, idx) => (
              <div
                key={`recent-${detail.team.id}-${idx}`}
                className="rounded-xl bg-[#0a1222] border border-[#1d2c4a] p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <TeamBadge
                      name={detail.team.name}
                      shortCode={detail.team.shortCode}
                      logo={detail.team.logo}
                      size="sm"
                    />
                    <h3 className="text-sm font-display font-bold text-white truncate">
                      Últimos partidos · {detail.team.shortCode}
                    </h3>
                  </div>
                  <FormStrip form={detail.form} />
                </div>

                {detail.recentMatches.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    No hay resultados recientes registrados en esta competición.
                  </p>
                ) : (
                  <div className="divide-y divide-[#1d2c4a]">
                    {detail.recentMatches.slice(0, 5).map((m) => {
                      const isHome = m.homeTeam.id === detail.team.id;
                      const opponent = isHome ? m.awayTeam : m.homeTeam;
                      const hs = m.homeScore;
                      const as = m.awayScore;
                      let outcome = 'E';
                      let outcomeCls = 'bg-white/10 text-white border-white/25';
                      if (hs !== null && as !== null) {
                        const myGoals = isHome ? hs : as;
                        const oppGoals = isHome ? as : hs;
                        if (myGoals > oppGoals) {
                          outcome = 'G';
                          outcomeCls = 'bg-[#0066ff]/25 text-[#00a3ff] border-[#00a3ff]/50';
                        } else if (myGoals < oppGoals) {
                          outcome = 'P';
                          outcomeCls = 'bg-rose-500/15 text-rose-400 border-rose-500/35';
                        }
                      }
                      return (
                        <Link
                          key={m.id}
                          to={`/partido/${m.id}`}
                          className="py-2.5 flex items-center justify-between gap-2 text-xs hover:text-[#00a3ff] transition-colors"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`w-5 h-5 rounded inline-flex items-center justify-center font-mono text-[10px] font-bold border shrink-0 ${outcomeCls}`}
                            >
                              {outcome}
                            </span>
                            <span className="text-slate-400 font-mono shrink-0">{m.date}</span>
                            <span className="text-white font-medium truncate">
                              {isHome ? 'vs' : '@'} {opponent.name}
                            </span>
                          </div>
                          <span className="font-mono font-bold text-white tabular-nums shrink-0">
                            {hs !== null && as !== null ? `${hs} - ${as}` : m.statusShort}
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
          </section>
        </div>
      )}
    </div>
  );
}
