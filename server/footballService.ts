import type {
  ApiEnvelope,
  CoachSearchItem,
  GlobalStatsPayload,
  League,
  LeagueDetailPayload,
  Match,
  MatchEvent,
  MatchStatItem,
  MatchStatusShort,
  NewsArticleItem,
  SearchResultsPayload,
  StadiumItem,
  StandingRow,
  TeamDetailPayload,
  TeamLineup,
  TeamSummary,
  TransferItem,
  TransfersPayload,
  UnavailablePlayer,
  WorldCountry,
  WorldFootballStatsPayload,
  WorldStatPlayerEntry,
  WorldStatsLeagueOption,
} from '../src/types/football.ts';
import {
  getDbLeagueDetailSnapshot,
  getDbLiveMatches,
  getDbMatchById,
  getDbMatchesByDate,
  getDbMatchesForTeam,
  getDbUpcomingMatches,
  reconcileAndPersistLeagueStandings,
  upsertMatches,
} from './db.ts';
import {
  ESPN_LEAGUES,
  getEspnAllTeams,
  getEspnFixtures,
  getEspnGlobalStatsAndPlayers,
  getEspnLeagueDetail,
  getEspnLeaguesList,
  getEspnMatchDetail,
  getEspnNews,
  getEspnStadiums,
  getEspnTeamDetail,
  getEspnTransfersNews,
  getEspnUpcomingFixtures,
  getEspnWorldCountries,
  getEspnWorldFootballStats,
  MOROCCO_EXTRA_LEAGUES,
  searchEspn,
} from './espnService.ts';
import {
  getAllFlashscoreMoroccoMatches,
  getFlashscoreMoroccoMatchDetail,
  getFlashscoreMoroccoTeamDetail,
  getFlashscoreMoroccoTeams,
  isFlashscoreMatchId,
  isFlashscoreTeamId,
} from './flashscoreMoroccoService.ts';
import {
  recordDedupeHit,
  recordProviderError,
  recordProviderRetry,
  recordProviderSuccess,
} from './diagnostics.ts';

const DEFAULT_BASE_URL = 'https://v3.football.api-sports.io';

interface CacheEntry<T> {
  expiresAt: number;
  value: ApiEnvelope<T>;
}

const cache = new Map<string, CacheEntry<unknown>>();
const inFlightRequests = new Map<string, Promise<unknown>>();

function withInFlight<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const existing = inFlightRequests.get(key) as Promise<T> | undefined;
  if (existing) {
    recordDedupeHit();
    return existing;
  }
  const promise = fn().finally(() => {
    inFlightRequests.delete(key);
  });
  inFlightRequests.set(key, promise);
  return promise;
}

export function clearFootballCaches(): number {
  const cleared = cache.size;
  cache.clear();
  return cleared;
}

export function getFootballCacheStats(): {
  totalEntries: number;
  inFlightRequests: number;
  byPrefix: Record<string, number>;
} {
  const now = Date.now();
  const byPrefix: Record<string, number> = {};
  for (const [key, entry] of cache.entries()) {
    if (now > entry.expiresAt) {
      cache.delete(key);
      continue;
    }
    const prefix = key.split(':')[0] || 'other';
    byPrefix[prefix] = (byPrefix[prefix] ?? 0) + 1;
  }
  return {
    totalEntries: cache.size,
    inFlightRequests: inFlightRequests.size,
    byPrefix,
  };
}

function getMadridTodayIso(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Madrid' });
}

export function getApiConfig() {
  const rawKey = (process.env.API_FOOTBALL_KEY ?? '').trim();
  const apiKey = rawKey === 'MY_API_FOOTBALL_KEY' ? '' : rawKey;
  const rawBaseUrl = (process.env.API_FOOTBALL_BASE_URL ?? '').trim().replace(/\/+$/, '');
  const baseUrl = /^https?:\/\/.+/i.test(rawBaseUrl) ? rawBaseUrl : DEFAULT_BASE_URL;
  const rapidApiHost = (process.env.API_FOOTBALL_RAPIDAPI_HOST ?? '').trim();
  return { apiKey, baseUrl, rapidApiHost, isConfigured: apiKey.length > 0 };
}

function getUnavailableNotice(reason?: string): string {
  if (reason) {
    return `Datos no disponibles en este momento (${reason}).`;
  }
  return 'Datos no disponibles en la API en este momento.';
}

export function invalidateLeagueCache(leagueId?: number): void {
  for (const key of cache.keys()) {
    if (leagueId ? key.startsWith(`league:${leagueId}:`) : key.startsWith('league:')) {
      cache.delete(key);
    }
  }
}

export async function fetchApiFootball<T>(endpoint: string): Promise<T> {
  const { apiKey, baseUrl, rapidApiHost } = getApiConfig();
  if (!apiKey) {
    throw new Error('API_FOOTBALL_KEY no configurada');
  }

  const headers: Record<string, string> = rapidApiHost
    ? {
        'x-rapidapi-key': apiKey,
        'x-rapidapi-host': rapidApiHost,
      }
    : {
        'x-apisports-key': apiKey,
      };

  const retryableStatuses = new Set([429, 502, 503, 504]);
  const maxAttempts = 2;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const startedAt = Date.now();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7500);

    try {
      const res = await fetch(`${baseUrl}${endpoint}`, {
        headers,
        signal: controller.signal,
      });

      if (!res.ok) {
        if (attempt < maxAttempts && retryableStatuses.has(res.status)) {
          recordProviderRetry('api-football');
          await new Promise((r) => setTimeout(r, 220 + Math.floor(Math.random() * 140)));
          continue;
        }
        const err = new Error(`HTTP ${res.status}`);
        recordProviderError('api-football', {
          endpoint,
          statusCode: res.status,
          message: err.message,
          latencyMs: Date.now() - startedAt,
        });
        throw err;
      }

      const json = (await res.json()) as { errors?: Record<string, string> | string[]; response?: T };
      if (json.errors && !Array.isArray(json.errors) && Object.keys(json.errors).length > 0) {
        const firstErr = Object.values(json.errors)[0];
        throw new Error(firstErr || 'Error de API-FOOTBALL');
      }
      if (Array.isArray(json.errors) && json.errors.length > 0) {
        throw new Error(json.errors[0]);
      }
      if (json.response === undefined) {
        throw new Error('Respuesta vacía de API-FOOTBALL');
      }
      recordProviderSuccess('api-football', Date.now() - startedAt);
      return json.response;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error de red';
      const isHttpNonRetry = /^HTTP (400|401|403|404)$/.test(msg);
      if (attempt < maxAttempts && !isHttpNonRetry) {
        recordProviderRetry('api-football');
        await new Promise((r) => setTimeout(r, 220 + Math.floor(Math.random() * 140)));
        continue;
      }
      if (!/^HTTP \d+$/.test(msg)) {
        recordProviderError('api-football', {
          endpoint,
          message: msg,
          latencyMs: Date.now() - startedAt,
        });
      }
      throw err;
    } finally {
      clearTimeout(timeout);
    }
  }

  throw new Error('Error consultando API-FOOTBALL');
}

function getCached<T>(key: string): ApiEnvelope<T> | null {
  const entry = cache.get(key) as CacheEntry<T> | undefined;
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }
  return entry.value;
}

function setCached<T>(key: string, value: ApiEnvelope<T>, ttlMs: number): void {
  cache.set(key, { value, expiresAt: Date.now() + ttlMs });
}

function mapStatusLabel(short: string): { statusShort: MatchStatusShort; statusLabel: string } {
  const normalized = short.toUpperCase();
  const map: Record<string, { statusShort: MatchStatusShort; statusLabel: string }> = {
    LIVE: { statusShort: 'LIVE', statusLabel: 'En directo' },
    '1H': { statusShort: '1H', statusLabel: '1.ª Parte' },
    HT: { statusShort: 'HT', statusLabel: 'Descanso' },
    '2H': { statusShort: '2H', statusLabel: '2.ª Parte' },
    ET: { statusShort: 'ET', statusLabel: 'Prórroga' },
    P: { statusShort: 'P', statusLabel: 'Penaltis' },
    FT: { statusShort: 'FT', statusLabel: 'Finalizado' },
    AET: { statusShort: 'AET', statusLabel: 'Fin Prórroga' },
    PEN: { statusShort: 'PEN', statusLabel: 'Fin Penaltis' },
    NS: { statusShort: 'NS', statusLabel: 'Por jugar' },
    TBD: { statusShort: 'NS', statusLabel: 'Por confirmar' },
    PST: { statusShort: 'PST', statusLabel: 'Aplazado' },
    CANC: { statusShort: 'CANC', statusLabel: 'Cancelado' },
  };
  return map[normalized] ?? { statusShort: 'NS', statusLabel: short };
}

function makeShortCode(name: string): string {
  const cleaned = name.replace(/[^a-zA-ZÀ-ÿ\s]/g, '').trim();
  const parts = cleaned.split(/\s+/);
  if (parts.length >= 2 && parts[0].length <= 3) {
    return (parts[1].slice(0, 3) || parts[0]).toUpperCase();
  }
  return cleaned.slice(0, 3).toUpperCase() || 'EQP';
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapApiFixture(raw: any): Match {
  const iso: string = raw.fixture?.date ?? new Date().toISOString();
  const datePart = iso.slice(0, 10);
  const timePart = iso.slice(11, 16) || '00:00';
  const statusInfo = mapStatusLabel(raw.fixture?.status?.short ?? 'NS');

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const events: MatchEvent[] = Array.isArray(raw.events)
    ? (() => {
        const yellowCounts = new Map<string, number>();
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return raw.events.map((ev: any, idx: number): MatchEvent => {
          const evType: MatchEvent['type'] =
            ev.type === 'Goal'
              ? 'Goal'
              : ev.type === 'Card'
                ? 'Card'
                : ev.type === 'subst'
                  ? 'Subst'
                  : 'Var';
          const rawDetail = String(ev.detail ?? ev.type ?? '');
          const comments = String(ev.comments ?? '');
          const combined = `${rawDetail} ${comments}`;
          let goalType: MatchEvent['goalType'] | undefined;
          let cardKind: MatchEvent['cardKind'] | undefined;
          let detail = rawDetail;

          if (evType === 'Goal') {
            if (/own goal|autogol/i.test(combined)) goalType = 'autogol';
            else if (/penalty|penal/i.test(combined)) goalType = 'penalti';
            else if (/header|headed|cabeza/i.test(combined)) goalType = 'cabeza';
            else if (/free kick|falta/i.test(combined)) goalType = 'falta';
            else goalType = 'jugada';
          } else if (evType === 'Card') {
            const pKey = `${ev.team?.id ?? 0}::${String(ev.player?.name ?? '').toLowerCase()}`;
            if (/second yellow|segunda amarilla/i.test(combined)) {
              cardKind = 'second_yellow';
              detail = 'Segunda amarilla (expulsión)';
            } else if (/red|roja/i.test(rawDetail)) {
              cardKind = 'red';
              detail = 'Tarjeta roja';
            } else {
              const count = (yellowCounts.get(pKey) ?? 0) + 1;
              yellowCounts.set(pKey, count);
              if (count >= 2) {
                cardKind = 'second_yellow';
                detail = 'Segunda amarilla (expulsión)';
              } else {
                cardKind = 'yellow';
                detail = 'Tarjeta amarilla';
              }
            }
          } else if (evType === 'Var') {
            if (/disallowed|cancelled|goal/i.test(combined)) {
              detail = 'Gol anulado por el VAR';
            }
          }

          return {
            id: `ev-${raw.fixture?.id}-${idx}`,
            minute: ev.time?.elapsed ?? 0,
            extraMinute: ev.time?.extra ?? undefined,
            type: evType,
            detail,
            teamId: ev.team?.id ?? 0,
            player: ev.player?.name ?? 'Jugador',
            assist: ev.assist?.name ?? undefined,
            goalType,
            cardKind,
            playerPhoto: typeof ev.player?.photo === 'string' ? ev.player.photo : null,
          };
        });
      })()
    : [];

  let stats: MatchStatItem[] = [];
  if (Array.isArray(raw.statistics) && raw.statistics.length === 2) {
    const homeStats = raw.statistics[0]?.statistics ?? [];
    const awayStats = raw.statistics[1]?.statistics ?? [];
    const labelsMap: Record<string, string> = {
      'Ball Possession': 'Posesión de balón',
      'Total Shots': 'Tiros totales',
      'Shots on Goal': 'Tiros a puerta',
      'Corner Kicks': 'Saques de esquina',
      Fouls: 'Faltas cometidas',
      'Yellow Cards': 'Tarjetas amarillas',
      'Red Cards': 'Tarjetas rojas',
      'Total passes': 'Pases totales',
      expected_goals: 'Goles esperados (xG)',
    };
    stats = homeStats
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .filter((s: any) => labelsMap[s.type])
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .map((s: any, i: number) => {
        const awayItem = awayStats.find((a: { type: string }) => a.type === s.type) ?? awayStats[i];
        const hv = s.value ?? 0;
        const av = awayItem?.value ?? 0;
        const hn = parseFloat(String(hv).replace('%', '')) || 0;
        const an = parseFloat(String(av).replace('%', '')) || 0;
        return {
          label: labelsMap[s.type] ?? s.type,
          homeValue: hv,
          awayValue: av,
          homeNumeric: hn,
          awayNumeric: an,
        };
      });
  }

  let lineups: Match['lineups'];
  if (Array.isArray(raw.lineups) && raw.lineups.length === 2) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const mapL = (l: any): TeamLineup => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const startXI = (l.startXI ?? []).map((p: any, idx: number) => ({
        id: p.player?.id ?? idx + 1,
        number: p.player?.number ?? 0,
        name: p.player?.name ?? '',
        shortName: p.player?.name ?? '',
        photo: typeof p.player?.photo === 'string' ? p.player.photo : null,
        pos: (p.player?.pos as 'G' | 'D' | 'M' | 'F') || 'M',
        formationPlace: idx + 1,
      }));
      return {
        teamId: l.team?.id ?? 0,
        formation: l.formation ?? '4-3-3',
        coach: l.coach?.name ?? 'Entrenador',
        confirmed: startXI.length === 11,
        status: startXI.length === 11 ? 'CONFIRMED' : 'PENDING',
        startXI,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        substitutes: (l.substitutes ?? []).map((p: any, idx: number) => ({
          id: p.player?.id ?? 100 + idx,
          number: p.player?.number ?? 0,
          name: p.player?.name ?? '',
          shortName: p.player?.name ?? '',
          photo: typeof p.player?.photo === 'string' ? p.player.photo : null,
          pos: (p.player?.pos as 'G' | 'D' | 'M' | 'F') || 'M',
        })),
      };
    };
    lineups = {
      home: mapL(raw.lineups[0]),
      away: mapL(raw.lineups[1]),
    };
  }

  return {
    id: raw.fixture?.id,
    date: datePart,
    kickoffIso: iso,
    kickoffTime: timePart,
    round: raw.league?.round ?? '',
    venue: raw.fixture?.venue?.name ?? 'Estadio por confirmar',
    city: raw.fixture?.venue?.city ?? '',
    referee: raw.fixture?.referee ?? 'Por designar',
    statusShort: statusInfo.statusShort,
    statusLabel: statusInfo.statusLabel,
    elapsed: raw.fixture?.status?.elapsed ?? null,
    elapsedExtra: raw.fixture?.status?.extra ?? null,
    clockUpdatedAt: new Date().toISOString(),
    leagueId: raw.league?.id,
    leagueName: raw.league?.name ?? 'Competición',
    leagueCountry: raw.league?.country ?? '',
    leagueLogo: raw.league?.logo,
    homeTeam: {
      id: raw.teams?.home?.id,
      name: raw.teams?.home?.name ?? 'Local',
      shortCode: makeShortCode(raw.teams?.home?.name ?? 'LOC'),
      logo: raw.teams?.home?.logo,
      primaryColor: '#10B981',
      secondaryColor: '#0F172A',
      winner: raw.teams?.home?.winner ?? null,
    },
    awayTeam: {
      id: raw.teams?.away?.id,
      name: raw.teams?.away?.name ?? 'Visitante',
      shortCode: makeShortCode(raw.teams?.away?.name ?? 'VIS'),
      logo: raw.teams?.away?.logo,
      primaryColor: '#94A3B8',
      secondaryColor: '#0F172A',
      winner: raw.teams?.away?.winner ?? null,
    },
    homeScore: raw.goals?.home ?? null,
    awayScore: raw.goals?.away ?? null,
    halftimeScore: raw.score?.halftime,
    events,
    stats,
    lineups,
  };
}

export function getIntegrationStatus() {
  const { isConfigured, baseUrl } = getApiConfig();
  return {
    configured: isConfigured,
    provider: isConfigured ? 'API-FOOTBALL v3' : 'ESPN Public Soccer API',
    baseUrl: isConfigured ? baseUrl : 'https://site.api.espn.com/apis/site/v2/sports/soccer',
  };
}

export async function getFixtures(params: {
  date?: string;
  liveOnly?: boolean;
  leagueId?: number;
  bypassCache?: boolean;
}): Promise<ApiEnvelope<Match[]>> {
  const today = getMadridTodayIso();
  const date = params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date) ? params.date : today;
  const cacheKey = `fixtures:${params.liveOnly ? 'live' : date}:${params.leagueId ?? 'all'}`;
  if (!params.bypassCache) {
    const cached = getCached<Match[]>(cacheKey);
    if (cached) return cached;
  }

  return withInFlight(params.bypassCache ? `bypass:${cacheKey}` : cacheKey, async () => {
    const isLiveWindow = Boolean(params.liveOnly) || date === today;
    const { isConfigured } = getApiConfig();
    if (isConfigured) {
      try {
        const query = params.liveOnly
          ? '/fixtures?live=all&timezone=Europe/Madrid'
          : `/fixtures?date=${date}&timezone=Europe/Madrid${params.leagueId ? `&league=${params.leagueId}&season=${new Date().getFullYear()}` : ''}`;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const raw = await fetchApiFootball<any[]>(query);
        let matches = raw.map(mapApiFixture);
        if (params.leagueId && params.liveOnly) {
          matches = matches.filter((m) => m.leagueId === params.leagueId);
        }
        const envelope: ApiEnvelope<Match[]> = {
          source: 'api-football',
          updatedAt: new Date().toISOString(),
          data: matches,
        };
        try {
          upsertMatches(matches, 'api-football');
        } catch {
          // non-fatal DB write error
        }
        setCached(cacheKey, envelope, params.liveOnly ? 10_000 : isLiveWindow ? 15_000 : 120_000);
        return envelope;
      } catch {
        // fall through to ESPN
      }
    }

    // Tier 2: Real public ESPN Soccer API + Flashscore Morocco (Botola Pro / Botola 2)
    const espnStart = Date.now();
    try {
      const [espnMatches, moroccoMatches] = await Promise.all([
        getEspnFixtures({
          date: params.liveOnly ? undefined : date,
          liveOnly: params.liveOnly,
          leagueId: params.leagueId,
        }),
        getAllFlashscoreMoroccoMatches()
          .then((rows) => {
            recordProviderSuccess('flashscore', Date.now() - espnStart);
            return rows;
          })
          .catch((err) => {
            recordProviderError('flashscore', {
              endpoint: 'botola-morocco-fixtures',
              message: err instanceof Error ? err.message : 'Error Flashscore',
            });
            return [] as Match[];
          }),
      ]);
      recordProviderSuccess('espn', Date.now() - espnStart);

      const filteredMorocco = moroccoMatches.filter((m) => {
        if (params.leagueId && m.leagueId !== params.leagueId) return false;
        if (params.liveOnly) {
          return ['LIVE', '1H', 'HT', '2H', 'ET', 'P'].includes(m.statusShort);
        }
        return m.date === date;
      });

      const seenIds = new Set<number>();
      const combined: Match[] = [];
      for (const m of [...filteredMorocco, ...espnMatches]) {
        if (seenIds.has(m.id)) continue;
        seenIds.add(m.id);
        combined.push(m);
      }

      try {
        upsertMatches(combined, 'espn');
      } catch {
        // non-fatal DB write error
      }

      const envelope: ApiEnvelope<Match[]> = {
        source: 'espn',
        updatedAt: new Date().toISOString(),
        notice: 'Datos deportivos reales vía ESPN & Flashscore.es · Horarios adaptados a tu zona horaria.',
        data: combined,
      };
      setCached(cacheKey, envelope, params.liveOnly ? 8_000 : isLiveWindow ? 10_000 : 90_000);
      return envelope;
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'Error de conexión';
      recordProviderError('espn', {
        endpoint: cacheKey,
        message: reason,
        latencyMs: Date.now() - espnStart,
      });
      const dbMatches = params.liveOnly
        ? getDbLiveMatches(params.leagueId)
        : getDbMatchesByDate(date, params.leagueId);
      if (dbMatches.length > 0) {
        return {
          source: 'database',
          updatedAt: new Date().toISOString(),
          notice: `Mostrando últimos partidos guardados en la base de datos (${reason}).`,
          data: dbMatches,
        };
      }
      return {
        source: 'unavailable',
        updatedAt: new Date().toISOString(),
        notice: getUnavailableNotice(reason),
        data: [],
      };
    }
  });
}

export async function getUpcomingFixtures(): Promise<ApiEnvelope<Match[]>> {
  const cacheKey = 'fixtures:upcoming';
  const cached = getCached<Match[]>(cacheKey);
  if (cached) return cached;

  return withInFlight(cacheKey, async () => {
    const { isConfigured } = getApiConfig();
    if (isConfigured) {
      try {
        const today = getMadridTodayIso();
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const raw = await fetchApiFootball<any[]>(`/fixtures?date=${today}&status=NS&timezone=Europe/Madrid`);
        const mapped = raw.slice(0, 60).map(mapApiFixture);
        try {
          upsertMatches(mapped, 'api-football');
        } catch {
          // non-fatal
        }
        const envelope: ApiEnvelope<Match[]> = {
          source: 'api-football',
          updatedAt: new Date().toISOString(),
          data: mapped,
        };
        setCached(cacheKey, envelope, 120_000);
        return envelope;
      } catch {
        // fall through to ESPN
      }
    }

    const espnStart = Date.now();
    try {
      const [upcoming, moroccoMatches] = await Promise.all([
        getEspnUpcomingFixtures(),
        getAllFlashscoreMoroccoMatches().catch(() => []),
      ]);
      recordProviderSuccess('espn', Date.now() - espnStart);
      const moroccoUpcoming = moroccoMatches.filter(
        (m) => m.statusShort === 'NS' || m.statusShort === 'PST',
      );
      const seen = new Set<number>();
      const mergedUpcoming = [...moroccoUpcoming, ...upcoming]
        .filter((m) => {
          if (seen.has(m.id)) return false;
          seen.add(m.id);
          return true;
        })
        .sort((a, b) => new Date(a.kickoffIso).getTime() - new Date(b.kickoffIso).getTime());

      try {
        upsertMatches(mergedUpcoming, 'espn');
      } catch {
        // non-fatal
      }

      const envelope: ApiEnvelope<Match[]> = {
        source: 'espn',
        updatedAt: new Date().toISOString(),
        notice: 'Próximos partidos reales vía ESPN & Flashscore.es · Horarios adaptados a tu zona horaria.',
        data: mergedUpcoming,
      };
      setCached(cacheKey, envelope, 120_000);
      return envelope;
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'Error de conexión';
      recordProviderError('espn', {
        endpoint: cacheKey,
        message: reason,
        latencyMs: Date.now() - espnStart,
      });
      const dbUpcoming = getDbUpcomingMatches(getMadridTodayIso());
      if (dbUpcoming.length > 0) {
        return {
          source: 'database',
          updatedAt: new Date().toISOString(),
          notice: `Mostrando próximos partidos guardados en base de datos (${reason}).`,
          data: dbUpcoming,
        };
      }
      return {
        source: 'unavailable',
        updatedAt: new Date().toISOString(),
        notice: getUnavailableNotice(reason),
        data: [],
      };
    }
  });
}

export async function getLeagues(): Promise<ApiEnvelope<League[]>> {
  const cacheKey = 'leagues:all';
  const cached = getCached<League[]>(cacheKey);
  if (cached) return cached;

  return withInFlight(cacheKey, async () => {
    const { isConfigured } = getApiConfig();
    if (isConfigured) {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const raw = await fetchApiFootball<any[]>('/leagues?current=true');
        const featuredIds = new Set([200, 201, 202, 140, 141, 39, 40, 61, 62, 135, 136, 78, 2, 3, 848, 1, 5, 143, 94, 88]);
        const categoryById = (id: number, type: string): League['category'] => {
          if ([200, 140, 39, 78, 135, 61].includes(id)) return 'top-leagues';
          if ([2, 3, 848].includes(id)) return 'european';
          if ([1, 5, 4, 9].includes(id)) return 'national-teams';
          return type === 'Cup' ? 'cups' : 'cups';
        };

        const mapped: League[] = raw
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          .filter((item: any) => featuredIds.has(item.league?.id) || item.league?.type === 'League')
          .sort((a: any, b: any) => (featuredIds.has(a.league?.id) ? 0 : 1) - (featuredIds.has(b.league?.id) ? 0 : 1))
          .slice(0, 80)
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          .map((item: any) => {
            const currentSeason =
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              item.seasons?.find((s: any) => s.current)?.year ?? new Date().getFullYear();
            return {
              id: item.league.id,
              name: item.league.name,
              shortName: item.league.name,
              country: item.country?.name ?? 'Internacional',
              countryCode: item.country?.code ?? 'INT',
              category: categoryById(item.league.id, item.league.type),
              season: currentSeason,
              logo: item.league.logo,
              standingsAvailable: item.league.type === 'League' || [2, 3, 1, 5].includes(item.league.id),
              accentColor: '#10B981',
            };
          });

        if (mapped.length > 0) {
          const envelope: ApiEnvelope<League[]> = {
            source: 'api-football',
            updatedAt: new Date().toISOString(),
            data: mapped,
          };
          setCached(cacheKey, envelope, 600_000);
          return envelope;
        }
      } catch {
        // fall through to ESPN leagues list
      }
    }

    return {
      source: 'espn',
      updatedAt: new Date().toISOString(),
      notice: 'Competiciones conectadas en tiempo real con ESPN Soccer.',
      data: getEspnLeaguesList(),
    };
  });
}

export async function getLeagueDetail(leagueId: number, seasonParam?: number): Promise<ApiEnvelope<LeagueDetailPayload | null>> {
  const season = seasonParam ?? new Date().getFullYear();
  const cacheKey = `league:${leagueId}:${season}`;
  const cached = getCached<LeagueDetailPayload | null>(cacheKey);
  if (cached) return cached;

  return withInFlight(cacheKey, async () => {

  const { isConfigured } = getApiConfig();
  if (isConfigured) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const [standingsRes, fixturesLastRes, fixturesNextRes, scorersRes, assistsRes] = await Promise.all([
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        fetchApiFootball<any[]>(`/standings?league=${leagueId}&season=${season}`).catch(() => []),
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        fetchApiFootball<any[]>(`/fixtures?league=${leagueId}&season=${season}&last=12`).catch(() => []),
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        fetchApiFootball<any[]>(`/fixtures?league=${leagueId}&season=${season}&next=12`).catch(() => []),
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        fetchApiFootball<any[]>(`/players/topscorers?league=${leagueId}&season=${season}`).catch(() => []),
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        fetchApiFootball<any[]>(`/players/topassists?league=${leagueId}&season=${season}`).catch(() => []),
      ]);

      const hasRealData =
        (standingsRes?.length ?? 0) > 0 ||
        fixturesLastRes.length > 0 ||
        fixturesNextRes.length > 0;
      const fallbackMeta =
        MOROCCO_EXTRA_LEAGUES.find((l) => l.id === leagueId) ??
        ESPN_LEAGUES.find((l) => l.id === leagueId);
      const leagueInfo = standingsRes?.[0]?.league ?? fallbackMeta;
      if (hasRealData && leagueInfo) {
        const rawTable = standingsRes?.[0]?.league?.standings?.[0] ?? [];
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const standings: StandingRow[] = rawTable.map((row: any) => {
          const desc: string = row.description ?? '';
          let zone: StandingRow['zone'] = null;
          if (/champions/i.test(desc)) zone = 'champions';
          else if (/europa/i.test(desc)) zone = 'europa';
          else if (/conference/i.test(desc)) zone = 'conference';
          else if (/relegation|descenso/i.test(desc)) zone = 'relegation';

          return {
            rank: row.rank,
            teamId: row.team?.id,
            teamName: row.team?.name,
            teamShortCode: makeShortCode(row.team?.name ?? 'EQP'),
            teamLogo: row.team?.logo,
            primaryColor: '#10B981',
            played: row.all?.played ?? 0,
            win: row.all?.win ?? 0,
            draw: row.all?.draw ?? 0,
            loss: row.all?.lose ?? 0,
            goalsFor: row.all?.goals?.for ?? 0,
            goalsAgainst: row.all?.goals?.against ?? 0,
            goalDiff: row.goalsDiff ?? 0,
            points: row.points ?? 0,
            form: row.form ?? '',
            zone,
            description: desc || undefined,
          };
        });

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const topScorers = (scorersRes ?? []).slice(0, 25).map((item: any, idx: number) => ({
          rank: idx + 1,
          player: item.player?.name ?? 'Jugador',
          teamId: item.statistics?.[0]?.team?.id ?? 0,
          teamName: item.statistics?.[0]?.team?.name ?? '',
          teamLogo: item.statistics?.[0]?.team?.logo,
          goals: item.statistics?.[0]?.goals?.total ?? 0,
          assists: item.statistics?.[0]?.goals?.assists ?? 0,
          appearances: item.statistics?.[0]?.games?.appearences ?? 0,
          penalties: apiNumOrNull(item.statistics?.[0]?.penalty?.scored),
        }));

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const topAssists = (assistsRes ?? []).slice(0, 25).map((item: any, idx: number) => ({
          rank: idx + 1,
          player: item.player?.name ?? 'Jugador',
          teamId: item.statistics?.[0]?.team?.id ?? 0,
          teamName: item.statistics?.[0]?.team?.name ?? '',
          teamLogo: item.statistics?.[0]?.team?.logo,
          assists: item.statistics?.[0]?.goals?.assists ?? 0,
          goals: item.statistics?.[0]?.goals?.total ?? 0,
          appearances: item.statistics?.[0]?.games?.appearences ?? 0,
          keyPasses: apiNumOrNull(item.statistics?.[0]?.passes?.key),
        }));

        const league: League = {
          id: leagueId,
          name: leagueInfo?.name ?? fallbackMeta?.name ?? `Competición #${leagueId}`,
          shortName: fallbackMeta?.shortName ?? leagueInfo?.name ?? `#${leagueId}`,
          country: leagueInfo?.country ?? fallbackMeta?.country ?? 'Europa',
          countryCode: fallbackMeta?.countryCode ?? 'INT',
          category: fallbackMeta?.category ?? 'top-leagues',
          season,
          logo: leagueInfo?.logo,
          standingsAvailable: standings.length > 0,
          accentColor: '#10B981',
        };

        const recentMatches = fixturesLastRes.map(mapApiFixture);
        const upcomingMatches = fixturesNextRes.map(mapApiFixture);

        const payloadData: LeagueDetailPayload = {
          league,
          standings,
          liveMatches: recentMatches.filter((m) => ['LIVE', '1H', 'HT', '2H'].includes(m.statusShort)),
          recentMatches,
          upcomingMatches,
          topScorers,
          topAssists,
        };
        try {
          upsertMatches([...recentMatches, ...upcomingMatches], 'api-football');
          reconcileAndPersistLeagueStandings(leagueId, season, payloadData, 'api-football');
        } catch {
          // non-fatal DB persistence
        }

        const envelope: ApiEnvelope<LeagueDetailPayload> = {
          source: 'api-football',
          updatedAt: new Date().toISOString(),
          data: payloadData,
        };
        setCached(cacheKey, envelope, 300_000);
        return envelope;
      }
    } catch {
      // fall through to ESPN
    }
  }

  try {
    const espnLeague = await getEspnLeagueDetail(leagueId);
    if (espnLeague) {
      const isMoroccoLeague = MOROCCO_EXTRA_LEAGUES.some((l) => l.id === leagueId);
      try {
        upsertMatches(
          [...espnLeague.liveMatches, ...espnLeague.recentMatches, ...espnLeague.upcomingMatches],
          'espn',
        );
        reconcileAndPersistLeagueStandings(leagueId, espnLeague.league.season, espnLeague, 'espn');
      } catch {
        // non-fatal DB persistence
      }
      const isPrimeraFedEmpty =
        leagueId === 435 &&
        espnLeague.standings.length === 0 &&
        espnLeague.liveMatches.length === 0 &&
        espnLeague.recentMatches.length === 0 &&
        espnLeague.upcomingMatches.length === 0;
      const envelope: ApiEnvelope<LeagueDetailPayload> = {
        source: 'espn',
        updatedAt: new Date().toISOString(),
        notice: isMoroccoLeague
          ? 'Marruecos (Botola Pro / Botola 2): partidos, resultados, horarios y escudos oficiales vía Flashscore.es.'
          : isPrimeraFedEmpty
            ? 'Primera Federación requiere API_FOOTBALL_KEY activa para mostrar calendario y clasificación oficiales en directo.'
            : 'Clasificación y partidos reales vía ESPN.',
        data: espnLeague,
      };
      const moroccoTotalMatches =
        espnLeague.liveMatches.length +
        espnLeague.recentMatches.length +
        espnLeague.upcomingMatches.length;
      const emptyUnexpected = isMoroccoLeague
        ? moroccoTotalMatches < 5
        : espnLeague.league.standingsAvailable &&
          espnLeague.standings.length === 0 &&
          (espnLeague.teams?.length ?? 0) === 0;
      const ttl = isMoroccoLeague
        ? emptyUnexpected
          ? 5_000
          : espnLeague.liveMatches.length > 0
            ? 15_000
            : 180_000
        : emptyUnexpected
          ? 20_000
          : 180_000;
      setCached(cacheKey, envelope, ttl);
      return envelope;
    }
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'Error de conexión';
    const dbSnapshot = getDbLeagueDetailSnapshot(leagueId, season);
    if (dbSnapshot) {
      return {
        source: 'database',
        updatedAt: dbSnapshot.updatedAt,
        notice: `Clasificación y partidos recuperados desde la base de datos local (${reason}).`,
        data: dbSnapshot.payload,
      };
    }
    return {
      source: 'unavailable',
      updatedAt: new Date().toISOString(),
      notice: getUnavailableNotice(reason),
      data: null,
    };
  }

  const dbSnapshot = getDbLeagueDetailSnapshot(leagueId, season);
  if (dbSnapshot) {
    return {
      source: 'database',
      updatedAt: dbSnapshot.updatedAt,
      notice: 'Clasificación y partidos recuperados desde la base de datos local.',
      data: dbSnapshot.payload,
    };
  }
    return {
      source: 'unavailable',
      updatedAt: new Date().toISOString(),
      notice: getUnavailableNotice(),
      data: null,
    };
  });
}

export async function getMatchDetail(matchId: number): Promise<ApiEnvelope<Match | null>> {
  const cacheKey = `match:${matchId}`;
  const cached = getCached<Match | null>(cacheKey);
  if (cached) return cached;

  return withInFlight(cacheKey, async () => {

  const { isConfigured } = getApiConfig();
  if (isConfigured) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const raw = await fetchApiFootball<any[]>(`/fixtures?id=${matchId}`);
      if (raw && raw[0]) {
        const match = mapApiFixture(raw[0]);
        if (match.homeTeam.id && match.awayTeam.id) {
          const [h2hRaw, injuriesRaw] = await Promise.all([
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            fetchApiFootball<any[]>(
              `/fixtures/headtohead?h2h=${match.homeTeam.id}-${match.awayTeam.id}&last=5`,
            ).catch(() => []),
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            fetchApiFootball<any[]>(`/injuries?fixture=${matchId}`).catch(() => []),
          ]);
          match.h2hMatches = h2hRaw.map(mapApiFixture);

          if (match.lineups && Array.isArray(injuriesRaw) && injuriesRaw.length > 0) {
            const byTeam = new Map<number, UnavailablePlayer[]>();
            for (const inj of injuriesRaw) {
              const tid = Number(inj?.team?.id);
              const name = String(inj?.player?.name ?? '').trim();
              if (!tid || !name) continue;
              const list = byTeam.get(tid) ?? [];
              list.push({
                id: typeof inj?.player?.id === 'number' ? inj.player.id : undefined,
                name,
                photo: typeof inj?.player?.photo === 'string' ? inj.player.photo : null,
                reason: typeof inj?.player?.reason === 'string' ? inj.player.reason : null,
                status: typeof inj?.player?.type === 'string' ? inj.player.type : null,
              });
              byTeam.set(tid, list);
            }
            if (byTeam.has(match.homeTeam.id)) {
              match.lineups.home.unavailablePlayers = byTeam.get(match.homeTeam.id);
            }
            if (byTeam.has(match.awayTeam.id)) {
              match.lineups.away.unavailablePlayers = byTeam.get(match.awayTeam.id);
            }
          }
        }
        try {
          upsertMatches([match], 'api-football');
        } catch {
          // non-fatal
        }
        const envelope: ApiEnvelope<Match> = {
          source: 'api-football',
          updatedAt: new Date().toISOString(),
          data: match,
        };
        setCached(cacheKey, envelope, 10_000);
        return envelope;
      }
    } catch {
      // fall through to ESPN
    }
  }

  if (isFlashscoreMatchId(matchId)) {
    try {
      const fsMatch = await getFlashscoreMoroccoMatchDetail(matchId);
      if (fsMatch) {
        try {
          upsertMatches([fsMatch], 'espn');
        } catch {
          // non-fatal
        }
        const envelope: ApiEnvelope<Match> = {
          source: 'espn',
          updatedAt: new Date().toISOString(),
          notice: 'Ficha oficial Botola Marruecos (goles, tarjetas, cambios y estadísticas) vía Flashscore.es.',
          data: fsMatch,
        };
        setCached(cacheKey, envelope, 15_000);
        return envelope;
      }
    } catch {
      // fall through
    }
  }

  try {
    const espnMatch = await getEspnMatchDetail(matchId);
    if (espnMatch) {
      try {
        upsertMatches([espnMatch], 'espn');
      } catch {
        // non-fatal
      }
      const envelope: ApiEnvelope<Match> = {
        source: 'espn',
        updatedAt: new Date().toISOString(),
        notice: 'Ficha de partido en tiempo real vía ESPN · Horarios adaptados a tu zona horaria.',
        data: espnMatch,
      };
      setCached(cacheKey, envelope, 8_000);
      return envelope;
    }
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'Error de conexión';
    const dbMatch = getDbMatchById(matchId);
    if (dbMatch) {
      return {
        source: 'database',
        updatedAt: dbMatch.clockUpdatedAt ?? new Date().toISOString(),
        notice: `Ficha recuperada desde la base de datos local (${reason}).`,
        data: dbMatch,
      };
    }
    return {
      source: 'unavailable',
      updatedAt: new Date().toISOString(),
      notice: getUnavailableNotice(reason),
      data: null,
    };
  }

  const dbMatch = getDbMatchById(matchId);
  if (dbMatch) {
    return {
      source: 'database',
      updatedAt: dbMatch.clockUpdatedAt ?? new Date().toISOString(),
      notice: 'Ficha recuperada desde la base de datos local.',
      data: dbMatch,
    };
  }
    return {
      source: 'unavailable',
      updatedAt: new Date().toISOString(),
      notice: getUnavailableNotice(),
      data: null,
    };
  });
}

export async function getTeamDetail(teamId: number): Promise<ApiEnvelope<TeamDetailPayload | null>> {
  const cacheKey = `team:${teamId}`;
  const cached = getCached<TeamDetailPayload | null>(cacheKey);
  if (cached) return cached;

  return withInFlight(cacheKey, async () => {

  const { isConfigured } = getApiConfig();
  if (isConfigured) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const [teamRes, lastRes, nextRes] = await Promise.all([
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        fetchApiFootball<any[]>(`/teams?id=${teamId}`),
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        fetchApiFootball<any[]>(`/fixtures?team=${teamId}&last=6`).catch(() => []),
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        fetchApiFootball<any[]>(`/fixtures?team=${teamId}&next=6`).catch(() => []),
      ]);

      if (teamRes && teamRes[0]) {
        const info = teamRes[0];
        const recentMatches = lastRes.map(mapApiFixture);
        const upcomingMatches = nextRes.map(mapApiFixture);
        const inferredLeagueId = recentMatches[0]?.leagueId ?? upcomingMatches[0]?.leagueId ?? 140;
        const inferredLeagueName = recentMatches[0]?.leagueName ?? upcomingMatches[0]?.leagueName ?? 'Competición';

        const team: TeamSummary = {
          id: info.team.id,
          name: info.team.name,
          shortCode: info.team.code || makeShortCode(info.team.name),
          country: info.team.country ?? '',
          logo: info.team.logo,
          primaryColor: '#10B981',
          secondaryColor: '#0F172A',
          venue: info.venue?.name ?? 'Estadio principal',
          city: info.venue?.city ?? '',
          coach: 'Cuerpo técnico',
          founded: info.team.founded ?? 1900,
          leagueId: inferredLeagueId,
          leagueName: inferredLeagueName,
        };

        const leagueEnv = await getLeagueDetail(inferredLeagueId);
        const standings = leagueEnv.data?.standings ?? [];
        const row = standings.find((r) => r.teamId === teamId);

        const payload: TeamDetailPayload = {
          team,
          currentRank: row?.rank ?? null,
          points: row?.points ?? null,
          form: row?.form ?? '',
          seasonStats: {
            played: row?.played ?? recentMatches.length,
            wins: row?.win ?? 0,
            draws: row?.draw ?? 0,
            losses: row?.loss ?? 0,
            goalsFor: row?.goalsFor ?? 0,
            goalsAgainst: row?.goalsAgainst ?? 0,
            cleanSheets: null,
            avgPossession: null,
            shotsPerGame: null,
            passAccuracy: null,
          },
          recentMatches,
          upcomingMatches,
          squad: [],
          standingsContext: standings,
        };

        const envelope: ApiEnvelope<TeamDetailPayload> = {
          source: 'api-football',
          updatedAt: new Date().toISOString(),
          data: payload,
        };
        setCached(cacheKey, envelope, 300_000);
        return envelope;
      }
    } catch {
      // fall through to ESPN
    }
  }

  if (isFlashscoreTeamId(teamId)) {
    try {
      const fsTeam = await getFlashscoreMoroccoTeamDetail(teamId);
      if (fsTeam) {
        const envelope: ApiEnvelope<TeamDetailPayload> = {
          source: 'espn',
          updatedAt: new Date().toISOString(),
          notice: 'Ficha oficial del club marroquí (Botola) y calendario vía Flashscore.es.',
          data: fsTeam,
        };
        setCached(cacheKey, envelope, 300_000);
        return envelope;
      }
    } catch {
      // fall through
    }
  }

  try {
    const espnTeam = await getEspnTeamDetail(teamId);
    if (espnTeam) {
      const envelope: ApiEnvelope<TeamDetailPayload> = {
        source: 'espn',
        updatedAt: new Date().toISOString(),
        notice: 'Ficha del equipo y calendario oficial vía ESPN.',
        data: espnTeam,
      };
      setCached(cacheKey, envelope, 300_000);
      return envelope;
    }
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'Error de conexión';
    const dbTeamMatches = getDbMatchesForTeam(teamId);
    if (dbTeamMatches.length > 0) {
      const sample = dbTeamMatches[0];
      const ref = sample.homeTeam.id === teamId ? sample.homeTeam : sample.awayTeam;
      const recentMatches = dbTeamMatches.filter((m) => ['FT', 'AET', 'PEN'].includes(m.statusShort));
      const upcomingMatches = dbTeamMatches.filter((m) => m.statusShort === 'NS' || m.statusShort === 'PST');
      const leagueSnap = getDbLeagueDetailSnapshot(sample.leagueId);
      const row = leagueSnap?.payload.standings.find((r) => r.teamId === teamId);
      return {
        source: 'database',
        updatedAt: new Date().toISOString(),
        notice: `Ficha recuperada desde la base de datos local (${reason}).`,
        data: {
          team: {
            id: ref.id,
            name: ref.name,
            shortCode: ref.shortCode,
            country: sample.leagueCountry,
            logo: ref.logo,
            primaryColor: ref.primaryColor,
            secondaryColor: ref.secondaryColor,
            venue: 'Datos no disponibles',
            city: '',
            coach: 'Datos no disponibles',
            founded: 0,
            leagueId: sample.leagueId,
            leagueName: sample.leagueName,
          },
          currentRank: row?.rank ?? null,
          points: row?.points ?? null,
          form: row?.form ?? '',
          seasonStats: {
            played: row?.played ?? recentMatches.length,
            wins: row?.win ?? 0,
            draws: row?.draw ?? 0,
            losses: row?.loss ?? 0,
            goalsFor: row?.goalsFor ?? 0,
            goalsAgainst: row?.goalsAgainst ?? 0,
            cleanSheets: null,
            avgPossession: null,
            shotsPerGame: null,
            passAccuracy: null,
          },
          recentMatches,
          upcomingMatches,
          squad: [],
          standingsContext: leagueSnap?.payload.standings ?? [],
        },
      };
    }
    return {
      source: 'unavailable',
      updatedAt: new Date().toISOString(),
      notice: getUnavailableNotice(reason),
      data: null,
    };
  }

    return {
      source: 'unavailable',
      updatedAt: new Date().toISOString(),
      notice: getUnavailableNotice(),
      data: null,
    };
  });
}

export async function searchFootball(query: string): Promise<ApiEnvelope<SearchResultsPayload>> {
  const trimmed = query.trim();
  const { isConfigured } = getApiConfig();

  if (isConfigured && trimmed.length >= 2) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const [teamsRes, leaguesRes, coachesRes] = await Promise.all([
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        fetchApiFootball<any[]>(`/teams?search=${encodeURIComponent(trimmed)}`).catch(() => []),
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        fetchApiFootball<any[]>(`/leagues?search=${encodeURIComponent(trimmed)}`).catch(() => []),
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        fetchApiFootball<any[]>(`/coachs?search=${encodeURIComponent(trimmed)}`).catch(() => []),
      ]);

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const teams: TeamSummary[] = teamsRes.slice(0, 10).map((item: any) => ({
        id: item.team.id,
        name: item.team.name,
        shortCode: item.team.code || makeShortCode(item.team.name),
        country: item.team.country ?? '',
        logo: item.team.logo,
        primaryColor: '#10B981',
        secondaryColor: '#0F172A',
        venue: item.venue?.name ?? '',
        city: item.venue?.city ?? '',
        coach: '',
        founded: item.team.founded ?? 1900,
        leagueId: 140,
        leagueName: item.team.country ?? 'Club',
      }));

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const leagues: League[] = leaguesRes.slice(0, 8).map((item: any) => ({
        id: item.league.id,
        name: item.league.name,
        shortName: item.league.name,
        country: item.country?.name ?? '',
        countryCode: item.country?.code ?? 'INT',
        category: 'top-leagues',
        season: new Date().getFullYear(),
        logo: item.league.logo,
        standingsAvailable: true,
        accentColor: '#10B981',
      }));

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const coaches: CoachSearchItem[] = coachesRes
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .filter((c: any) => c?.name && c?.team?.id)
        .slice(0, 8)
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .map((c: any) => ({
          name: String(c.name).trim(),
          teamId: Number(c.team.id),
          teamName: String(c.team.name ?? 'Club'),
          teamLogo: typeof c.team.logo === 'string' ? c.team.logo : undefined,
          leagueName: c.nationality ? String(c.nationality) : 'Entrenador oficial',
          country: c.nationality ? String(c.nationality) : '',
        }));

      if (teams.length > 0 || leagues.length > 0 || coaches.length > 0) {
        return {
          source: 'api-football',
          updatedAt: new Date().toISOString(),
          data: { teams, leagues, matches: [], coaches },
        };
      }
    } catch {
      // fall through to ESPN search
    }
  }

  try {
    const qLower = trimmed.toLowerCase();
    const [espnSearch, fsTeams, fsMatches] = await Promise.all([
      searchEspn(trimmed),
      getFlashscoreMoroccoTeams().catch(() => []),
      getAllFlashscoreMoroccoMatches().catch(() => []),
    ]);

    const matchedFsTeams = qLower
      ? fsTeams.filter(
          (t) =>
            t.name.toLowerCase().includes(qLower) ||
            t.shortCode.toLowerCase().includes(qLower) ||
            t.leagueName.toLowerCase().includes(qLower) ||
            'marruecos'.includes(qLower),
        )
      : [];

    const matchedFsMatches = qLower
      ? fsMatches
          .filter(
            (m) =>
              m.homeTeam.name.toLowerCase().includes(qLower) ||
              m.awayTeam.name.toLowerCase().includes(qLower) ||
              m.leagueName.toLowerCase().includes(qLower) ||
              'marruecos'.includes(qLower) ||
              'botola'.includes(qLower),
          )
          .slice(0, 12)
      : [];

    const matchedFsLeagues: League[] = qLower
      ? MOROCCO_EXTRA_LEAGUES.filter(
          (l) =>
            l.name.toLowerCase().includes(qLower) ||
            l.shortName.toLowerCase().includes(qLower) ||
            'marruecos'.includes(qLower) ||
            'botola'.includes(qLower),
        ).map((l) => ({
          id: l.id,
          name: l.name,
          shortName: l.shortName,
          country: l.country,
          countryCode: l.countryCode,
          category: l.category,
          season: new Date().getFullYear(),
          standingsAvailable: l.standingsAvailable,
          accentColor: '#10B981',
        }))
      : [];

    const teamSeen = new Set<number>();
    const teams = [...matchedFsTeams, ...espnSearch.teams].filter((t) => {
      if (teamSeen.has(t.id)) return false;
      teamSeen.add(t.id);
      return true;
    });

    const leagueSeen = new Set<number>();
    const leagues = [...matchedFsLeagues, ...espnSearch.leagues].filter((l) => {
      if (leagueSeen.has(l.id)) return false;
      leagueSeen.add(l.id);
      return true;
    });

    const matchSeen = new Set<number>();
    const matches = [...matchedFsMatches, ...espnSearch.matches].filter((m) => {
      if (matchSeen.has(m.id)) return false;
      matchSeen.add(m.id);
      return true;
    });

    return {
      source: 'espn',
      updatedAt: new Date().toISOString(),
      notice: 'Búsqueda en tiempo real vía ESPN & Flashscore.es.',
      data: { teams, leagues, matches, coaches: espnSearch.coaches ?? [] },
    };
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'Error de conexión';
    return {
      source: 'unavailable',
      updatedAt: new Date().toISOString(),
      notice: getUnavailableNotice(reason),
      data: { teams: [], leagues: [], matches: [], coaches: [] },
    };
  }
}

export async function getWorldCountries(): Promise<ApiEnvelope<WorldCountry[]>> {
  const cacheKey = 'world-countries:all';
  const cached = getCached<WorldCountry[]>(cacheKey);
  if (cached) return cached;

  try {
    const countries = await getEspnWorldCountries();
    if (countries.length > 0) {
      const envelope: ApiEnvelope<WorldCountry[]> = {
        source: 'espn',
        updatedAt: new Date().toISOString(),
        notice: `${countries.length} países y selecciones oficiales FIFA conectados vía ESPN.`,
        data: countries,
      };
      setCached(cacheKey, envelope, 3_600_000);
      return envelope;
    }
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'Error de conexión';
    return {
      source: 'unavailable',
      updatedAt: new Date().toISOString(),
      notice: getUnavailableNotice(reason),
      data: [],
    };
  }

  return {
    source: 'unavailable',
    updatedAt: new Date().toISOString(),
    notice: getUnavailableNotice(),
    data: [],
  };
}

export async function getAllTeams(): Promise<ApiEnvelope<TeamSummary[]>> {
  const cacheKey = 'teams:all';
  const cached = getCached<TeamSummary[]>(cacheKey);
  if (cached) return cached;

  return withInFlight(cacheKey, async () => {
    const startedAt = Date.now();
    try {
      const [espnTeams, fsMoroccoTeams] = await Promise.all([
        getEspnAllTeams(),
        getFlashscoreMoroccoTeams().catch(() => []),
      ]);
      const seenById = new Set<number>();
      const seenByName = new Set<string>();
      const teams: TeamSummary[] = [];

      for (const t of [...fsMoroccoTeams, ...espnTeams]) {
        const norm = t.name.trim().toLowerCase();
        if (seenById.has(t.id) || seenByName.has(norm)) continue;
        seenById.add(t.id);
        seenByName.add(norm);
        teams.push(t);
      }

      if (teams.length > 0) {
        recordProviderSuccess('espn', Date.now() - startedAt);
        const withLogos = teams.filter((t) => Boolean(t.logo)).length;
        const envelope: ApiEnvelope<TeamSummary[]> = {
          source: 'espn',
          updatedAt: new Date().toISOString(),
          notice: `${teams.length} equipos y selecciones del mundo con ${withLogos} escudos oficiales vía ESPN & Flashscore.es.`,
          data: teams,
        };
        setCached(cacheKey, envelope, 3_600_000);
        return envelope;
      }
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'Error de conexión';
      recordProviderError('espn', {
        endpoint: cacheKey,
        message: reason,
        latencyMs: Date.now() - startedAt,
      });
      return {
        source: 'unavailable',
        updatedAt: new Date().toISOString(),
        notice: getUnavailableNotice(reason),
        data: [],
      };
    }

    return {
      source: 'unavailable',
      updatedAt: new Date().toISOString(),
      notice: getUnavailableNotice(),
      data: [],
    };
  });
}

export async function getNews(): Promise<ApiEnvelope<NewsArticleItem[]>> {
  const cacheKey = 'news:global';
  const cached = getCached<NewsArticleItem[]>(cacheKey);
  if (cached) return cached;

  return withInFlight(cacheKey, async () => {
    try {
      const articles = await getEspnNews();
      if (articles.length > 0) {
        const envelope: ApiEnvelope<NewsArticleItem[]> = {
          source: 'espn',
          updatedAt: new Date().toISOString(),
          notice: 'Noticias deportivas en directo vía ESPN Fútbol.',
          data: articles,
        };
        setCached(cacheKey, envelope, 300_000);
        return envelope;
      }
    } catch {
      // ignore and return empty envelope cleanly without inventing fake news
    }

    return {
      source: 'unavailable',
      updatedAt: new Date().toISOString(),
      notice: 'Datos no disponibles: sin noticias externas en este momento.',
      data: [],
    };
  });
}

export async function getGlobalStats(): Promise<ApiEnvelope<GlobalStatsPayload>> {
  const cacheKey = 'stats:global';
  const cached = getCached<GlobalStatsPayload>(cacheKey);
  if (cached) return cached;

  return withInFlight(cacheKey, async () => {
    try {
      const stats = await getEspnGlobalStatsAndPlayers();
      const envelope: ApiEnvelope<GlobalStatsPayload> = {
        source: 'espn',
        updatedAt: new Date().toISOString(),
        notice: 'Estadísticas globales, jugadores y cobertura en directo vía ESPN.',
        data: stats,
      };
      setCached(cacheKey, envelope, 180_000);
      return envelope;
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'Error de conexión';
      return {
        source: 'unavailable',
        updatedAt: new Date().toISOString(),
        notice: getUnavailableNotice(reason),
        data: {
          topScorers: [],
          topAssists: [],
          mostBooked: [],
          bestAttackTeams: [],
          bestDefenseTeams: [],
          topPointsTeams: [],
          leagueCoverage: [],
        },
      };
    }
  });
}

function apiNumOrNull(val: unknown): number | null {
  if (typeof val === 'number' && Number.isFinite(val)) return Math.round(val);
  if (typeof val === 'string' && val.trim() !== '') {
    const parsed = Number(val);
    if (Number.isFinite(parsed)) return Math.round(parsed);
  }
  return null;
}

const API_POS_ES: Record<string, string> = {
  Attacker: 'Delantero',
  Forward: 'Delantero',
  Midfielder: 'Centrocampista',
  Defender: 'Defensa',
  Goalkeeper: 'Portero',
};

interface ApiFootballLeaguesCatalog {
  countries: string[];
  leagues: WorldStatsLeagueOption[];
  seasons: number[];
}

async function getApiFootballLeaguesCatalog(): Promise<ApiFootballLeaguesCatalog | null> {
  const cacheKey = 'api-football:leagues-catalog';
  const cached = getCached<ApiFootballLeaguesCatalog>(cacheKey);
  if (cached) return cached.data;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rawLeagues = await fetchApiFootball<any[]>('/leagues');
  if (!Array.isArray(rawLeagues) || rawLeagues.length === 0) return null;

  const countriesSet = new Set<string>();
  const seasonsSet = new Set<number>();
  const leagues: WorldStatsLeagueOption[] = [];

  for (const item of rawLeagues) {
    const id = Number(item?.league?.id);
    const name = String(item?.league?.name ?? '').trim();
    const country = String(item?.country?.name ?? 'Internacional').trim() || 'Internacional';
    const countryCode = String(item?.country?.code ?? 'INT').trim().toUpperCase() || 'INT';
    const logo = typeof item?.league?.logo === 'string' ? item.league.logo : null;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rawSeasons: any[] = Array.isArray(item?.seasons) ? item.seasons : [];
    const leagueSeasons = rawSeasons
      .map((s) => Number(s?.year))
      .filter((y) => Number.isInteger(y) && y >= 2015 && y <= 2030)
      .sort((a, b) => b - a);

    if (!Number.isInteger(id) || id <= 0 || !name) continue;
    countriesSet.add(country);
    for (const y of leagueSeasons.slice(0, 6)) seasonsSet.add(y);

    leagues.push({
      id,
      name,
      country,
      countryCode,
      logo,
      seasons: leagueSeasons.length > 0 ? leagueSeasons : [new Date().getFullYear()],
    });
  }

  leagues.sort((a, b) => a.country.localeCompare(b.country, 'es') || a.name.localeCompare(b.name, 'es'));
  const catalog: ApiFootballLeaguesCatalog = {
    countries: Array.from(countriesSet).sort((a, b) => a.localeCompare(b, 'es')),
    leagues,
    seasons: Array.from(seasonsSet).sort((a, b) => b - a).slice(0, 10),
  };

  setCached(
    cacheKey,
    {
      source: 'api-football',
      updatedAt: new Date().toISOString(),
      data: catalog,
    },
    3_600_000,
  );
  return catalog;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapApiFootballPlayerStat(item: any, fallbackLeague?: WorldStatsLeagueOption): WorldStatPlayerEntry | null {
  const player = item?.player;
  const stat = Array.isArray(item?.statistics) ? item.statistics[0] : null;
  if (!player?.name || !stat) return null;

  const playerId = apiNumOrNull(player.id) ?? undefined;
  const leagueId = apiNumOrNull(stat.league?.id) ?? fallbackLeague?.id ?? 0;
  const season = apiNumOrNull(stat.league?.season) ?? new Date().getFullYear();
  const teamId = apiNumOrNull(stat.team?.id) ?? 0;
  const teamName = String(stat.team?.name ?? 'Equipo');
  const goals = apiNumOrNull(stat.goals?.total);
  const penalties = apiNumOrNull(stat.penalty?.scored);
  const shotsOnTarget = apiNumOrNull(stat.shots?.on);
  const assists = apiNumOrNull(stat.goals?.assists);
  const keyPasses = apiNumOrNull(stat.passes?.key);
  const yellowCards = apiNumOrNull(stat.cards?.yellow);
  const yellowRedCards = apiNumOrNull(stat.cards?.yellowred);
  const redCards = apiNumOrNull(stat.cards?.red);
  const foulsCommitted = apiNumOrNull(stat.fouls?.committed);
  const foulsDrawn = apiNumOrNull(stat.fouls?.drawn);
  const appearances = apiNumOrNull(stat.games?.appearences);
  const minutes = apiNumOrNull(stat.games?.minutes);
  const ratingRaw = stat.games?.rating;
  const rating =
    typeof ratingRaw === 'string' && ratingRaw.trim()
      ? Number(ratingRaw).toFixed(2)
      : typeof ratingRaw === 'number' && Number.isFinite(ratingRaw)
        ? ratingRaw.toFixed(2)
        : null;

  const hasCards = yellowCards !== null || yellowRedCards !== null || redCards !== null;
  const disciplinePoints = hasCards
    ? (yellowCards ?? 0) + (yellowRedCards ?? 0) * 3 + (redCards ?? 0) * 5
    : null;

  let sanctionStatus: string | null = null;
  if (redCards !== null && redCards > 0) {
    sanctionStatus = `${redCards} roja(s) directa(s)`;
  } else if (yellowRedCards !== null && yellowRedCards > 0) {
    sanctionStatus = `${yellowRedCards} doble amarilla(s)`;
  } else if (yellowCards !== null && yellowCards >= 5) {
    sanctionStatus = 'Ciclo de amonestaciones';
  }

  const rawPos = typeof stat.games?.position === 'string' ? stat.games.position : null;

  return {
    id: `${leagueId}-${season}-${playerId ?? player.name}`,
    playerId,
    name: String(player.name),
    photo: typeof player.photo === 'string' && player.photo.trim() ? player.photo : null,
    nationality: typeof player.nationality === 'string' && player.nationality.trim() ? player.nationality : null,
    position: rawPos ? (API_POS_ES[rawPos] ?? rawPos) : null,
    teamId,
    teamName,
    teamShortCode: makeShortCode(teamName),
    teamLogo: typeof stat.team?.logo === 'string' && stat.team.logo.trim() ? stat.team.logo : null,
    leagueId,
    leagueName: String(stat.league?.name ?? fallbackLeague?.name ?? 'Competición'),
    leagueLogo: typeof stat.league?.logo === 'string' ? stat.league.logo : fallbackLeague?.logo ?? null,
    country: String(stat.league?.country ?? fallbackLeague?.country ?? 'Internacional'),
    season,
    appearances,
    minutes,
    rating: rating && rating !== 'NaN' ? rating : null,
    goals,
    penalties,
    shotsOnTarget,
    assists,
    keyPasses,
    yellowCards,
    yellowRedCards,
    redCards,
    foulsCommitted,
    foulsDrawn,
    suspensions: null,
    disciplinePoints,
    sanctionStatus,
  };
}

function mergePlayerEntries(target: Map<string, WorldStatPlayerEntry>, entry: WorldStatPlayerEntry): void {
  const existing = target.get(entry.id);
  if (!existing) {
    target.set(entry.id, entry);
    return;
  }
  const pick = <T,>(a: T | null, b: T | null): T | null => (a !== null ? a : b);
  const yellowCards = pick(existing.yellowCards, entry.yellowCards);
  const yellowRedCards = pick(existing.yellowRedCards, entry.yellowRedCards);
  const redCards = pick(existing.redCards, entry.redCards);
  const hasCards = yellowCards !== null || yellowRedCards !== null || redCards !== null;

  target.set(entry.id, {
    ...existing,
    photo: existing.photo ?? entry.photo,
    nationality: existing.nationality ?? entry.nationality,
    position: existing.position ?? entry.position,
    appearances: pick(existing.appearances, entry.appearances),
    minutes: pick(existing.minutes, entry.minutes),
    rating: existing.rating ?? entry.rating,
    goals: pick(existing.goals, entry.goals),
    penalties: pick(existing.penalties, entry.penalties),
    shotsOnTarget: pick(existing.shotsOnTarget, entry.shotsOnTarget),
    assists: pick(existing.assists, entry.assists),
    keyPasses: pick(existing.keyPasses, entry.keyPasses),
    yellowCards,
    yellowRedCards,
    redCards,
    foulsCommitted: pick(existing.foulsCommitted, entry.foulsCommitted),
    foulsDrawn: pick(existing.foulsDrawn, entry.foulsDrawn),
    disciplinePoints: hasCards
      ? (yellowCards ?? 0) + (yellowRedCards ?? 0) * 3 + (redCards ?? 0) * 5
      : null,
    sanctionStatus: existing.sanctionStatus ?? entry.sanctionStatus,
  });
}

export async function getWorldFootballStats(params: {
  country?: string;
  leagueId?: number | 'all';
  season?: number;
  search?: string;
}): Promise<ApiEnvelope<WorldFootballStatsPayload>> {
  const cleanCountry = typeof params.country === 'string' ? params.country.trim().slice(0, 60) : 'all';
  const cleanLeagueId: number | 'all' =
    typeof params.leagueId === 'number' && Number.isInteger(params.leagueId) && params.leagueId > 0
      ? params.leagueId
      : 'all';
  const currentYear = new Date().getFullYear();
  const cleanSeason =
    typeof params.season === 'number' && Number.isInteger(params.season) && params.season >= 2015 && params.season <= currentYear + 1
      ? params.season
      : currentYear;
  const cleanSearch = typeof params.search === 'string' ? params.search.trim().slice(0, 80) : '';

  const cacheKey = `world-stats:${cleanCountry}:${cleanLeagueId}:${cleanSeason}:${cleanSearch.toLowerCase()}`;
  const cached = getCached<WorldFootballStatsPayload>(cacheKey);
  if (cached) return cached;

  return withInFlight(cacheKey, async () => {

  const { isConfigured } = getApiConfig();

  if (isConfigured) {
    try {
      const catalog = await getApiFootballLeaguesCatalog();
      if (catalog && catalog.leagues.length > 0) {
        const selectedCountry =
          cleanCountry !== 'all' && catalog.countries.includes(cleanCountry) ? cleanCountry : 'all';
        let selectedLeagueId: number | 'all' =
          cleanLeagueId !== 'all' && catalog.leagues.some((l) => l.id === cleanLeagueId)
            ? cleanLeagueId
            : 'all';

        if (selectedCountry !== 'all' && selectedLeagueId !== 'all') {
          const found = catalog.leagues.find((l) => l.id === selectedLeagueId);
          if (!found || found.country !== selectedCountry) selectedLeagueId = 'all';
        }

        let targetLeagues: WorldStatsLeagueOption[];
        if (selectedLeagueId !== 'all') {
          const found = catalog.leagues.find((l) => l.id === selectedLeagueId);
          targetLeagues = found ? [found] : [];
        } else if (selectedCountry !== 'all') {
          targetLeagues = catalog.leagues.filter((l) => l.country === selectedCountry).slice(0, 4);
        } else {
          const topIds = [140, 39, 135, 78, 61];
          targetLeagues = topIds
            .map((id) => catalog.leagues.find((l) => l.id === id))
            .filter((l): l is WorldStatsLeagueOption => Boolean(l));
          if (targetLeagues.length === 0) targetLeagues = catalog.leagues.slice(0, 4);
        }

        const merged = new Map<string, WorldStatPlayerEntry>();

        await Promise.all(
          targetLeagues.map(async (lg) => {
            const seasonToQuery = lg.seasons.includes(cleanSeason) ? cleanSeason : (lg.seasons[0] ?? cleanSeason);
            const [scorers, assists, yellows, reds] = await Promise.all([
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              fetchApiFootball<any[]>(`/players/topscorers?league=${lg.id}&season=${seasonToQuery}`).catch(() => []),
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              fetchApiFootball<any[]>(`/players/topassists?league=${lg.id}&season=${seasonToQuery}`).catch(() => []),
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              fetchApiFootball<any[]>(`/players/topyellowcards?league=${lg.id}&season=${seasonToQuery}`).catch(() => []),
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              fetchApiFootball<any[]>(`/players/topredcards?league=${lg.id}&season=${seasonToQuery}`).catch(() => []),
            ]);
            for (const row of [...scorers, ...assists, ...yellows, ...reds]) {
              const mapped = mapApiFootballPlayerStat(row, lg);
              if (mapped) mergePlayerEntries(merged, mapped);
            }
          }),
        );

        let entries = Array.from(merged.values());
        const searchNorm = cleanSearch
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '');

        if (searchNorm) {
          entries = entries.filter((p) => {
            const hay = `${p.name} ${p.teamName} ${p.leagueName} ${p.country} ${p.nationality ?? ''}`
              .toLowerCase()
              .normalize('NFD')
              .replace(/[\u0300-\u036f]/g, '');
            return hay.includes(searchNorm);
          });
        }

        const topScorers = entries
          .filter((p) => (p.goals ?? 0) > 0)
          .sort((a, b) => (b.goals ?? 0) - (a.goals ?? 0) || (b.assists ?? 0) - (a.assists ?? 0))
          .slice(0, 40);

        const topAssists = entries
          .filter((p) => (p.assists ?? 0) > 0)
          .sort((a, b) => (b.assists ?? 0) - (a.assists ?? 0) || (b.keyPasses ?? 0) - (a.keyPasses ?? 0))
          .slice(0, 40);

        const cardsLeaderboard = entries
          .filter((p) => (p.yellowCards ?? 0) > 0 || (p.redCards ?? 0) > 0 || (p.yellowRedCards ?? 0) > 0)
          .sort(
            (a, b) =>
              (b.redCards ?? 0) * 5 +
                (b.yellowRedCards ?? 0) * 3 +
                (b.yellowCards ?? 0) -
              ((a.redCards ?? 0) * 5 + (a.yellowRedCards ?? 0) * 3 + (a.yellowCards ?? 0)),
          )
          .slice(0, 40);

        const disciplineLeaderboard = entries
          .filter(
            (p) =>
              (p.foulsCommitted ?? 0) > 0 ||
              (p.redCards ?? 0) > 0 ||
              (p.yellowRedCards ?? 0) > 0,
          )
          .sort(
            (a, b) =>
              (b.redCards ?? 0) * 15 +
                (b.yellowRedCards ?? 0) * 10 +
                (b.foulsCommitted ?? 0) -
              ((a.redCards ?? 0) * 15 + (a.yellowRedCards ?? 0) * 10 + (a.foulsCommitted ?? 0)),
          )
          .slice(0, 40);

        const payload: WorldFootballStatsPayload = {
          apiFootballConfigured: true,
          selectedCountry,
          selectedLeagueId,
          selectedSeason: cleanSeason,
          countries: catalog.countries,
          leagues: catalog.leagues,
          seasons: catalog.seasons.length > 0 ? catalog.seasons : [currentYear, currentYear - 1, currentYear - 2],
          topScorers,
          topAssists,
          cardsLeaderboard,
          disciplineLeaderboard,
          dataAvailability: {
            hasPhotos: entries.some((e) => Boolean(e.photo)),
            hasAssists: topAssists.length > 0,
            hasCards: cardsLeaderboard.length > 0,
            hasFouls: entries.some((e) => e.foulsCommitted !== null || e.foulsDrawn !== null),
            hasKeyPasses: entries.some((e) => e.keyPasses !== null),
          },
        };

        const envelope: ApiEnvelope<WorldFootballStatsPayload> = {
          source: 'api-football',
          updatedAt: new Date().toISOString(),
          notice: `Estadísticas oficiales en tiempo real vía API-Football v3 (${catalog.leagues.length} ligas del mundo conectadas).`,
          data: payload,
        };
        setCached(cacheKey, envelope, 300_000);
        return envelope;
      }
    } catch {
      // Fall back to real ESPN Core API without inventing data
    }
  }

  try {
    const espnData = await getEspnWorldFootballStats({
      country: cleanCountry,
      leagueId: cleanLeagueId,
      season: cleanSeason,
      search: cleanSearch,
    });

    const envelope: ApiEnvelope<WorldFootballStatsPayload> = {
      source: 'espn',
      updatedAt: new Date().toISOString(),
      notice: 'Estadísticas oficiales en directo vía ESPN Fútbol.',
      data: espnData,
    };
    setCached(cacheKey, envelope, 300_000);
    return envelope;
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'Error de conexión';
    return {
      source: 'unavailable',
      updatedAt: new Date().toISOString(),
      notice: `Datos no disponibles (${reason}).`,
      data: {
        apiFootballConfigured: isConfigured,
        selectedCountry: 'all',
        selectedLeagueId: 'all',
        selectedSeason: cleanSeason,
        countries: [],
        leagues: [],
        seasons: [currentYear, currentYear - 1, currentYear - 2],
        topScorers: [],
        topAssists: [],
        cardsLeaderboard: [],
        disciplineLeaderboard: [],
        dataAvailability: {
          hasPhotos: false,
          hasAssists: false,
          hasCards: false,
          hasFouls: false,
          hasKeyPasses: false,
        },
      },
    };
  }
  });
}

export async function getTransfers(): Promise<ApiEnvelope<TransfersPayload>> {
  const cacheKey = 'transfers:world';
  const cached = getCached<TransfersPayload>(cacheKey);
  if (cached) return cached;

  const { isConfigured } = getApiConfig();

  const fetchAfTransfers = async (): Promise<TransferItem[]> => {
    if (!isConfigured) return [];
    const out: TransferItem[] = [];
    try {
      const topTeamIds = [541, 529, 40, 42, 50, 85, 157, 505];
      const settled = await Promise.allSettled(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        topTeamIds.map((tid) => fetchApiFootball<any[]>(`/transfers?team=${tid}`)),
      );
      const seenTr = new Set<string>();
      for (const res of settled) {
        if (res.status !== 'fulfilled' || !Array.isArray(res.value)) continue;
        for (const block of res.value) {
          const pName = String(block?.player?.name ?? '').trim();
          const trList = Array.isArray(block?.transfers) ? block.transfers : [];
          for (const tr of trList.slice(0, 2)) {
            const trDate = String(tr?.date ?? '').trim();
            const fromName = tr?.teams?.out?.name ? String(tr.teams.out.name) : null;
            const toName = tr?.teams?.in?.name ? String(tr.teams.in.name) : null;
            if (!pName || !trDate || (!fromName && !toName)) continue;
            const dedupe = `${pName.toLowerCase()}::${trDate}::${toName ?? ''}`;
            if (seenTr.has(dedupe)) continue;
            seenTr.add(dedupe);

            out.push({
              id: `af-tr-${block?.player?.id ?? pName}-${trDate}-${toName ?? ''}`,
              playerName: pName,
              playerPhoto: null,
              fromTeam: fromName,
              fromTeamLogo: typeof tr?.teams?.out?.logo === 'string' ? tr.teams.out.logo : null,
              toTeam: toName,
              toTeamLogo: typeof tr?.teams?.in?.logo === 'string' ? tr.teams.in.logo : null,
              transferDate: trDate,
              transferType: typeof tr?.type === 'string' ? tr.type : null,
              feeOrDetail: typeof tr?.type === 'string' ? tr.type : null,
              title: `${pName}: ${fromName ?? 'Club anterior'} → ${toName ?? 'Nuevo club'}`,
              summary: `Movimiento oficial registrado el ${trDate}${tr?.type ? ` (${tr.type})` : ''}.`,
              league: 'Mercado Oficial',
              sourceName: 'API-Football',
              kind: 'transfer',
            });
          }
        }
      }
    } catch {
      // fall through to ESPN transfer news
    }
    return out;
  };

  const [items, espnNews] = await Promise.all([
    fetchAfTransfers(),
    getEspnTransfersNews().catch(() => [] as TransferItem[]),
  ]);

  const combined = [...items, ...espnNews].sort(
    (a, b) => new Date(b.transferDate).getTime() - new Date(a.transferDate).getTime(),
  );

  const officialCount = items.length;
  const newsCount = espnNews.length;

  const payload: TransfersPayload = {
    items: combined.slice(0, 50),
    officialTransfersCount: officialCount,
    newsCount,
  };

  if (combined.length > 0) {
    const sourceMode = officialCount > 0 ? 'api-football' : 'espn';
    const envelope: ApiEnvelope<TransfersPayload> = {
      source: sourceMode,
      updatedAt: new Date().toISOString(),
      notice:
        officialCount > 0
          ? 'Movimientos oficiales y noticias de fichajes en tiempo real (API-Football & ESPN Fútbol).'
          : 'Actualidad oficial de fichajes y mercado internacional vía ESPN Fútbol.',
      data: payload,
    };
    setCached(cacheKey, envelope, 300_000);
    return envelope;
  }

  return {
    source: 'unavailable',
    updatedAt: new Date().toISOString(),
    notice: 'Datos no disponibles: sin novedades de fichajes en las fuentes externas en este momento.',
    data: { items: [], officialTransfersCount: 0, newsCount: 0 },
  };
}

export async function getStadiums(): Promise<ApiEnvelope<StadiumItem[]>> {
  const cacheKey = 'stadiums:world';
  const cached = getCached<StadiumItem[]>(cacheKey);
  if (cached) return cached;

  const { isConfigured } = getApiConfig();
  const venueMap = new Map<string, StadiumItem>();
  let afVenueCount = 0;

  const fetchAfVenues = async (): Promise<StadiumItem[]> => {
    if (!isConfigured) return [];
    const out: StadiumItem[] = [];
    try {
      const countries = ['Spain', 'England', 'Italy', 'Germany', 'France', 'Morocco'];
      const settled = await Promise.allSettled(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        countries.map((c) => fetchApiFootball<any[]>(`/venues?country=${encodeURIComponent(c)}`)),
      );
      for (const res of settled) {
        if (res.status !== 'fulfilled' || !Array.isArray(res.value)) continue;
        for (const v of res.value.slice(0, 20)) {
          const name = String(v?.name ?? '').trim();
          const city = String(v?.city ?? '').trim();
          if (!name) continue;
          const key = `${name.toLowerCase()}::${city.toLowerCase()}`;
          out.push({
            id: `af-venue-${v?.id ?? key}`,
            name,
            city,
            country: String(v?.country ?? 'Internacional').trim(),
            capacity: typeof v?.capacity === 'number' && v.capacity > 0 ? v.capacity : null,
            surface: typeof v?.surface === 'string' && v.surface.trim() ? v.surface.trim() : null,
            imageUrl: typeof v?.image === 'string' && v.image.trim() ? v.image.trim() : null,
            homeTeams: [],
          });
        }
      }
    } catch {
      // fall through to ESPN stadiums
    }
    return out;
  };

  const [afVenues, espnStadiums] = await Promise.all([
    fetchAfVenues(),
    getEspnStadiums().catch(() => [] as StadiumItem[]),
  ]);

  for (const v of afVenues) {
    const key = `${v.name.toLowerCase()}::${v.city.toLowerCase()}`;
    if (!venueMap.has(key)) {
      venueMap.set(key, v);
      afVenueCount++;
    }
  }

  for (const st of espnStadiums) {
    const key = `${st.name.toLowerCase()}::${st.city.toLowerCase()}`;
    const existing = venueMap.get(key);
    if (existing) {
      if (existing.capacity === null && st.capacity !== null) existing.capacity = st.capacity;
      if (!existing.surface && st.surface) existing.surface = st.surface;
      if (!existing.imageUrl && st.imageUrl) existing.imageUrl = st.imageUrl;
      if (!existing.recentMatch && st.recentMatch) existing.recentMatch = st.recentMatch;
      for (const ht of st.homeTeams) {
        if (!existing.homeTeams.some((t) => t.id === ht.id)) existing.homeTeams.push(ht);
      }
    } else {
      venueMap.set(key, st);
    }
  }

  const list = Array.from(venueMap.values()).sort((a, b) => {
    const sa = (a.imageUrl ? 2 : 0) + (a.capacity ? 2 : 0) + (a.homeTeams.length > 0 ? 1 : 0);
    const sb = (b.imageUrl ? 2 : 0) + (b.capacity ? 2 : 0) + (b.homeTeams.length > 0 ? 1 : 0);
    if (sa !== sb) return sb - sa;
    return (b.capacity ?? 0) - (a.capacity ?? 0) || a.name.localeCompare(b.name, 'es');
  });

  if (list.length > 0) {
    const envelope: ApiEnvelope<StadiumItem[]> = {
      source: afVenueCount > 0 ? 'api-football' : 'espn',
      updatedAt: new Date().toISOString(),
      notice: `${list.length} estadios oficiales vinculados a clubes y partidos reales.`,
      data: list,
    };
    setCached(cacheKey, envelope, list.length >= 25 ? 900_000 : 45_000);
    return envelope;
  }

  return {
    source: 'unavailable',
    updatedAt: new Date().toISOString(),
    notice: getUnavailableNotice(),
    data: [],
  };
}


