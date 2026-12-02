import type {
  ApiEnvelope,
  AssistantSearchResponse,
  FootballVideoItem,
  GlobalStatsPayload,
  League,
  LeagueDetailPayload,
  LineupMatchItem,
  LineupsDirectoryPayload,
  Match,
  NewsArticleItem,
  PlayerDetailPayload,
  PlayersDirectoryPayload,
  RobotStatusPayload,
  SearchResultsPayload,
  StadiumItem,
  TeamDetailPayload,
  TeamSquadPayload,
  TeamSummary,
  TransfersPayload,
  WorldCountry,
  WorldFootballStatsPayload,
} from '../types/football';
import {
  isManualOfflineMode,
  loadOfflineResponse,
  saveOfflineResponse,
} from './offlineCache';

function shouldCacheOffline(url: string, init?: RequestInit): boolean {
  if (init?.method && init.method.toUpperCase() !== 'GET') return false;
  return (
    url === '/api/robot/status' ||
    url.startsWith('/api/football/fixtures') ||
    url.startsWith('/api/football/leagues') ||
    url.startsWith('/api/football/matches/') ||
    url.startsWith('/api/football/teams') ||
    url.startsWith('/api/football/countries') ||
    url.startsWith('/api/football/news') ||
    url.startsWith('/api/football/transfers') ||
    url.startsWith('/api/football/stadiums') ||
    url.startsWith('/api/football/videos') ||
    url.startsWith('/api/football/stats') ||
    url.startsWith('/api/football/world-stats') ||
    url.startsWith('/api/football/squad') ||
    url.startsWith('/api/football/players') ||
    url.startsWith('/api/football/player/') ||
    url.startsWith('/api/football/search')
  );
}

function formatSavedTimeLabel(iso: string): string {
  try {
    return new Date(iso).toLocaleString('es-ES', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function markOfflineMatchesDeep(node: unknown, savedAt: string, depth = 0): void {
  if (!node || typeof node !== 'object' || depth > 5) return;
  if (Array.isArray(node)) {
    for (const item of node) {
      markOfflineMatchesDeep(item, savedAt, depth + 1);
    }
    return;
  }
  const obj = node as Record<string, unknown>;
  if ('homeTeam' in obj && 'awayTeam' in obj && 'statusShort' in obj) {
    obj.offlineSnapshot = true;
    obj.offlineSavedAt = savedAt;
  }
  for (const key of ['data', 'matches', 'h2hMatches', 'upcomingFixtures', 'recentFixtures']) {
    if (key in obj && obj[key]) {
      markOfflineMatchesDeep(obj[key], savedAt, depth + 1);
    }
  }
}

function attachOfflineNotice<T>(data: T, savedAt: string, manual: boolean): T {
  if (typeof data === 'object' && data !== null) {
    markOfflineMatchesDeep(data, savedAt);
    const timeLabel = formatSavedTimeLabel(savedAt);
    const prefix = manual ? 'Modo sin conexión activo' : 'Sin conexión a Internet';
    const suffix = timeLabel ? ` (guardado ${timeLabel})` : '';
    (data as T & { notice?: string }).notice =
      `${prefix} — Últimos datos guardados${suffix}. No son marcadores en directo actuales.`;
  }
  return data;
}

export interface ClientErrorEntry {
  id: string;
  timestamp: string;
  url: string;
  statusCode?: number;
  message: string;
}

const MAX_CLIENT_ERRORS = 40;
const clientErrorLogs: ClientErrorEntry[] = [];
const inFlightGetRequests = new Map<string, Promise<unknown>>();

function sanitizeClientText(raw: string): string {
  return String(raw ?? '')
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]')
    .replace(/([?&](?:api_?key|key|token|secret|password|pin)=)[^&\s]+/gi, '$1[REDACTED]')
    .slice(0, 200);
}

function recordClientError(url: string, message: string, statusCode?: number): void {
  if (statusCode === 401) return;
  clientErrorLogs.unshift({
    id: `cerr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    url: sanitizeClientText(url),
    statusCode,
    message: sanitizeClientText(message),
  });
  if (clientErrorLogs.length > MAX_CLIENT_ERRORS) {
    clientErrorLogs.length = MAX_CLIENT_ERRORS;
  }
}

export function getClientErrorLogs(): ClientErrorEntry[] {
  return [...clientErrorLogs];
}

export function clearClientErrorLogs(): void {
  clientErrorLogs.length = 0;
}

interface RequestJsonOptions extends RequestInit {
  bypassManualOffline?: boolean;
}

function sleepClient(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function performJsonFetch<T>(
  url: string,
  init: RequestInit,
  cacheable: boolean,
  manualOffline: boolean,
  browserOffline: boolean,
): Promise<T> {
  const isGet = !init.method || init.method.toUpperCase() === 'GET';
  const maxAttempts = isGet && !manualOffline && !browserOffline ? 2 : 1;
  let lastError: Error | null = null;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      const res = await fetch(url, init);
      if (!res.ok) {
        let message =
          res.status === 401
            ? 'Sesión de administrador requerida o caducada.'
            : `Error HTTP ${res.status}`;
        try {
          const body = (await res.json()) as { error?: string };
          if (body.error) message = body.error;
        } catch {
          // ignore non-json error body
        }

        if (isGet && (res.status === 429 || res.status >= 502) && attempt + 1 < maxAttempts) {
          await sleepClient(220);
          continue;
        }

        if (cacheable && res.status >= 502) {
          const cached = await loadOfflineResponse<T>(url);
          if (cached) {
            return attachOfflineNotice(cached.data, cached.savedAt, false);
          }
        }
        recordClientError(url, message, res.status);
        throw new Error(message);
      }

      const contentType = res.headers.get('content-type') || '';
      if (contentType && !contentType.includes('application/json')) {
        throw new Error('Respuesta inesperada del servidor (formato no JSON).');
      }

      const data = (await res.json()) as T;
      if (cacheable) {
        void saveOfflineResponse(url, data);
      }
      return data;
    } catch (err) {
      lastError = err instanceof Error ? err : new Error('Error de red al consultar datos.');
      const canRetry =
        isGet &&
        !manualOffline &&
        !browserOffline &&
        attempt + 1 < maxAttempts &&
        !/HTTP 4\d\d|Sesión de administrador|formato no JSON/i.test(lastError.message);
      if (canRetry) {
        await sleepClient(220);
        continue;
      }
      if (cacheable) {
        const cached = await loadOfflineResponse<T>(url);
        if (cached) {
          return attachOfflineNotice(cached.data, cached.savedAt, manualOffline);
        }
      }
      recordClientError(url, lastError.message);
      throw lastError;
    }
  }

  throw lastError ?? new Error('No se pudo completar la petición.');
}

async function requestJson<T>(url: string, options?: RequestJsonOptions): Promise<T> {
  const { bypassManualOffline, ...init } = options ?? {};
  const cacheable = shouldCacheOffline(url, init);
  const manualOffline = !bypassManualOffline && isManualOfflineMode();
  const browserOffline = typeof navigator !== 'undefined' && navigator.onLine === false;

  if (cacheable && (manualOffline || browserOffline)) {
    const cached = await loadOfflineResponse<T>(url);
    if (cached) {
      return attachOfflineNotice(cached.data, cached.savedAt, manualOffline);
    }
    throw new Error('Sin conexión a Internet y sin datos guardados para esta consulta.');
  }

  const isPlainGet = (!init.method || init.method.toUpperCase() === 'GET') && !init.signal && !init.headers;
  if (isPlainGet) {
    const existing = inFlightGetRequests.get(url) as Promise<T> | undefined;
    if (existing) return existing;
    const pending = performJsonFetch<T>(url, init, cacheable, manualOffline, browserOffline).finally(
      () => {
        inFlightGetRequests.delete(url);
      },
    );
    inFlightGetRequests.set(url, pending);
    return pending;
  }

  return performJsonFetch<T>(url, init, cacheable, manualOffline, browserOffline);
}

export async function syncOfflinePack(
  onProgress?: (completed: number, total: number, currentLabel: string) => void,
): Promise<{ saved: number; total: number }> {
  const localToday = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());

  const shiftIso = (delta: number) => {
    const d = new Date(`${localToday}T12:00:00`);
    d.setDate(d.getDate() + delta);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  const tasks: { url: string; label: string }[] = [
    { url: '/api/robot/status', label: 'Marcadores y partidos de hoy' },
    { url: `/api/football/fixtures?date=${localToday}`, label: 'Calendario de hoy' },
    { url: `/api/football/fixtures?date=${shiftIso(-1)}`, label: 'Resultados de ayer' },
    { url: `/api/football/fixtures?date=${shiftIso(1)}`, label: 'Partidos de mañana' },
    { url: '/api/football/leagues', label: 'Todas las ligas y competiciones' },
    { url: '/api/football/countries', label: 'Países del mundo' },
    { url: '/api/football/teams', label: 'Equipos y escudos' },
    { url: '/api/football/news', label: 'Noticias deportivas' },
    { url: '/api/football/stats', label: 'Estadísticas globales' },
    { url: '/api/football/leagues/200', label: 'Marruecos · Botola Pro' },
    { url: '/api/football/leagues/201', label: 'Marruecos · Botola 2' },
    { url: '/api/football/leagues/140', label: 'España · LaLiga' },
    { url: '/api/football/leagues/39', label: 'Inglaterra · Premier League' },
    { url: '/api/football/leagues/61', label: 'Francia · Ligue 1' },
    { url: '/api/football/leagues/135', label: 'Italia · Serie A' },
    { url: '/api/football/leagues/2', label: 'UEFA Champions League' },
    { url: '/api/football/leagues/1', label: 'Copa Mundial FIFA' },
  ];

  let saved = 0;
  const total = tasks.length;
  const batchSize = 3;

  for (let i = 0; i < tasks.length; i += batchSize) {
    const batch = tasks.slice(i, i + batchSize);
    await Promise.all(
      batch.map(async (task) => {
        try {
          await requestJson(task.url, { bypassManualOffline: true });
          saved++;
        } catch {
          // Skip transient individual failures so remaining items still cache
        } finally {
          onProgress?.(Math.min(total, i + batch.length), total, task.label);
        }
      }),
    );
  }

  return { saved, total };
}

export function fetchFixtures(params: {
  date?: string;
  liveOnly?: boolean;
  upcomingOnly?: boolean;
  leagueId?: number;
}): Promise<ApiEnvelope<Match[]>> {
  const qs = new URLSearchParams();
  if (params.date) qs.set('date', params.date);
  if (params.liveOnly) qs.set('live', 'true');
  if (params.upcomingOnly) qs.set('upcoming', 'true');
  if (params.leagueId) qs.set('league', String(params.leagueId));
  return requestJson<ApiEnvelope<Match[]>>(`/api/football/fixtures?${qs.toString()}`);
}

export function fetchLeagues(): Promise<ApiEnvelope<League[]>> {
  return requestJson<ApiEnvelope<League[]>>('/api/football/leagues');
}

export function fetchWorldCountries(): Promise<ApiEnvelope<WorldCountry[]>> {
  return requestJson<ApiEnvelope<WorldCountry[]>>('/api/football/countries');
}

export function fetchLeagueDetail(leagueId: number, season?: number): Promise<ApiEnvelope<LeagueDetailPayload>> {
  const qs = season ? `?season=${season}` : '';
  return requestJson<ApiEnvelope<LeagueDetailPayload>>(`/api/football/leagues/${leagueId}${qs}`);
}

export function fetchMatchDetail(matchId: number): Promise<ApiEnvelope<Match>> {
  return requestJson<ApiEnvelope<Match>>(`/api/football/matches/${matchId}`);
}

export function fetchAllTeams(): Promise<ApiEnvelope<TeamSummary[]>> {
  return requestJson<ApiEnvelope<TeamSummary[]>>('/api/football/teams');
}

export function fetchTeamDetail(teamId: number): Promise<ApiEnvelope<TeamDetailPayload>> {
  return requestJson<ApiEnvelope<TeamDetailPayload>>(`/api/football/teams/${teamId}`);
}

export function searchFootballApi(query: string): Promise<ApiEnvelope<SearchResultsPayload>> {
  return requestJson<ApiEnvelope<SearchResultsPayload>>(
    `/api/football/search?q=${encodeURIComponent(query)}`,
  );
}

export function fetchNews(): Promise<ApiEnvelope<NewsArticleItem[]>> {
  return requestJson<ApiEnvelope<NewsArticleItem[]>>('/api/football/news');
}

export function fetchTransfers(): Promise<ApiEnvelope<TransfersPayload>> {
  return requestJson<ApiEnvelope<TransfersPayload>>('/api/football/transfers');
}

export function fetchStadiums(): Promise<ApiEnvelope<StadiumItem[]>> {
  return requestJson<ApiEnvelope<StadiumItem[]>>('/api/football/stadiums');
}

export function fetchFootballVideos(params?: {
  category?: string;
  query?: string;
  limit?: number;
}): Promise<ApiEnvelope<FootballVideoItem[]>> {
  const qs = new URLSearchParams();
  if (params?.category && params.category !== 'Todos') qs.set('category', params.category);
  if (params?.query && params.query.trim()) qs.set('q', params.query.trim());
  if (params?.limit) qs.set('limit', String(params.limit));
  const queryStr = qs.toString();
  return requestJson<ApiEnvelope<FootballVideoItem[]>>(
    `/api/football/videos${queryStr ? `?${queryStr}` : ''}`,
  );
}

export function fetchGlobalStats(): Promise<ApiEnvelope<GlobalStatsPayload>> {
  return requestJson<ApiEnvelope<GlobalStatsPayload>>('/api/football/stats');
}

export function fetchWorldFootballStats(params: {
  country?: string;
  leagueId?: number | 'all';
  season?: number;
  search?: string;
}): Promise<ApiEnvelope<WorldFootballStatsPayload>> {
  const qs = new URLSearchParams();
  if (params.country && params.country !== 'all') qs.set('country', params.country);
  if (params.leagueId && params.leagueId !== 'all') qs.set('league', String(params.leagueId));
  else if (params.leagueId === 'all') qs.set('league', 'all');
  if (params.season) qs.set('season', String(params.season));
  if (params.search && params.search.trim()) qs.set('search', params.search.trim());
  const queryStr = qs.toString();
  return requestJson<ApiEnvelope<WorldFootballStatsPayload>>(
    `/api/football/world-stats${queryStr ? `?${queryStr}` : ''}`,
  );
}

export function fetchTeamSquad(
  teamId: number,
  season?: number,
): Promise<ApiEnvelope<TeamSquadPayload>> {
  const qs = new URLSearchParams({ team: String(teamId) });
  if (season) qs.set('season', String(season));
  return requestJson<ApiEnvelope<TeamSquadPayload>>(`/api/football/squad?${qs.toString()}`);
}

export function fetchPlayersDirectory(params: {
  leagueId?: number | 'all';
  teamId?: number | null;
  season?: number;
  position?: string;
  country?: string;
  search?: string;
}): Promise<ApiEnvelope<PlayersDirectoryPayload>> {
  const qs = new URLSearchParams();
  if (params.leagueId && params.leagueId !== 'all') qs.set('league', String(params.leagueId));
  else if (params.leagueId === 'all') qs.set('league', 'all');
  if (params.teamId) qs.set('team', String(params.teamId));
  if (params.season) qs.set('season', String(params.season));
  if (params.position && params.position !== 'all') qs.set('position', params.position);
  if (params.country && params.country !== 'all') qs.set('country', params.country);
  if (params.search && params.search.trim()) qs.set('search', params.search.trim());
  const str = qs.toString();
  return requestJson<ApiEnvelope<PlayersDirectoryPayload>>(
    `/api/football/players/directory${str ? `?${str}` : ''}`,
  );
}

export function fetchPlayerProfile(
  playerId: number,
  opts?: { teamId?: number; leagueId?: number; season?: number },
): Promise<ApiEnvelope<PlayerDetailPayload>> {
  const qs = new URLSearchParams();
  if (opts?.teamId) qs.set('team', String(opts.teamId));
  if (opts?.leagueId) qs.set('league', String(opts.leagueId));
  if (opts?.season) qs.set('season', String(opts.season));
  const str = qs.toString();
  return requestJson<ApiEnvelope<PlayerDetailPayload>>(
    `/api/football/player/${playerId}${str ? `?${str}` : ''}`,
  );
}

export function askAssistantApi(
  message: string,
  history: { role: 'user' | 'assistant'; content: string }[],
): Promise<AssistantSearchResponse> {
  return requestJson<AssistantSearchResponse>('/api/assistant', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, history }),
  });
}

export function fetchRobotStatus(): Promise<RobotStatusPayload> {
  return requestJson<RobotStatusPayload>('/api/robot/status');
}

export function triggerRobotSync(): Promise<RobotStatusPayload> {
  return requestJson<RobotStatusPayload>('/api/robot/sync', { method: 'POST' });
}

export function updateRobotConfigApi(patch: {
  enabled?: boolean;
  intervalSeconds?: number;
  scope?: 'all' | 'top';
}): Promise<RobotStatusPayload> {
  return requestJson<RobotStatusPayload>('/api/robot/config', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
}

export interface AdminPinStatusPayload {
  configured: boolean;
  source: 'env' | 'claimed' | 'unclaimed';
}

export interface AdminPinAuthPayload {
  token: string;
  expiresAt: number;
  source: 'env' | 'claimed';
}

export function fetchAdminPinStatus(): Promise<AdminPinStatusPayload> {
  return requestJson<AdminPinStatusPayload>('/api/admin/pin/status');
}

export function setupAdminPinApi(pin: string, bearerToken?: string): Promise<AdminPinAuthPayload> {
  return requestJson<AdminPinAuthPayload>('/api/admin/pin/setup', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(bearerToken ? { Authorization: `Bearer ${bearerToken}` } : {}),
    },
    body: JSON.stringify({ pin }),
  });
}

export function verifyAdminPinApi(pin: string): Promise<AdminPinAuthPayload> {
  return requestJson<AdminPinAuthPayload>('/api/admin/pin/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pin }),
  });
}

export function logoutAdminPinApi(bearerToken: string): Promise<{ ok: boolean }> {
  return requestJson<{ ok: boolean }>('/api/admin/pin/logout', {
    method: 'POST',
    headers: { Authorization: `Bearer ${bearerToken}` },
  });
}

export interface PushPublicKeyPayload {
  vapidPublicKey: string;
  fcmConfigured: boolean;
  totalSubscribers: number;
}

export function fetchPushPublicKey(): Promise<PushPublicKeyPayload> {
  return requestJson<PushPublicKeyPayload>('/api/push/public-key');
}

export function subscribeMobilePushApi(payload: {
  subscription: PushSubscriptionJSON;
  fcmToken?: string | null;
  platform: 'android' | 'ios' | 'desktop' | 'other';
  favoriteTeamIds: number[];
  favoriteLeagueIds: number[];
  favoriteMatchIds: number[];
  favoritePlayerIds?: number[];
  favoritePlayerNames?: string[];
  prefs: Record<string, boolean>;
}): Promise<{ ok: boolean; subscriptionId: string }> {
  return requestJson<{ ok: boolean; subscriptionId: string }>('/api/push/subscribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function syncPushPreferencesApi(payload: {
  endpoint: string;
  fcmToken?: string | null;
  favoriteTeamIds: number[];
  favoriteLeagueIds: number[];
  favoriteMatchIds: number[];
  favoritePlayerIds?: number[];
  favoritePlayerNames?: string[];
  prefs: Record<string, boolean>;
}): Promise<{ ok: boolean }> {
  return requestJson<{ ok: boolean }>('/api/push/preferences', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function unsubscribeMobilePushApi(endpoint: string): Promise<{ ok: boolean; removed: boolean }> {
  return requestJson<{ ok: boolean; removed: boolean }>('/api/push/unsubscribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ endpoint }),
  });
}

export function sendPushTestApi(payload: {
  endpoint: string;
  kind: string;
  matchId?: number;
}): Promise<{ ok: boolean }> {
  return requestJson<{ ok: boolean }>('/api/push/test', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function fetchLineupsDirectory(opts?: {
  leagueId?: number | 'all';
  status?: string;
  search?: string;
  selectedId?: number;
  refresh?: boolean;
}): Promise<ApiEnvelope<LineupsDirectoryPayload>> {
  const qs = new URLSearchParams();
  if (opts?.leagueId && opts.leagueId !== 'all') qs.set('league', String(opts.leagueId));
  if (opts?.status && opts.status !== 'ALL') qs.set('status', opts.status);
  if (opts?.search?.trim()) qs.set('search', opts.search.trim());
  if (opts?.selectedId) qs.set('selected', String(opts.selectedId));
  if (opts?.refresh) qs.set('refresh', 'true');
  const str = qs.toString();
  return requestJson<ApiEnvelope<LineupsDirectoryPayload>>(
    `/api/football/lineups${str ? `?${str}` : ''}`,
  );
}

export function fetchMatchLineupDetail(
  matchId: number,
  refresh = false,
): Promise<ApiEnvelope<LineupMatchItem>> {
  return requestJson<ApiEnvelope<LineupMatchItem>>(
    `/api/football/lineups/${matchId}${refresh ? '?refresh=true' : ''}`,
  );
}

export interface AdminDiagnosticsProviderMetric {
  provider: 'api-football' | 'espn' | 'flashscore' | 'server';
  totalRequests: number;
  successCount: number;
  errorCount: number;
  retries: number;
  lastLatencyMs: number | null;
  lastSuccessAt: string | null;
  lastErrorAt: string | null;
  lastErrorMessage: string | null;
}

export interface AdminDiagnosticsErrorEntry {
  id: string;
  timestamp: string;
  provider: string;
  endpoint: string;
  statusCode?: number;
  message: string;
}

export interface AdminDiagnosticsPayload {
  generatedAt: string;
  server: {
    uptimeSeconds: number;
    nodeVersion: string;
    rssMb: number;
    heapUsedMb: number;
    env: string;
  };
  integrations: {
    apiFootballConfigured: boolean;
    apiFootballBaseUrl: string;
    adminPinConfigured: boolean;
    adminPinSource: 'env' | 'claimed' | 'unclaimed';
    vapidConfigured: boolean;
    fcmConfigured: boolean;
    pushSubscribers: number;
    emailServiceConfigured?: boolean;
  };
  cache: {
    totalEntries: number;
    inFlightRequests: number;
    byPrefix: Record<string, number>;
  };
  database: {
    storedMatches: number;
    storedStandings: number;
    lastSavedAt: string | null;
  };
  robot: {
    enabled: boolean;
    intervalSeconds: number;
    scope: 'all' | 'top';
    status: 'idle' | 'syncing' | 'error';
    source: string;
    lastSyncAt: string | null;
    nextSyncAt: string | null;
    totalSyncRuns: number;
    lastError: string | null;
    stats: {
      totalMatchesToday: number;
      liveMatches: number;
      finishedMatches: number;
      upcomingMatches: number;
      leaguesCount: number;
    };
  };
  diagnostics: {
    dedupedHits: number;
    providers: AdminDiagnosticsProviderMetric[];
    recentErrors: AdminDiagnosticsErrorEntry[];
  };
}

export function fetchAdminDiagnostics(bearerToken: string): Promise<AdminDiagnosticsPayload> {
  return requestJson<AdminDiagnosticsPayload>('/api/admin/diagnostics', {
    bypassManualOffline: true,
    headers: { Authorization: `Bearer ${bearerToken}` },
  });
}

export function clearAdminServerCache(bearerToken: string): Promise<{
  ok: boolean;
  clearedEntries: number;
  cache: AdminDiagnosticsPayload['cache'];
}> {
  return requestJson('/api/admin/cache/clear', {
    method: 'POST',
    bypassManualOffline: true,
    headers: { Authorization: `Bearer ${bearerToken}` },
  });
}

export function clearAdminServerErrors(bearerToken: string): Promise<{
  ok: boolean;
  clearedErrors: number;
}> {
  return requestJson('/api/admin/diagnostics/clear', {
    method: 'POST',
    bypassManualOffline: true,
    headers: { Authorization: `Bearer ${bearerToken}` },
  });
}

export function triggerAdminRobotSync(bearerToken: string): Promise<RobotStatusPayload> {
  return requestJson<RobotStatusPayload>('/api/admin/robot/sync', {
    method: 'POST',
    bypassManualOffline: true,
    headers: { Authorization: `Bearer ${bearerToken}` },
  });
}

export function updateAdminRobotConfig(
  bearerToken: string,
  patch: { enabled?: boolean; intervalSeconds?: number; scope?: 'all' | 'top' },
): Promise<RobotStatusPayload> {
  return requestJson<RobotStatusPayload>('/api/admin/robot/config', {
    method: 'POST',
    bypassManualOffline: true,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${bearerToken}`,
    },
    body: JSON.stringify(patch),
  });
}

export interface EmailVerificationStatusPayload {
  emailServiceConfigured: boolean;
  codeTtlMinutes: number;
  maxAttempts: number;
  resendCooldownSeconds: number;
  supportedProviders: string[];
}

export interface SendEmailVerificationCodePayload {
  ok: true;
  email: string;
  expiresAt: number;
  expiresInSeconds: number;
  resendCooldownSeconds: number;
  maxAttempts: number;
  providerLabel: string;
}

export interface VerifyEmailVerificationCodePayload {
  ok: true;
  email: string;
  fullName: string;
  username: string;
  activationToken: string;
  expiresAt: number;
}

export function fetchEmailVerificationServiceStatus(): Promise<EmailVerificationStatusPayload> {
  return requestJson<EmailVerificationStatusPayload>('/api/auth/verification/status');
}

export function sendEmailVerificationCodeApi(payload: {
  email: string;
  fullName: string;
  username: string;
}): Promise<SendEmailVerificationCodePayload> {
  return requestJson<SendEmailVerificationCodePayload>('/api/auth/verification/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function verifyEmailVerificationCodeApi(payload: {
  email: string;
  code: string;
}): Promise<VerifyEmailVerificationCodePayload> {
  return requestJson<VerifyEmailVerificationCodePayload>('/api/auth/verification/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

