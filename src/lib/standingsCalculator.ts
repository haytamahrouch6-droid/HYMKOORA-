import type { StandingRow } from '../types/football';

export type ResultadoPartido = 'G' | 'E' | 'P';
export type VenueFilter = 'all' | 'home' | 'away';
export type TieBreakerMode = 'standard' | 'head_to_head';
export type ZoneKind = 'champions' | 'europa' | 'conference' | 'relegation' | null;

export interface TablaEquipo {
  nombre: string;
  pj: number;
  g: number;
  e: number;
  p: number;
  gf: number;
  gc: number;
  dif: number;
  pts: number;
  racha: ResultadoPartido[];
}

export interface CalculatorMatchInput {
  id: string;
  matchday: number;
  homeTeam: string;
  awayTeam: string;
  homeGoals: number;
  awayGoals: number;
  played: boolean;
}

export interface CustomTournamentRecord {
  id: string;
  name: string;
  country: string;
  season: string;
  description?: string;
  teamNames: string[];
  publicVisible: boolean;
}

export interface CustomTournamentMatchRecord extends CalculatorMatchInput {
  tournamentId: string;
  publicVisible: boolean;
}

export interface SavedSimulationRecord {
  id: string;
  uid: string;
  title: string;
  teamNames: string[];
  tieBreakerMode: TieBreakerMode;
  matchesCount: number;
}

export interface SimulatedStandingRow extends StandingRow {
  rankDelta: number;
}

export const calcularPuntos = (ganados: number, empatados: number): number => {
  return ganados * 3 + empatados;
};

export function actualizarEquipo(equipo: TablaEquipo, resultado: ResultadoPartido): TablaEquipo {
  const next: TablaEquipo = {
    ...equipo,
    racha: [...equipo.racha],
  };

  next.pj += 1;

  if (resultado === 'G') {
    next.g += 1;
    next.pts += 3;
  } else if (resultado === 'E') {
    next.e += 1;
    next.pts += 1;
  } else if (resultado === 'P') {
    next.p += 1;
  }

  next.pts = calcularPuntos(next.g, next.e);
  next.racha = [...next.racha, resultado].slice(-5);

  return next;
}

function crearEquipoVacio(nombre: string): TablaEquipo {
  return {
    nombre,
    pj: 0,
    g: 0,
    e: 0,
    p: 0,
    gf: 0,
    gc: 0,
    dif: 0,
    pts: 0,
    racha: [],
  };
}

export function sanitizarGoles(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(99, Math.trunc(value)));
}

export function aplicarMarcadorPartido(
  equiposMap: Map<string, TablaEquipo>,
  homeTeamName: string,
  awayTeamName: string,
  homeGoalsRaw: number,
  awayGoalsRaw: number,
  venue: VenueFilter = 'all',
): void {
  const homeName = homeTeamName.trim();
  const awayName = awayTeamName.trim();
  if (!homeName || !awayName || homeName === awayName) return;

  const homeGoals = sanitizarGoles(homeGoalsRaw);
  const awayGoals = sanitizarGoles(awayGoalsRaw);

  let homeRes: ResultadoPartido = 'E';
  let awayRes: ResultadoPartido = 'E';
  if (homeGoals > awayGoals) {
    homeRes = 'G';
    awayRes = 'P';
  } else if (homeGoals < awayGoals) {
    homeRes = 'P';
    awayRes = 'G';
  }

  if (venue === 'all' || venue === 'home') {
    const homeBase = equiposMap.get(homeName) ?? crearEquipoVacio(homeName);
    const homeConGoles: TablaEquipo = {
      ...homeBase,
      gf: homeBase.gf + homeGoals,
      gc: homeBase.gc + awayGoals,
      dif: homeBase.gf + homeGoals - (homeBase.gc + awayGoals),
    };
    equiposMap.set(homeName, actualizarEquipo(homeConGoles, homeRes));
  }

  if (venue === 'all' || venue === 'away') {
    const awayBase = equiposMap.get(awayName) ?? crearEquipoVacio(awayName);
    const awayConGoles: TablaEquipo = {
      ...awayBase,
      gf: awayBase.gf + awayGoals,
      gc: awayBase.gc + homeGoals,
      dif: awayBase.gf + awayGoals - (awayBase.gc + homeGoals),
    };
    equiposMap.set(awayName, actualizarEquipo(awayConGoles, awayRes));
  }
}

function compareStandard(a: TablaEquipo, b: TablaEquipo): number {
  return (
    b.pts - a.pts ||
    b.dif - a.dif ||
    b.gf - a.gf ||
    a.nombre.localeCompare(b.nombre, 'es')
  );
}

function computeMiniLeagueMap(
  tiedNames: string[],
  matches: CalculatorMatchInput[],
  venue: VenueFilter = 'all',
): Map<string, TablaEquipo> {
  const allowed = new Set(tiedNames);
  const miniMap = new Map<string, TablaEquipo>();
  for (const name of tiedNames) {
    miniMap.set(name, crearEquipoVacio(name));
  }
  const ordered = [...matches].sort((a, b) => a.matchday - b.matchday);
  for (const m of ordered) {
    if (!m.played) continue;
    if (!allowed.has(m.homeTeam.trim()) || !allowed.has(m.awayTeam.trim())) continue;
    aplicarMarcadorPartido(miniMap, m.homeTeam, m.awayTeam, m.homeGoals, m.awayGoals, venue);
  }
  return miniMap;
}

export function ordenarClasificacion(
  equipos: TablaEquipo[],
  options?: {
    tieBreaker?: TieBreakerMode;
    matches?: CalculatorMatchInput[];
    venue?: VenueFilter;
  },
): TablaEquipo[] {
  const tieBreaker = options?.tieBreaker ?? 'standard';
  const matches = options?.matches;
  const venue = options?.venue ?? 'all';

  if (tieBreaker !== 'head_to_head' || !matches || matches.length === 0) {
    return [...equipos].sort(compareStandard);
  }

  // Group by points, then apply head-to-head mini-league among tied teams
  const sortedByPoints = [...equipos].sort((a, b) => b.pts - a.pts);
  const result: TablaEquipo[] = [];

  let i = 0;
  while (i < sortedByPoints.length) {
    let j = i + 1;
    while (j < sortedByPoints.length && sortedByPoints[j].pts === sortedByPoints[i].pts) {
      j += 1;
    }
    const group = sortedByPoints.slice(i, j);
    if (group.length === 1) {
      result.push(group[0]);
    } else {
      const miniMap = computeMiniLeagueMap(
        group.map((g) => g.nombre),
        matches,
        venue,
      );
      group.sort((a, b) => {
        const ma = miniMap.get(a.nombre) ?? crearEquipoVacio(a.nombre);
        const mb = miniMap.get(b.nombre) ?? crearEquipoVacio(b.nombre);
        return (
          mb.pts - ma.pts ||
          mb.dif - ma.dif ||
          mb.gf - ma.gf ||
          compareStandard(a, b)
        );
      });
      result.push(...group);
    }
    i = j;
  }

  return result;
}

export function recalcularClasificacionDesdePartidos(
  teamNames: string[],
  matches: CalculatorMatchInput[],
  options?: {
    venue?: VenueFilter;
    tieBreaker?: TieBreakerMode;
  },
): TablaEquipo[] {
  const venue = options?.venue ?? 'all';
  const tieBreaker = options?.tieBreaker ?? 'standard';
  const equiposMap = new Map<string, TablaEquipo>();

  for (const rawName of teamNames) {
    const clean = rawName.trim().slice(0, 60);
    if (clean && !equiposMap.has(clean)) {
      equiposMap.set(clean, crearEquipoVacio(clean));
    }
  }

  const orderedMatches = [...matches].sort((a, b) => a.matchday - b.matchday);

  for (const m of orderedMatches) {
    if (!m.played) continue;
    aplicarMarcadorPartido(
      equiposMap,
      m.homeTeam,
      m.awayTeam,
      m.homeGoals,
      m.awayGoals,
      venue,
    );
  }

  return ordenarClasificacion(Array.from(equiposMap.values()), {
    tieBreaker,
    matches: orderedMatches,
    venue,
  });
}

export function inferirZonasTabla(totalTeams: number, rank: number): ZoneKind {
  if (totalTeams <= 1) return null;
  if (totalTeams >= 16) {
    if (rank <= 4) return 'champions';
    if (rank === 5) return 'europa';
    if (rank === 6) return 'conference';
    if (rank >= totalTeams - 2) return 'relegation';
    return null;
  }
  if (totalTeams >= 8) {
    if (rank <= 2) return 'champions';
    if (rank === 3) return 'europa';
    if (rank >= totalTeams - 1) return 'relegation';
    return null;
  }
  if (totalTeams >= 4) {
    if (rank === 1) return 'champions';
    if (rank === 2) return 'europa';
    if (rank === totalTeams) return 'relegation';
    return null;
  }
  return rank === 1 ? 'champions' : null;
}

export function getZoneLabel(zone: ZoneKind): string {
  switch (zone) {
    case 'champions':
      return 'Champions';
    case 'europa':
      return 'Europa';
    case 'conference':
      return 'Conference';
    case 'relegation':
      return 'Descenso';
    default:
      return 'Zona media';
  }
}

export function simularClasificacionSobreBase(
  baseStandings: StandingRow[],
  simulatedMatches: CalculatorMatchInput[],
  options?: {
    tieBreaker?: TieBreakerMode;
  },
): SimulatedStandingRow[] {
  const equiposMap = new Map<string, TablaEquipo>();
  const baseByName = new Map<string, StandingRow>();
  const adjustmentByName = new Map<string, number>();

  for (const row of baseStandings) {
    const cleanName = row.teamName.trim();
    baseByName.set(cleanName, row);
    const calcBase = calcularPuntos(row.win, row.draw);
    adjustmentByName.set(cleanName, row.points - calcBase);

    const parsedForm = row.form
      .toUpperCase()
      .split('')
      .map((c): ResultadoPartido | null =>
        c === 'W' || c === 'G'
          ? 'G'
          : c === 'D' || c === 'E'
            ? 'E'
            : c === 'L' || c === 'P'
              ? 'P'
              : null,
      )
      .filter((x): x is ResultadoPartido => x !== null);

    equiposMap.set(cleanName, {
      nombre: cleanName,
      pj: row.played,
      g: row.win,
      e: row.draw,
      p: row.loss,
      gf: row.goalsFor,
      gc: row.goalsAgainst,
      dif: row.goalDiff,
      pts: row.points,
      racha: parsedForm.slice(-5),
    });
  }

  const orderedMatches = [...simulatedMatches].sort((a, b) => a.matchday - b.matchday);
  for (const m of orderedMatches) {
    if (!m.played) continue;
    aplicarMarcadorPartido(equiposMap, m.homeTeam, m.awayTeam, m.homeGoals, m.awayGoals, 'all');
  }

  // Reapply any federation point deduction/bonus if present on official base
  for (const [name, equipo] of equiposMap.entries()) {
    const adj = adjustmentByName.get(name) ?? 0;
    if (adj !== 0) {
      equiposMap.set(name, {
        ...equipo,
        pts: calcularPuntos(equipo.g, equipo.e) + adj,
      });
    }
  }

  const sorted = ordenarClasificacion(Array.from(equiposMap.values()), {
    tieBreaker: options?.tieBreaker ?? 'standard',
    matches: orderedMatches,
  });

  // Preserve rank-based zone profile from the official standings table
  const rankZones = new Map<number, StandingRow['zone']>();
  for (const r of baseStandings) {
    rankZones.set(r.rank, r.zone ?? null);
  }

  return sorted.map((team, idx) => {
    const newRank = idx + 1;
    const base = baseByName.get(team.nombre);
    const baseRank = base?.rank ?? newRank;
    const formStr = team.racha
      .map((r) => (r === 'G' ? 'W' : r === 'E' ? 'D' : 'L'))
      .join('');

    return {
      rank: newRank,
      rankDelta: baseRank - newRank,
      teamId: base?.teamId ?? -(idx + 1),
      teamName: team.nombre,
      teamShortCode: base?.teamShortCode ?? team.nombre.slice(0, 3).toUpperCase(),
      teamLogo: base?.teamLogo,
      primaryColor: base?.primaryColor ?? '#0066ff',
      played: team.pj,
      win: team.g,
      draw: team.e,
      loss: team.p,
      goalsFor: team.gf,
      goalsAgainst: team.gc,
      goalDiff: team.dif,
      points: team.pts,
      form: formStr,
      zone: rankZones.get(newRank) ?? base?.zone ?? inferirZonasTabla(sorted.length, newRank),
      groupName: base?.groupName,
    };
  });
}

export function generarCalendarioTodosContraTodos(
  rawTeams: string[],
  doubleRound = false,
): CalculatorMatchInput[] {
  const cleanTeams = Array.from(
    new Set(rawTeams.map((t) => t.trim().slice(0, 60)).filter(Boolean)),
  ).slice(0, 24);

  if (cleanTeams.length < 2) return [];

  const list = [...cleanTeams];
  const hasBye = list.length % 2 === 1;
  if (hasBye) list.push('__BYE__');

  const n = list.length;
  const totalRounds = n - 1;
  const matches: CalculatorMatchInput[] = [];
  const rot = list.slice(1);
  const fixed = list[0];

  const buildRound = (roundIndex: number) => {
    const circle = [fixed, ...rot];
    const matchday = roundIndex + 1;
    for (let i = 0; i < n / 2; i += 1) {
      const a = circle[i];
      const b = circle[n - 1 - i];
      if (a === '__BYE__' || b === '__BYE__') continue;
      const swap = (roundIndex + i) % 2 === 1;
      const homeTeam = swap ? b : a;
      const awayTeam = swap ? a : b;
      matches.push({
        id: `m_${matchday}_${i + 1}_${Date.now().toString(36)}`,
        matchday,
        homeTeam,
        awayTeam,
        homeGoals: 0,
        awayGoals: 0,
        played: false,
      });
    }
  };

  for (let r = 0; r < totalRounds; r += 1) {
    buildRound(r);
    const last = rot.pop();
    if (last !== undefined) rot.unshift(last);
  }

  if (doubleRound) {
    const rot2 = list.slice(1);
    for (let r = 0; r < totalRounds; r += 1) {
      const circle = [fixed, ...rot2];
      const matchday = totalRounds + r + 1;
      for (let i = 0; i < n / 2; i += 1) {
        const a = circle[i];
        const b = circle[n - 1 - i];
        if (a === '__BYE__' || b === '__BYE__') continue;
        const swap = (r + i) % 2 === 1;
        const homeTeam = swap ? a : b;
        const awayTeam = swap ? b : a;
        matches.push({
          id: `m_${matchday}_${i + 1}_v_${Date.now().toString(36)}`,
          matchday,
          homeTeam,
          awayTeam,
          homeGoals: 0,
          awayGoals: 0,
          played: false,
        });
      }
      const last = rot2.pop();
      if (last !== undefined) rot2.unshift(last);
    }
  }

  return matches;
}

export interface SimulatorPreset {
  id: string;
  label: string;
  teams: string[];
  matches: CalculatorMatchInput[];
}

export const SIMULATOR_PRESETS: SimulatorPreset[] = [
  {
    id: 'cuadrangular_hymkoora',
    label: 'Cuadrangular HYMKOORA (4 equipos)',
    teams: ['Atlético Azul', 'Real Dorado', 'Deportivo Norte', 'Club Costero'],
    matches: [
      {
        id: 'p1_m1',
        matchday: 1,
        homeTeam: 'Atlético Azul',
        awayTeam: 'Real Dorado',
        homeGoals: 2,
        awayGoals: 1,
        played: true,
      },
      {
        id: 'p1_m2',
        matchday: 1,
        homeTeam: 'Deportivo Norte',
        awayTeam: 'Club Costero',
        homeGoals: 1,
        awayGoals: 1,
        played: true,
      },
      {
        id: 'p1_m3',
        matchday: 2,
        homeTeam: 'Real Dorado',
        awayTeam: 'Deportivo Norte',
        homeGoals: 3,
        awayGoals: 0,
        played: true,
      },
      {
        id: 'p1_m4',
        matchday: 2,
        homeTeam: 'Club Costero',
        awayTeam: 'Atlético Azul',
        homeGoals: 0,
        awayGoals: 2,
        played: true,
      },
      {
        id: 'p1_m5',
        matchday: 3,
        homeTeam: 'Atlético Azul',
        awayTeam: 'Deportivo Norte',
        homeGoals: 0,
        awayGoals: 0,
        played: false,
      },
      {
        id: 'p1_m6',
        matchday: 3,
        homeTeam: 'Club Costero',
        awayTeam: 'Real Dorado',
        homeGoals: 0,
        awayGoals: 0,
        played: false,
      },
    ],
  },
  {
    id: 'liga_seis',
    label: 'Liguilla de 6 equipos (vacío)',
    teams: [
      'Equipo A',
      'Equipo B',
      'Equipo C',
      'Equipo D',
      'Equipo E',
      'Equipo F',
    ],
    matches: [],
  },
];
