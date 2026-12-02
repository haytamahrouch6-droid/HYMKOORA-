import { GoogleGenAI } from '@google/genai';
import type {
  AssistantRouteShortcut,
  AssistantSearchResponse,
  League,
  Match,
  StandingRow,
  TeamSummary,
  WorldPlayerItem,
  WorldStatPlayerEntry,
} from '../src/types/football.ts';
import {
  getFixtures,
  getGlobalStats,
  getLeagueDetail,
  getUpcomingFixtures,
  getWorldCountries,
  getWorldFootballStats,
  searchFootball,
} from './footballService.ts';
import { getPlayersDirectory, getTeamSquad } from './playersDirectoryService.ts';

interface ChatHistoryTurn {
  role: 'user' | 'assistant';
  content: string;
}

const STOP_WORDS = new Set([
  'que', 'como', 'cuando', 'donde', 'quien', 'quienes', 'cual', 'cuales',
  'juega', 'juegan', 'jugar', 'partido', 'partidos', 'horario', 'horarios',
  'resultado', 'resultados', 'hoy', 'ayer', 'manana', 'directo', 'vivo',
  'hora', 'horas', 'espana', 'para', 'con', 'del', 'las', 'los', 'una',
  'unos', 'unas', 'por', 'sobre', 'dime', 'busca', 'buscar', 'muestra',
  'muestrame', 'ver', 'quiero', 'saber', 'tiene', 'tienen', 'esta', 'estan',
  'ahora', 'mismo', 'futbol', 'mundial', 'foto', 'fotos', 'fotografia',
  'jugador', 'jugadores', 'equipo', 'equipos', 'liga', 'ligas', 'pais',
  'paises', 'goleador', 'goleadores', 'asistente', 'asistentes', 'asistencia',
  'asistencias', 'estadistica', 'estadisticas', 'clasificacion', 'tabla',
  'posiciones', 'puntos', 'mejores', 'maximo', 'maximos', 'mas', 'todo',
  'todos', 'todas', 'hay', 'son', 'del', 'actual', 'actuales', 'temporada',
  'hola', 'buenas', 'gracias', 'robot', 'hymkoora',
]);

function normalizeText(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function getMadridDateOffset(daysOffset: number): string {
  const madridToday = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Madrid',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  if (daysOffset === 0) return madridToday;
  const dt = new Date(`${madridToday}T12:00:00`);
  dt.setDate(dt.getDate() + daysOffset);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([
    promise.catch(() => fallback),
    new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms)),
  ]);
}

function detectKnownLeagueId(normPrompt: string): number | undefined {
  if (/laliga|la liga|primera division/.test(normPrompt)) return 140;
  if (/premier/.test(normPrompt)) return 39;
  if (/champions/.test(normPrompt)) return 2;
  if (/europa league/.test(normPrompt)) return 3;
  if (/serie a/.test(normPrompt)) return 135;
  if (/bundesliga/.test(normPrompt)) return 78;
  if (/ligue 1/.test(normPrompt)) return 61;
  if (/botola|marruecos/.test(normPrompt)) return 200;
  if (/libertadores/.test(normPrompt)) return 13;
  if (/saudi/.test(normPrompt)) return 307;
  if (/\bmls\b/.test(normPrompt)) return 253;
  if (/liga mx/.test(normPrompt)) return 262;
  return undefined;
}

function detectKnownTeamId(normPrompt: string): number | undefined {
  if (/real madrid/.test(normPrompt)) return 86;
  if (/barcelona|barca/.test(normPrompt)) return 83;
  if (/atletico/.test(normPrompt)) return 1068;
  if (/athletic/.test(normPrompt)) return 93;
  if (/real sociedad/.test(normPrompt)) return 89;
  if (/sevilla/.test(normPrompt)) return 243;
  if (/betis/.test(normPrompt)) return 244;
  if (/valencia/.test(normPrompt)) return 94;
  if (/villarreal/.test(normPrompt)) return 102;
  if (/liverpool/.test(normPrompt)) return 364;
  if (/manchester city|man city/.test(normPrompt)) return 382;
  if (/manchester united|man united/.test(normPrompt)) return 360;
  if (/arsenal/.test(normPrompt)) return 359;
  if (/chelsea/.test(normPrompt)) return 363;
  if (/tottenham/.test(normPrompt)) return 367;
  if (/bayern/.test(normPrompt)) return 132;
  if (/dortmund/.test(normPrompt)) return 124;
  if (/inter/.test(normPrompt)) return 110;
  if (/juventus/.test(normPrompt)) return 111;
  if (/\bmilan\b/.test(normPrompt)) return 103;
  if (/napoli/.test(normPrompt)) return 114;
  if (/roma/.test(normPrompt)) return 104;
  if (/paris|psg/.test(normPrompt)) return 160;
  if (/benfica/.test(normPrompt)) return 1929;
  if (/porto/.test(normPrompt)) return 437;
  return undefined;
}

const SITE_ROUTE_CATALOG: Array<{
  pattern: RegExp;
  shortcut: AssistantRouteShortcut;
}> = [
  {
    pattern: /\b(noticias|fichajes|mercado|marruecos|comunicados|actualidad)\b/,
    shortcut: {
      path: '/noticias',
      label: 'HYMKOORA News',
      description: 'Noticias internacionales, fichajes, clubes, selecciones, Marruecos y fútbol femenino.',
    },
  },
  {
    pattern: /\b(fichajes|mercado|traspasos|rumores|cesion)\b/,
    shortcut: {
      path: '/fichajes',
      label: 'Mercado y Fichajes',
      description: 'Últimos fichajes confirmados y movimientos del mercado de transferencias.',
    },
  },
  {
    pattern: /\b(tv|television|canal|canales|donde ver|retransmision|retransmisiones|ver partido)\b/,
    shortcut: {
      path: '/hymkoora-tv',
      label: 'HYMKOORA TV',
      description: 'Guía oficial de canales, plataformas por país y horarios para ver cada partido.',
    },
  },
  {
    pattern: /\b(comparar|comparador|vs|cara a cara entre equipos)\b/,
    shortcut: {
      path: '/comparador',
      label: 'Comparador de Equipos',
      description: 'Compara dos clubes cara a cara en goles, victorias, estadísticas y forma reciente.',
    },
  },
  {
    pattern: /\b(calendario|agenda|semanal|mensual|exportar|ics)\b/,
    shortcut: {
      path: '/calendario',
      label: 'Calendario Mundial',
      description: 'Vistas diaria, semanal y mensual con filtros y exportación a tu calendario.',
    },
  },
  {
    pattern: /\b(directo|en vivo|live)\b/,
    shortcut: {
      path: '/directo',
      label: 'Partidos en Directo',
      description: 'Marcadores en directo minuto a minuto, goles y estadísticas.',
    },
  },
  {
    pattern: /\b(clasificacion|tabla|posiciones)\b/,
    shortcut: {
      path: '/clasificaciones',
      label: 'Clasificaciones',
      description: 'Tablas oficiales 3-1-0 y últimos 5 resultados de las ligas mundiales.',
    },
  },
  {
    pattern: /\b(competiciones|ligas|torneos)\b/,
    shortcut: {
      path: '/competiciones',
      label: 'Competiciones del Mundo',
      description: 'Explora todas las ligas y copas internacionales con calendario y escudos.',
    },
  },
  {
    pattern: /\b(alineacion|alineaciones|once|titular)\b/,
    shortcut: {
      path: '/alineaciones',
      label: 'HYMKOORA Alineaciones',
      description: 'Alineaciones confirmadas y probables con campo táctico.',
    },
  },
  {
    pattern: /\b(notificacion|notificaciones|alerta|alertas|aviso)\b/,
    shortcut: {
      path: '/notificaciones',
      label: 'Centro de Alertas',
      description: 'Configura avisos de goles, alineaciones confirmadas, fichajes y noticias.',
    },
  },
  {
    pattern: /\b(cuenta|perfil|sesion|historial|registro|iniciar sesion)\b/,
    shortcut: {
      path: '/cuenta',
      label: 'Mi Cuenta HYMKOORA',
      description: 'Accede a tu perfil, favoritos, historial de consultas y verificación por correo.',
    },
  },
  {
    pattern: /\b(femenino|femenina|liga f|wsl|nwsl)\b/,
    shortcut: {
      path: '/futbol-femenino',
      label: 'Fútbol Femenino',
      description: 'Ligas, partidos y noticias del fútbol femenino internacional.',
    },
  },
  {
    pattern: /\b(idioma|configuracion|zona horaria|tema|ajustes)\b/,
    shortcut: {
      path: '/configuracion',
      label: 'Configuración',
      description: 'Idioma, zona horaria, apariencia y preferencias de navegación.',
    },
  },
];

function detectNavigationRoutes(normPrompt: string): AssistantRouteShortcut[] {
  const isNavQuery =
    /\b(ir a|llevame|abrir|abre|navegar|seccion|secciones|pagina|paginas|donde esta|donde puedo|como ver|como voy|menu|explorar|ayuda)\b/.test(
      normPrompt,
    );
  const matched = SITE_ROUTE_CATALOG.filter((entry) => entry.pattern.test(normPrompt)).map(
    (entry) => entry.shortcut,
  );
  if (matched.length > 0) return matched.slice(0, 4);
  if (isNavQuery) {
    return [
      SITE_ROUTE_CATALOG[5].shortcut,
      SITE_ROUTE_CATALOG[0].shortcut,
      SITE_ROUTE_CATALOG[2].shortcut,
      SITE_ROUTE_CATALOG[4].shortcut,
    ];
  }
  return [];
}

function buildFallbackReply(opts: {
  prompt: string;
  sourceLabel: string;
  wantsLive: boolean;
  wantsYesterday: boolean;
  wantsTomorrow: boolean;
  wantsScorers: boolean;
  wantsAssists: boolean;
  wantsPlayers: boolean;
  wantsStandings: boolean;
  liveMatches: Match[];
  todayMatches: Match[];
  matchedMatches: Match[];
  matchedPlayers: WorldPlayerItem[];
  matchedTeams: TeamSummary[];
  matchedLeagues: League[];
  topScorers: WorldStatPlayerEntry[];
  topAssists: WorldStatPlayerEntry[];
  standings: StandingRow[];
  standingsLeague: League | null;
  matchedRoutes: AssistantRouteShortcut[];
  geminiConfigured: boolean;
}): string {
  const lines: string[] = [];

  if (opts.wantsLive) {
    if (opts.liveMatches.length > 0) {
      lines.push(`Ahora mismo hay ${opts.liveMatches.length} partidos en directo (${opts.sourceLabel}):`);
      for (const m of opts.liveMatches.slice(0, 6)) {
        const min = m.elapsed ? `${m.elapsed}'` : m.statusLabel;
        lines.push(`• ${m.homeTeam.name} ${m.homeScore ?? 0}-${m.awayScore ?? 0} ${m.awayTeam.name} (${min} · ${m.leagueName})`);
      }
    } else {
      lines.push(`No hay partidos disputándose en directo en este instante (${opts.sourceLabel}).`);
      if (opts.todayMatches.length > 0) {
        lines.push(`Hay ${opts.todayMatches.length} encuentros programados o finalizados hoy (horario de España):`);
        for (const m of opts.todayMatches.slice(0, 5)) {
          const scoreOrTime =
            m.homeScore !== null && m.awayScore !== null
              ? `${m.homeScore}-${m.awayScore} (${m.statusLabel})`
              : `${m.kickoffTime} (ESP)`;
          lines.push(`• ${m.homeTeam.name} vs ${m.awayTeam.name} — ${scoreOrTime} · ${m.leagueName}`);
        }
      }
    }
  }

  if (!opts.wantsLive && !opts.wantsPlayers && opts.matchedMatches.length > 0) {
    const scopeLabel = opts.wantsYesterday
      ? 'ayer'
      : opts.wantsTomorrow
        ? 'mañana'
        : 'hoy y próximos';
    lines.push(`Partidos encontrados (${scopeLabel} en horario de España):`);
    for (const m of opts.matchedMatches.slice(0, 6)) {
      const scoreOrTime =
        m.homeScore !== null && m.awayScore !== null
          ? `${m.homeScore}-${m.awayScore} (${m.statusLabel})`
          : `${m.date} ${m.kickoffTime} (ESP)`;
      lines.push(`• [${m.leagueName}] ${m.homeTeam.name} vs ${m.awayTeam.name} — ${scoreOrTime}`);
    }
  }

  if (opts.matchedPlayers.length > 0) {
    lines.push(`Jugadores encontrados con ficha oficial (${opts.matchedPlayers.length}):`);
    for (const p of opts.matchedPlayers.slice(0, 6)) {
      const statBits = [
        p.position,
        p.teamName,
        p.jerseyNumber ? `Dorsal #${p.jerseyNumber}` : null,
        p.appearances !== null ? `${p.appearances} PJ` : null,
        p.goals !== null ? `${p.goals} goles` : null,
        p.assists !== null ? `${p.assists} asist.` : null,
      ].filter(Boolean);
      lines.push(`• ${p.name} — ${statBits.join(' · ')}`);
    }
  }

  if (!opts.wantsLive && opts.wantsPlayers && opts.matchedMatches.length > 0) {
    lines.push(`Partidos relacionados (${opts.wantsTomorrow ? 'mañana' : 'hoy y próximos'} en horario de España):`);
    for (const m of opts.matchedMatches.slice(0, 4)) {
      const scoreOrTime =
        m.homeScore !== null && m.awayScore !== null
          ? `${m.homeScore}-${m.awayScore} (${m.statusLabel})`
          : `${m.date} ${m.kickoffTime} (ESP)`;
      lines.push(`• [${m.leagueName}] ${m.homeTeam.name} vs ${m.awayTeam.name} — ${scoreOrTime}`);
    }
  }

  if (opts.wantsScorers && opts.topScorers.length > 0) {
    lines.push('Máximos goleadores reales disponibles:');
    for (const s of opts.topScorers.slice(0, 6)) {
      lines.push(`• ${s.name} (${s.teamName} · ${s.leagueName}): ${s.goals ?? 0} goles en ${s.appearances ?? 0} PJ`);
    }
  }

  if (opts.wantsAssists && opts.topAssists.length > 0) {
    lines.push('Máximos asistentes reales disponibles:');
    for (const a of opts.topAssists.slice(0, 6)) {
      lines.push(`• ${a.name} (${a.teamName} · ${a.leagueName}): ${a.assists ?? 0} asistencias en ${a.appearances ?? 0} PJ`);
    }
  }

  if (opts.wantsStandings && opts.standings.length > 0 && opts.standingsLeague) {
    lines.push(`Clasificación actual de ${opts.standingsLeague.name} (Top ${Math.min(6, opts.standings.length)}):`);
    for (const row of opts.standings.slice(0, 6)) {
      lines.push(`• ${row.rank}. ${row.teamName} — ${row.points} pts (${row.played} PJ, ${row.win}G ${row.draw}E ${row.loss}P)`);
    }
  }

  if (opts.matchedTeams.length > 0 && lines.length === 0) {
    lines.push('Equipos y selecciones encontrados en HYMKOORA:');
    for (const t of opts.matchedTeams.slice(0, 6)) {
      lines.push(`• ${t.name} (${t.country} · ${t.leagueName})`);
    }
  }

  if (opts.matchedLeagues.length > 0 && lines.length === 0) {
    lines.push('Competiciones encontradas en HYMKOORA:');
    for (const l of opts.matchedLeagues.slice(0, 6)) {
      lines.push(`• ${l.name} (${l.country})`);
    }
  }

  if (opts.matchedRoutes.length > 0 && lines.length === 0) {
    lines.push('Puedo ayudarte a ir directamente a estas secciones de HYMKOORA:');
    for (const r of opts.matchedRoutes) {
      lines.push(`• ${r.label} — ${r.description}`);
    }
  }

  if (lines.length === 0) {
    if (!opts.geminiConfigured) {
      return (
        'No encontré coincidencias directas en los marcadores, plantillas o estadísticas para esa consulta, ' +
        'y el motor conversacional Gemini (GEMINI_API_KEY) aún no está activado en el servidor. ' +
        'Puedes usar los botones de acceso rápido o buscar por equipo, liga, país, goleadores, asistentes o nombre de jugador.'
      );
    }
    return (
      'No encontré coincidencias exactas para esa búsqueda en los datos disponibles ahora mismo. ' +
      'Prueba escribiendo el nombre de un equipo (ej. Real Madrid, Liverpool), jugador (ej. Courtois, Mbappé), competición o país.'
    );
  }

  return lines.join('\n');
}

export async function runRobotAssistantQuery(
  prompt: string,
  history: ChatHistoryTurn[] = [],
): Promise<AssistantSearchResponse> {
  const norm = normalizeText(prompt);

  const wantsLive = /\b(directo|en vivo|jugando ahora|live)\b/.test(norm);
  const wantsYesterday = /\bayer\b/.test(norm);
  const wantsTomorrow = /\bmanana\b/.test(norm);
  const wantsScorers = /\b(goleador|goleadores|pichichi|maximos goleadores|maximo goleador|goles)\b/.test(norm);
  const wantsAssists = /\b(asistente|asistentes|asistencia|asistencias|pases de gol)\b/.test(norm);
  const wantsPlayers = /\b(jugador|jugadores|plantilla|foto|fotos|fotografia|fotografias|dorsal|quien es)\b/.test(norm);
  const wantsStandings = /\b(clasificacion|tabla|posiciones|lider|puntos)\b/.test(norm);
  const wantsCountries = /\b(pais|paises|seleccion|selecciones)\b/.test(norm);
  const wantsStats = /\b(estadistica|estadisticas|tarjeta|tarjetas|amarilla|roja|disciplina)\b/.test(norm);
  const matchedRoutes = detectNavigationRoutes(norm);

  const tokens = norm
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));

  const entityPhrase = tokens.slice(0, 4).join(' ');
  const detectedLeagueId = detectKnownLeagueId(norm);
  const detectedTeamId = detectKnownTeamId(norm);
  const wantsUpcoming = wantsTomorrow || /\b(proximo|proximos|calendario|cuando juega)\b/.test(norm);

  const yesterdayIso = getMadridDateOffset(-1);
  const tomorrowIso = getMadridDateOffset(1);

  const [todayEnvelope, yesterdayEnvelope, tomorrowEnvelope, upcomingEnvelope, searchRes] = await Promise.all([
    withTimeout(getFixtures({}), 12000, {
      source: 'espn',
      updatedAt: new Date().toISOString(),
      data: [],
    }),
    wantsYesterday
      ? withTimeout(getFixtures({ date: yesterdayIso }), 12000, {
          source: 'espn',
          updatedAt: new Date().toISOString(),
          data: [],
        })
      : Promise.resolve(null),
    wantsTomorrow
      ? withTimeout(getFixtures({ date: tomorrowIso }), 11000, {
          source: 'espn',
          updatedAt: new Date().toISOString(),
          data: [],
        })
      : Promise.resolve(null),
    wantsUpcoming
      ? withTimeout(getUpcomingFixtures(), 11000, {
          source: 'espn',
          updatedAt: new Date().toISOString(),
          data: [],
        })
      : Promise.resolve(null),
    !detectedTeamId && !detectedLeagueId && entityPhrase.length >= 2
      ? withTimeout(searchFootball(entityPhrase), 3500, {
          source: 'espn',
          updatedAt: new Date().toISOString(),
          data: { teams: [], leagues: [], matches: [] },
        })
      : Promise.resolve(null),
  ]);

  const combinedMatches: Match[] = [];
  const seenMatchIds = new Set<number>();
  const pushMatches = (arr: Match[] | undefined) => {
    if (!arr) return;
    for (const m of arr) {
      if (!seenMatchIds.has(m.id)) {
        seenMatchIds.add(m.id);
        combinedMatches.push(m);
      }
    }
  };
  if (wantsYesterday && yesterdayEnvelope) {
    pushMatches(yesterdayEnvelope.data);
  }
  if (wantsTomorrow && tomorrowEnvelope) {
    pushMatches(tomorrowEnvelope.data);
  }
  pushMatches(todayEnvelope.data);
  pushMatches(upcomingEnvelope?.data);
  pushMatches(searchRes?.data?.matches);

  const liveMatches = todayEnvelope.data.filter((m) =>
    ['LIVE', '1H', 'HT', '2H', 'ET', 'P'].includes(m.statusShort),
  );

  const matchedTeamsMap = new Map<number, TeamSummary>();
  const matchedLeaguesMap = new Map<number, League>();
  for (const t of searchRes?.data?.teams ?? []) matchedTeamsMap.set(t.id, t);
  for (const l of searchRes?.data?.leagues ?? []) matchedLeaguesMap.set(l.id, l);

  // If individual tokens match additional teams/leagues when full phrase was too specific
  if (
    !detectedTeamId &&
    !detectedLeagueId &&
    tokens.length > 1 &&
    matchedTeamsMap.size === 0 &&
    matchedLeaguesMap.size === 0
  ) {
    const tokenSearches = await Promise.all(
      tokens
        .filter((t) => t.length >= 3)
        .slice(0, 2)
        .map((tok) => withTimeout(searchFootball(tok), 2500, null)),
    );
    for (const sr of tokenSearches) {
      if (!sr) continue;
      for (const t of sr.data.teams) matchedTeamsMap.set(t.id, t);
      for (const l of sr.data.leagues) matchedLeaguesMap.set(l.id, l);
      pushMatches(sr.data.matches);
    }
  }

  let matchedMatches = combinedMatches.filter((m) => {
    if (tokens.length === 0) return false;
    const hay = normalizeText(
      `${m.homeTeam.name} ${m.awayTeam.name} ${m.leagueName} ${m.leagueCountry} ${m.venue}`,
    );
    return tokens.some((tok) => tok.length >= 3 && hay.includes(tok));
  });

  if (wantsLive) {
    matchedMatches = liveMatches.length > 0 ? liveMatches : todayEnvelope.data;
  } else if (wantsYesterday && yesterdayEnvelope && matchedMatches.length === 0) {
    const finished = yesterdayEnvelope.data.filter(
      (m) => m.homeScore !== null && m.awayScore !== null,
    );
    matchedMatches = finished.length > 0 ? finished : yesterdayEnvelope.data;
  } else if (wantsTomorrow && tomorrowEnvelope && matchedMatches.length === 0) {
    matchedMatches = tomorrowEnvelope.data;
  } else if (matchedMatches.length === 0 && /\b(hoy|partidos|resultados|horarios)\b/.test(norm)) {
    matchedMatches = todayEnvelope.data;
  }

  const matchedTeams = Array.from(matchedTeamsMap.values());
  const matchedLeagues = Array.from(matchedLeaguesMap.values());

  // Parallel fetch of players (with verified photos), world scorers/assists, standings, and countries
  const primaryTeamId = detectedTeamId ?? matchedTeams[0]?.id;
  const primaryLeagueId = detectedLeagueId ?? matchedLeagues[0]?.id;

  const shouldQueryPlayers =
    wantsPlayers || Boolean(primaryTeamId) || (entityPhrase.length >= 3 && !wantsScorers && !wantsAssists && !wantsStandings);
  const shouldQueryStats = wantsScorers || wantsAssists || wantsStats || (shouldQueryPlayers && !primaryTeamId);
  const shouldQueryStandings = wantsStandings || Boolean(detectedLeagueId);

  const [teamSquadRes, playersDirRes, worldStatsRes, leagueDetailRes, countriesRes] =
    await Promise.all([
      shouldQueryPlayers && primaryTeamId
        ? withTimeout(getTeamSquad(primaryTeamId), 10500, null)
        : Promise.resolve(null),
      shouldQueryPlayers && !primaryTeamId
        ? withTimeout(
            getPlayersDirectory({
              leagueId: primaryLeagueId ?? 'all',
              search: entityPhrase.length >= 2 ? entityPhrase : undefined,
            }),
            10500,
            null,
          )
        : Promise.resolve(null),
      shouldQueryStats
        ? withTimeout(
            getWorldFootballStats({
              leagueId: primaryLeagueId ?? 'all',
              search:
                !wantsScorers && !wantsAssists && !primaryTeamId && entityPhrase.length >= 3
                  ? entityPhrase
                  : undefined,
            }),
            14000,
            null,
          )
        : Promise.resolve(null),
      shouldQueryStandings
        ? withTimeout(getLeagueDetail(primaryLeagueId ?? 140), 10500, null)
        : Promise.resolve(null),
      wantsCountries
        ? withTimeout(getWorldCountries(), 3500, null)
        : Promise.resolve(null),
    ]);

  const needsGlobalFallback =
    (wantsScorers || wantsAssists || wantsStats) &&
    (!worldStatsRes ||
      ((worldStatsRes.data?.topScorers?.length ?? 0) === 0 &&
        (worldStatsRes.data?.topAssists?.length ?? 0) === 0));
  const globalStatsRes = needsGlobalFallback
    ? await withTimeout(getGlobalStats(), 8500, null)
    : null;

  if (teamSquadRes?.data?.team && !matchedTeamsMap.has(teamSquadRes.data.team.id)) {
    matchedTeamsMap.set(teamSquadRes.data.team.id, teamSquadRes.data.team);
  }
  if (detectedTeamId && teamSquadRes?.data?.team && !wantsLive) {
    const teamNorm = normalizeText(teamSquadRes.data.team.name);
    matchedMatches = combinedMatches.filter((m) => {
      const home = normalizeText(m.homeTeam.name);
      const away = normalizeText(m.awayTeam.name);
      return home.includes(teamNorm) || away.includes(teamNorm);
    });
  }

  // Build matchedPlayers (never invented, real API photos preserved)
  const playerMap = new Map<string, WorldPlayerItem>();
  for (const p of teamSquadRes?.data?.players ?? []) {
    const key = `${p.playerId || normalizeText(p.name)}:${p.teamId}`;
    if (!playerMap.has(key)) playerMap.set(key, p);
  }
  for (const p of playersDirRes?.data?.players ?? []) {
    const key = `${p.playerId || normalizeText(p.name)}:${p.teamId}`;
    if (!playerMap.has(key)) playerMap.set(key, p);
  }

  // Filter players by entity tokens if user named a specific player, or prioritize those with photos when showing a club squad
  let matchedPlayers = Array.from(playerMap.values());
  if (tokens.length > 0 && matchedPlayers.length > 0) {
    const tokenMatched = matchedPlayers.filter((p) => {
      const hay = normalizeText(
        `${p.name} ${p.teamName} ${p.nationality ?? ''} ${p.country} ${p.position}`,
      );
      return tokens.some((tok) => tok.length >= 3 && hay.includes(tok));
    });
    if (tokenMatched.length > 0) {
      matchedPlayers = tokenMatched;
    }
  }
  if (primaryTeamId && matchedPlayers.length > 8) {
    matchedPlayers.sort((a, b) => {
      const ap = a.photo ? 1 : 0;
      const bp = b.photo ? 1 : 0;
      if (ap !== bp) return bp - ap;
      return (b.appearances ?? 0) - (a.appearances ?? 0);
    });
  }

  // Merge worldStats hits if player search didn't find them in flagship directory
  if (matchedPlayers.length === 0 && worldStatsRes?.data) {
    const pool = [
      ...(worldStatsRes.data.topScorers ?? []),
      ...(worldStatsRes.data.topAssists ?? []),
      ...(worldStatsRes.data.cardsLeaderboard ?? []),
    ];
    for (const e of pool) {
      const hay = normalizeText(`${e.name} ${e.teamName} ${e.nationality ?? ''} ${e.country}`);
      if (tokens.length === 0 || tokens.some((tok) => tok.length >= 3 && hay.includes(tok))) {
        const key = `${e.playerId ?? normalizeText(e.name)}:${e.teamId}`;
        if (!playerMap.has(key)) {
          playerMap.set(key, {
            id: e.id,
            playerId: e.playerId ?? 0,
            name: e.name,
            photo: e.photo,
            jerseyNumber: null,
            position: e.position ?? 'Jugador',
            positionGroup: 'Delanteros',
            age: null,
            birthDate: null,
            nationality: e.nationality,
            flagUrl: null,
            height: null,
            weight: null,
            teamId: e.teamId,
            teamName: e.teamName,
            teamShortCode: e.teamShortCode,
            teamLogo: e.teamLogo,
            leagueId: e.leagueId,
            leagueName: e.leagueName,
            leagueLogo: e.leagueLogo,
            country: e.country,
            season: e.season,
            seasonLabel: `${e.season}/${String((e.season + 1) % 100).padStart(2, '0')}`,
            appearances: e.appearances,
            minutes: e.minutes,
            goals: e.goals,
            assists: e.assists,
            yellowCards: e.yellowCards,
            redCards: e.redCards,
          });
        }
      }
    }
    matchedPlayers = Array.from(playerMap.values());
  }

  // Build topScorers & topAssists (preferring rich worldStatsRes with photos, falling back to globalStatsRes)
  let topScorers: WorldStatPlayerEntry[] = [];
  let topAssists: WorldStatPlayerEntry[] = [];

  if (wantsScorers || wantsStats) {
    const wsScorers = worldStatsRes?.data?.topScorers ?? [];
    if (wsScorers.length > 0) {
      topScorers = wsScorers.slice(0, 8);
    } else if (globalStatsRes?.data?.topScorers) {
      topScorers = globalStatsRes.data.topScorers.slice(0, 8).map((s) => ({
        id: s.id,
        name: s.name,
        photo: null,
        nationality: null,
        position: null,
        teamId: s.teamId,
        teamName: s.teamName,
        teamShortCode: s.teamName.slice(0, 3).toUpperCase(),
        teamLogo: s.teamLogo ?? null,
        leagueId: s.leagueId,
        leagueName: s.leagueName,
        leagueLogo: null,
        country: '',
        season: new Date().getFullYear(),
        appearances: s.appearances,
        minutes: null,
        rating: null,
        goals: s.goals,
        penalties: null,
        shotsOnTarget: null,
        assists: s.assists,
        keyPasses: null,
        yellowCards: s.yellowCards,
        yellowRedCards: null,
        redCards: s.redCards,
        foulsCommitted: null,
        foulsDrawn: null,
        suspensions: null,
        disciplinePoints: null,
        sanctionStatus: null,
      }));
    }
  }

  if (wantsAssists || wantsStats) {
    const wsAssists = worldStatsRes?.data?.topAssists ?? [];
    if (wsAssists.length > 0) {
      topAssists = wsAssists.slice(0, 8);
    } else if (globalStatsRes?.data?.topAssists) {
      topAssists = globalStatsRes.data.topAssists.slice(0, 8).map((a) => ({
        id: a.id,
        name: a.name,
        photo: null,
        nationality: null,
        position: null,
        teamId: a.teamId,
        teamName: a.teamName,
        teamShortCode: a.teamName.slice(0, 3).toUpperCase(),
        teamLogo: a.teamLogo ?? null,
        leagueId: a.leagueId,
        leagueName: a.leagueName,
        leagueLogo: null,
        country: '',
        season: new Date().getFullYear(),
        appearances: a.appearances,
        minutes: null,
        rating: null,
        goals: a.goals,
        penalties: null,
        shotsOnTarget: null,
        assists: a.assists,
        keyPasses: null,
        yellowCards: a.yellowCards,
        yellowRedCards: null,
        redCards: a.redCards,
        foulsCommitted: null,
        foulsDrawn: null,
        suspensions: null,
        disciplinePoints: null,
        sanctionStatus: null,
      }));
    }
  }

  const standings: StandingRow[] =
    wantsStandings && leagueDetailRes?.data?.standings ? leagueDetailRes.data.standings.slice(0, 10) : [];
  const standingsLeague: League | null =
    wantsStandings && leagueDetailRes?.data?.league ? leagueDetailRes.data.league : null;

  // Match country national teams if user queried countries
  if (wantsCountries && countriesRes?.data) {
    for (const c of countriesRes.data) {
      const hay = normalizeText(`${c.name} ${c.englishName} ${c.continent} ${c.domesticLeagueName ?? ''}`);
      if (tokens.some((tok) => tok.length >= 3 && hay.includes(tok))) {
        if (!matchedTeamsMap.has(c.id)) {
          matchedTeamsMap.set(c.id, {
            id: c.id,
            name: c.name,
            shortCode: c.shortCode,
            country: c.name,
            logo: c.logo,
            primaryColor: c.primaryColor,
            secondaryColor: '#05080f',
            venue: '',
            city: '',
            coach: '',
            founded: 1900,
            leagueId: c.domesticLeagueId ?? 1,
            leagueName: c.domesticLeagueName ?? 'Selección Nacional',
          });
        }
      }
    }
  }

  const finalMatchedLeagues = Array.from(matchedLeaguesMap.values()).slice(0, 6);
  const finalMatchedTeams = Array.from(matchedTeamsMap.values()).slice(0, 6);
  const finalMatchedPlayers = matchedPlayers.slice(0, 8);
  const finalMatchedMatches = matchedMatches.slice(0, 8);

  const sourceLabel =
    todayEnvelope.source === 'api-football'
      ? 'API-FOOTBALL en tiempo real'
      : todayEnvelope.source === 'espn'
        ? 'ESPN Soccer API en tiempo real'
        : 'Base deportiva HYMKOORA';

  const apiKey = (process.env.GEMINI_API_KEY ?? '').trim();
  const geminiConfigured = Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');

  let reply = '';
  let aiMode: 'gemini' | 'football-api' = 'football-api';
  let aiNotice: string | undefined;

  if (geminiConfigured) {
    try {
      const matchLines = finalMatchedMatches.map((m) => {
        const score = m.homeScore !== null && m.awayScore !== null ? `${m.homeScore}-${m.awayScore}` : 'vs';
        const min = m.elapsed ? `${m.elapsed}'` : `${m.date} ${m.kickoffTime} (España)`;
        return `- [${m.leagueName}] ${m.homeTeam.name} ${score} ${m.awayTeam.name} | Estado: ${m.statusLabel} | ${min}`;
      });
      const playerLines = finalMatchedPlayers.map(
        (p) =>
          `- Jugador: ${p.name} | Equipo: ${p.teamName} | Posición: ${p.position} | Nacionalidad: ${p.nationality ?? 'N/D'} | PJ: ${p.appearances ?? 'N/D'} | Goles: ${p.goals ?? 'N/D'} | Asistencias: ${p.assists ?? 'N/D'} | Foto disponible: ${p.photo ? 'Sí' : 'No'}`,
      );
      const scorerLines = topScorers.map(
        (s) => `- Goleador: ${s.name} (${s.teamName}, ${s.leagueName}): ${s.goals ?? 0} goles, ${s.appearances ?? 0} PJ`,
      );
      const assistLines = topAssists.map(
        (a) => `- Asistente: ${a.name} (${a.teamName}, ${a.leagueName}): ${a.assists ?? 0} asistencias, ${a.appearances ?? 0} PJ`,
      );
      const standingLines = standings.map(
        (r) => `- ${r.rank}. ${r.teamName}: ${r.points} pts (${r.played} PJ, ${r.win}G ${r.draw}E ${r.loss}P, DG ${r.goalDiff})`,
      );
      const teamLines = finalMatchedTeams.map(
        (t) => `- Equipo: ${t.name} (${t.country} · ${t.leagueName})`,
      );

      const contextBlock = [
        `Fuente deportiva: ${sourceLabel}`,
        `Partidos hoy: ${todayEnvelope.data.length} | En directo ahora: ${liveMatches.length}`,
        matchLines.length ? `Partidos relevantes (horario de España):\n${matchLines.join('\n')}` : '',
        playerLines.length ? `Jugadores encontrados:\n${playerLines.join('\n')}` : '',
        scorerLines.length ? `Máximos goleadores:\n${scorerLines.join('\n')}` : '',
        assistLines.length ? `Máximos asistentes:\n${assistLines.join('\n')}` : '',
        standingLines.length && standingsLeague
          ? `Clasificación de ${standingsLeague.name}:\n${standingLines.join('\n')}`
          : '',
        teamLines.length ? `Equipos encontrados:\n${teamLines.join('\n')}` : '',
        matchedRoutes.length
          ? `Secciones recomendadas de HYMKOORA:\n${matchedRoutes.map((r) => `- ${r.label} (${r.path}): ${r.description}`).join('\n')}`
          : '',
      ]
        .filter(Boolean)
        .join('\n\n');

      const conversationText = history
        .slice(-8)
        .filter(
          (h) => (h.role === 'user' || h.role === 'assistant') && typeof h.content === 'string',
        )
        .map((h) => `${h.role === 'user' ? 'Usuario' : 'HYMKOORA ROBOT'}: ${h.content}`)
        .join('\n');

      const fullPrompt = `${contextBlock}\n\n${conversationText ? `Historial reciente:\n${conversationText}\n\n` : ''}Usuario: ${prompt}`;

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const response = await withTimeout(
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: fullPrompt,
          config: {
            systemInstruction:
              'Eres HYMKOORA ROBOT ("TU ASISTENTE DEL FÚTBOL MUNDIAL"), el asistente inteligente oficial de HYMKOORA. Respondes siempre en español claro, directo y deportivo. Ayudas a consultar partidos en directo, resultados, horarios oficiales, jugadores y sus estadísticas, máximos goleadores, máximos asistentes, clasificaciones, equipos, países y a navegar por las secciones de la web HYMKOORA. NUNCA inventes resultados, jugadores, dorsales ni estadísticas que no figuren en el contexto proporcionado; si un dato concreto no aparece en el contexto, dilo con transparencia.',
          },
        }),
        12000,
        null,
      );

      const text = response?.text?.trim();
      if (text) {
        reply = text;
        aiMode = 'gemini';
      } else {
        aiNotice =
          'Mostrando datos verificados directamente desde la API deportiva de HYMKOORA.';
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al consultar Gemini';
      aiNotice = `Respuesta generada directamente desde la API deportiva (${msg}).`;
    }
  }

  if (!reply) {
    reply = buildFallbackReply({
      prompt,
      sourceLabel,
      wantsLive,
      wantsYesterday,
      wantsTomorrow,
      wantsScorers,
      wantsAssists,
      wantsPlayers,
      wantsStandings,
      liveMatches,
      todayMatches: todayEnvelope.data,
      matchedMatches: finalMatchedMatches,
      matchedPlayers: finalMatchedPlayers,
      matchedTeams: finalMatchedTeams,
      matchedLeagues: finalMatchedLeagues,
      topScorers,
      topAssists,
      standings,
      standingsLeague,
      matchedRoutes,
      geminiConfigured,
    });
  }

  return {
    reply,
    source: todayEnvelope.source,
    aiMode,
    aiNotice,
    timestamp: new Date().toISOString(),
    matchedMatches: finalMatchedMatches,
    matchedPlayers: finalMatchedPlayers,
    matchedTeams: finalMatchedTeams,
    matchedLeagues: finalMatchedLeagues,
    matchedRoutes,
    topScorers,
    topAssists,
    standings,
    standingsLeague,
  };
}
