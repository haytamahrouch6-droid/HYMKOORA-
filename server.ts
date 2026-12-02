import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  clearFootballCaches,
  getAllTeams,
  getApiConfig,
  getFixtures,
  getFootballCacheStats,
  getGlobalStats,
  getIntegrationStatus,
  getLeagueDetail,
  getLeagues,
  getMatchDetail,
  getNews,
  getStadiums,
  getTeamDetail,
  getTransfers,
  getUpcomingFixtures,
  getWorldCountries,
  getWorldFootballStats,
  searchFootball,
} from './server/footballService.ts';
import { getFootballVideos } from './server/videosService.ts';
import {
  getPlayerProfile,
  getPlayersDirectory,
  getTeamSquad,
} from './server/playersDirectoryService.ts';
import {
  enrichMatchLineups,
  getLineupsDirectory,
  resolveMatchLineupDetail,
} from './server/lineupsService.ts';
import { runRobotAssistantQuery } from './server/robotAssistantService.ts';
import {
  getRobotSnapshot,
  runRobotSync,
  startRobotScheduler,
  updateRobotConfig,
} from './server/matchRobot.ts';
import {
  claimOrUpdateAdminPin,
  getAdminPinStatus,
  revokeAdminBearerHeader,
  verifyAdminBearerHeader,
  verifyAdminPinAttempt,
} from './server/adminPinAuth.ts';
import {
  getPublicVapidInfo,
  isValidPushEndpoint,
  removePushSubscription,
  sendTestPushToEndpoint,
  type ServerAlertKind,
  updatePushSubscriberPreferences,
  upsertPushSubscription,
  validatePushSubscription,
} from './server/pushService.ts';
import {
  clearServerDiagnostics,
  getDiagnosticsSnapshot,
  recordProviderError,
} from './server/diagnostics.ts';
import { getDbStatsOverview } from './server/db.ts';
import {
  getEmailVerificationStatusPayload,
  isEmailVerificationServiceConfigured,
  sendEmailVerificationCode,
  verifyEmailVerificationCode,
} from './server/emailAuth.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

// Safe iframe-compatible security headers (preserve AI Studio preview embedding and external CDN badges)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(), camera=(), microphone=()');
  next();
});

// Health & integration status
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'HYMkoora API', timestamp: new Date().toISOString() });
});

app.get('/api/football/status', (_req, res) => {
  res.json(getIntegrationStatus());
});

// Direct fixtures endpoint (/api/matches?date=YYYY-MM-DD) with automatic ESPN & Flashscore fallback
app.get('/api/matches', async (req, res) => {
  try {
    const defaultDate = new Date().toLocaleDateString('en-CA', {
      timeZone: 'Europe/Madrid',
    });
    const dateParam = typeof req.query.date === 'string' ? req.query.date.trim() : defaultDate;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
      res.status(400).json({ error: 'Formato de fecha inválido. Usa YYYY-MM-DD.' });
      return;
    }

    const rawKey = (process.env.API_FOOTBALL_KEY ?? '').trim();
    const apiKey = rawKey === 'MY_API_FOOTBALL_KEY' ? '' : rawKey;
    if (apiKey) {
      const rawBaseUrl = (process.env.API_FOOTBALL_BASE_URL ?? '').trim().replace(/\/+$/, '');
      const baseUrl = /^https?:\/\/.+/i.test(rawBaseUrl)
        ? rawBaseUrl
        : 'https://v3.football.api-sports.io';
      const rapidApiHost = (process.env.API_FOOTBALL_RAPIDAPI_HOST ?? '').trim();
      const headers: Record<string, string> = rapidApiHost
        ? { 'x-rapidapi-key': apiKey, 'x-rapidapi-host': rapidApiHost }
        : { 'x-apisports-key': apiKey };

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      try {
        const response = await fetch(
          `${baseUrl}/fixtures?date=${encodeURIComponent(dateParam)}&timezone=Europe/Madrid`,
          { headers, signal: controller.signal },
        );
        if (response.ok) {
          const data = (await response.json()) as { response?: unknown[]; errors?: unknown };
          if (Array.isArray(data.response) && data.response.length > 0) {
            res.json({
              date: dateParam,
              results: data.response,
              errors: data.errors,
            });
            return;
          }
        }
      } catch {
        // fall through to getFixtures
      } finally {
        clearTimeout(timeout);
      }
    }

    const envelope = await getFixtures({ date: dateParam });
    res.json({
      date: dateParam,
      source: envelope.source,
      results: envelope.data,
    });
  } catch (err) {
    console.error('Error /api/matches:', err);
    res.status(500).json({ error: 'No se pudieron cargar los partidos' });
  }
});

// Fixtures: today, by date, live, or upcoming
app.get('/api/football/fixtures', async (req, res) => {
  try {
    const dateParam = typeof req.query.date === 'string' ? req.query.date : undefined;
    const liveOnly = req.query.live === 'true';
    const upcomingOnly = req.query.upcoming === 'true';
    const leagueParam = typeof req.query.league === 'string' ? Number(req.query.league) : undefined;
    const leagueId = leagueParam && Number.isInteger(leagueParam) && leagueParam > 0 ? leagueParam : undefined;

    if (dateParam && !/^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
      res.status(400).json({ error: 'Formato de fecha inválido. Usa YYYY-MM-DD.' });
      return;
    }

    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    if (upcomingOnly) {
      const result = await getUpcomingFixtures();
      res.json(result);
      return;
    }

    const result = await getFixtures({ date: dateParam, liveOnly, leagueId });
    res.json(result);
  } catch (err) {
    console.error('Error /api/football/fixtures:', err);
    res.status(500).json({ error: 'No se pudieron cargar los partidos.' });
  }
});

// All leagues
app.get('/api/football/leagues', async (_req, res) => {
  try {
    const result = await getLeagues();
    res.json(result);
  } catch (err) {
    console.error('Error /api/football/leagues:', err);
    res.status(500).json({ error: 'No se pudieron cargar las competiciones.' });
  }
});

// All countries / FIFA national teams of the world
app.get('/api/football/countries', async (_req, res) => {
  try {
    const result = await getWorldCountries();
    res.json(result);
  } catch (err) {
    console.error('Error /api/football/countries:', err);
    res.status(500).json({ error: 'No se pudieron cargar los países del mundo.' });
  }
});

// Single league detail + standings + fixtures + top scorers
app.get('/api/football/leagues/:id', async (req, res) => {
  const leagueId = Number(req.params.id);
  if (!Number.isInteger(leagueId) || leagueId <= 0) {
    res.status(400).json({ error: 'ID de competición inválido.' });
    return;
  }

  const seasonParam = typeof req.query.season === 'string' ? Number(req.query.season) : undefined;
  const season = seasonParam && Number.isInteger(seasonParam) && seasonParam >= 2000 ? seasonParam : undefined;

  try {
    const result = await getLeagueDetail(leagueId, season);
    if (!result.data) {
      res.status(404).json({ error: 'Competición no encontrada.' });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error('Error /api/football/leagues/:id:', err);
    res.status(500).json({ error: 'No se pudo cargar la competición.' });
  }
});

// Single match detail
app.get('/api/football/matches/:id', async (req, res) => {
  const matchId = Number(req.params.id);
  if (!Number.isInteger(matchId) || matchId <= 0) {
    res.status(400).json({ error: 'ID de partido inválido.' });
    return;
  }

  try {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const result = await getMatchDetail(matchId);
    if (!result.data) {
      res.status(404).json({ error: 'Partido no encontrado.' });
      return;
    }
    if (result.data.lineups) {
      result.data = await enrichMatchLineups(result.data).catch(() => result.data!);
    }
    res.json(result);
  } catch (err) {
    console.error('Error /api/football/matches/:id:', err);
    res.status(500).json({ error: 'No se pudo cargar el detalle del partido.' });
  }
});

// All world club & national teams with logos
app.get('/api/football/teams', async (_req, res) => {
  try {
    const result = await getAllTeams();
    res.json(result);
  } catch (err) {
    console.error('Error /api/football/teams:', err);
    res.status(500).json({ error: 'No se pudieron cargar los equipos y escudos.' });
  }
});

// Single team detail
app.get('/api/football/teams/:id', async (req, res) => {
  const teamId = Number(req.params.id);
  if (!Number.isInteger(teamId) || teamId <= 0) {
    res.status(400).json({ error: 'ID de equipo inválido.' });
    return;
  }

  try {
    const result = await getTeamDetail(teamId);
    if (!result.data) {
      res.status(404).json({ error: 'Equipo no encontrado.' });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error('Error /api/football/teams/:id:', err);
    res.status(500).json({ error: 'No se pudo cargar la ficha del equipo.' });
  }
});

// Global search
app.get('/api/football/search', async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.slice(0, 80) : '';
  try {
    const result = await searchFootball(q);
    res.json(result);
  } catch (err) {
    console.error('Error /api/football/search:', err);
    res.status(500).json({ error: 'Error al realizar la búsqueda.' });
  }
});

// Football News
app.get('/api/football/news', async (_req, res) => {
  try {
    const result = await getNews();
    res.json(result);
  } catch (err) {
    console.error('Error /api/football/news:', err);
    res.status(500).json({ error: 'No se pudieron cargar las noticias deportivas.' });
  }
});

// Football Transfers & Market Updates
app.get('/api/football/transfers', async (_req, res) => {
  try {
    const result = await getTransfers();
    res.json(result);
  } catch (err) {
    console.error('Error /api/football/transfers:', err);
    res.status(500).json({ error: 'No se pudieron cargar los fichajes y movimientos.' });
  }
});

// World Football Stadiums
app.get('/api/football/stadiums', async (_req, res) => {
  try {
    const result = await getStadiums();
    res.json(result);
  } catch (err) {
    console.error('Error /api/football/stadiums:', err);
    res.status(500).json({ error: 'No se pudieron cargar los estadios.' });
  }
});

// HYMKOORA TV · Authorized Official Football YouTube Videos
app.get('/api/football/videos', async (req, res) => {
  const category = typeof req.query.category === 'string' ? req.query.category.slice(0, 40) : undefined;
  const query = typeof req.query.q === 'string' ? req.query.q.slice(0, 80) : undefined;
  const limitParam = typeof req.query.limit === 'string' ? Number(req.query.limit) : undefined;
  const limit = limitParam && Number.isInteger(limitParam) && limitParam > 0 ? limitParam : undefined;
  try {
    const result = await getFootballVideos({ category, query, limit });
    res.json(result);
  } catch (err) {
    console.error('Error /api/football/videos:', err);
    res.status(500).json({ error: 'No se pudieron cargar los vídeos de fútbol.' });
  }
});

// Global Statistics, Players & Live Score Coverage
app.get('/api/football/stats', async (_req, res) => {
  try {
    const result = await getGlobalStats();
    res.json(result);
  } catch (err) {
    console.error('Error /api/football/stats:', err);
    res.status(500).json({ error: 'No se pudieron cargar las estadísticas globales.' });
  }
});

// HYMKOORA World Football Stats (API-Football v3 + ESPN real fallback)
app.get('/api/football/world-stats', async (req, res) => {
  try {
    const country = typeof req.query.country === 'string' ? req.query.country.trim().slice(0, 60) : undefined;
    const rawLeague = typeof req.query.league === 'string' ? req.query.league.trim() : undefined;
    let leagueId: number | 'all' | undefined;
    if (rawLeague === 'all') {
      leagueId = 'all';
    } else if (rawLeague && /^\d+$/.test(rawLeague)) {
      const parsed = Number.parseInt(rawLeague, 10);
      if (parsed > 0 && parsed <= 10_000_000) leagueId = parsed;
    } else if (rawLeague) {
      res.status(400).json({ error: 'Parámetro de competición inválido.' });
      return;
    }

    const rawSeason = typeof req.query.season === 'string' ? req.query.season.trim() : undefined;
    let season: number | undefined;
    if (rawSeason) {
      if (!/^\d{4}$/.test(rawSeason)) {
        res.status(400).json({ error: 'Parámetro de temporada inválido.' });
        return;
      }
      const parsedSeason = Number.parseInt(rawSeason, 10);
      const maxSeason = new Date().getFullYear() + 1;
      if (parsedSeason < 2015 || parsedSeason > maxSeason) {
        res.status(400).json({ error: 'Temporada fuera de rango permitido.' });
        return;
      }
      season = parsedSeason;
    }

    const search = typeof req.query.search === 'string' ? req.query.search.trim().slice(0, 80) : undefined;

    const result = await getWorldFootballStats({ country, leagueId, season, search });
    res.json(result);
  } catch (err) {
    console.error('Error /api/football/world-stats:', err);
    res.status(500).json({ error: 'No se pudieron cargar las estadísticas mundiales.' });
  }
});

// HYMKOORA ROBOT (Intelligent Football Assistant grounded in real Football API + Gemini)
const handleRobotChat = async (req: express.Request, res: express.Response) => {
  const rawInput =
    typeof req.body?.message === 'string'
      ? req.body.message
      : typeof req.body?.prompt === 'string'
        ? req.body.prompt
        : '';
  const prompt = rawInput.trim();
  const rawHistory = Array.isArray(req.body?.history) ? req.body.history.slice(-8) : [];

  if (!prompt || prompt.length > 2000) {
    res.status(400).json({ error: 'Escribe una consulta válida de hasta 2000 caracteres.' });
    return;
  }

  const history = rawHistory
    .filter(
      (h: { role?: unknown; content?: unknown }) =>
        (h.role === 'user' || h.role === 'assistant') && typeof h.content === 'string',
    )
    .map((h: { role: 'user' | 'assistant'; content: string }) => ({
      role: h.role,
      content: h.content.slice(0, 1200),
    }));

  try {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const result = await runRobotAssistantQuery(prompt, history);
    res.json(result);
  } catch (err) {
    console.error('Error /api/assistant:', err);
    res.status(502).json({
      error: 'No se pudo procesar tu consulta con HYMKOORA ROBOT en este momento.',
    });
  }
};

app.post('/api/assistant', handleRobotChat);
app.post('/api/robot/chat', handleRobotChat);

// HYMkoora Match Sync Robot routes
app.get('/api/robot/status', async (_req, res) => {
  try {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const snap = getRobotSnapshot();
    if (snap.totalSyncRuns === 0) {
      const fresh = await runRobotSync();
      res.json(fresh);
      return;
    }
    res.json(snap);
  } catch (err) {
    console.error('Error /api/robot/status:', err);
    res.status(500).json({ error: 'No se pudo obtener el estado del robot.' });
  }
});

let lastPublicRobotSyncMs = 0;

app.post('/api/robot/sync', async (_req, res) => {
  try {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const now = Date.now();
    if (now - lastPublicRobotSyncMs < 5000) {
      res.json(getRobotSnapshot());
      return;
    }
    lastPublicRobotSyncMs = now;
    const fresh = await runRobotSync();
    res.json(fresh);
  } catch (err) {
    console.error('Error /api/robot/sync:', err);
    recordProviderError('server', {
      endpoint: '/api/robot/sync',
      statusCode: 500,
      message: err instanceof Error ? err.message : 'Error ejecutando robot sync',
    });
    res.status(500).json({ error: 'Error al ejecutar el barrido manual del robot.' });
  }
});

app.post('/api/robot/config', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  const body = req.body ?? {};
  const enabled = typeof body.enabled === 'boolean' ? body.enabled : undefined;
  const intervalSeconds =
    typeof body.intervalSeconds === 'number' && [10, 15, 30, 60, 120, 300].includes(body.intervalSeconds)
      ? body.intervalSeconds
      : undefined;
  const scope = body.scope === 'all' || body.scope === 'top' ? body.scope : undefined;

  try {
    const updated = await updateRobotConfig({
      enabled,
      intervalSeconds,
      scope,
    });
    res.json(updated);
  } catch (err) {
    console.error('Error /api/robot/config:', err);
    recordProviderError('server', {
      endpoint: '/api/robot/config',
      statusCode: 500,
      message: err instanceof Error ? err.message : 'Error configurando robot',
    });
    res.status(500).json({ error: 'No se pudo actualizar la configuración del robot.' });
  }
});

// Admin HYMKOORA PIN authentication (scrypt + HMAC Bearer token, server-side only)
app.get('/api/admin/pin/status', (_req, res) => {
  res.json(getAdminPinStatus());
});

app.post('/api/admin/pin/setup', (req, res) => {
  const body = (req.body ?? {}) as { pin?: unknown };
  const pin = typeof body.pin === 'string' ? body.pin.trim() : '';
  const result = claimOrUpdateAdminPin(pin, req.headers.authorization);
  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  res.json({
    token: result.token,
    expiresAt: result.expiresAt,
    source: result.source,
  });
});

app.post('/api/admin/pin/verify', (req, res) => {
  const body = (req.body ?? {}) as { pin?: unknown };
  const pin = typeof body.pin === 'string' ? body.pin.trim() : '';
  const clientKey = req.ip || req.socket.remoteAddress || 'unknown';
  const result = verifyAdminPinAttempt(pin, clientKey);
  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  res.json({
    token: result.token,
    expiresAt: result.expiresAt,
    source: result.source,
  });
});

app.get('/api/admin/pin/session', (req, res) => {
  const verified = verifyAdminBearerHeader(req.headers.authorization);
  res.json({ valid: verified.valid, expiresAt: verified.expiresAt });
});

app.post('/api/admin/pin/logout', (req, res) => {
  revokeAdminBearerHeader(req.headers.authorization);
  res.json({ ok: true });
});

function requireAdminBearer(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction,
) {
  const verified = verifyAdminBearerHeader(req.headers.authorization);
  if (!verified.valid) {
    res.status(401).json({ error: 'Sesión de administrador requerida o caducada.' });
    return;
  }
  next();
}

app.get('/api/admin/diagnostics', requireAdminBearer, (_req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  const apiCfg = getApiConfig();
  const pinStatus = getAdminPinStatus();
  const pushInfo = getPublicVapidInfo();
  const robot = getRobotSnapshot();
  const mem = process.memoryUsage();
  const diagnostics = getDiagnosticsSnapshot();
  const cacheStats = getFootballCacheStats();

  let dbStats = { storedMatches: 0, storedStandings: 0, lastSavedAt: null as string | null };
  try {
    dbStats = getDbStatsOverview();
  } catch {
    // non-fatal
  }

  res.json({
    generatedAt: new Date().toISOString(),
    server: {
      uptimeSeconds: Math.round(process.uptime()),
      nodeVersion: process.version,
      rssMb: Math.round((mem.rss / 1024 / 1024) * 10) / 10,
      heapUsedMb: Math.round((mem.heapUsed / 1024 / 1024) * 10) / 10,
      env: process.env.NODE_ENV || 'development',
    },
    integrations: {
      apiFootballConfigured: apiCfg.isConfigured,
      apiFootballBaseUrl: apiCfg.baseUrl,
      adminPinConfigured: pinStatus.configured,
      adminPinSource: pinStatus.source,
      vapidConfigured: Boolean(pushInfo.vapidPublicKey),
      fcmConfigured: pushInfo.fcmConfigured,
      pushSubscribers: pushInfo.totalSubscribers,
      emailServiceConfigured: isEmailVerificationServiceConfigured(),
    },
    cache: cacheStats,
    database: dbStats,
    robot: {
      enabled: robot.enabled,
      intervalSeconds: robot.intervalSeconds,
      scope: robot.scope,
      status: robot.status,
      source: robot.source,
      lastSyncAt: robot.lastSyncAt,
      nextSyncAt: robot.nextSyncAt,
      totalSyncRuns: robot.totalSyncRuns,
      lastError: robot.lastError,
      stats: robot.stats,
    },
    diagnostics,
  });
});

app.post('/api/admin/cache/clear', requireAdminBearer, (_req, res) => {
  const clearedEntries = clearFootballCaches();
  res.json({
    ok: true,
    clearedEntries,
    cache: getFootballCacheStats(),
  });
});

app.post('/api/admin/diagnostics/clear', requireAdminBearer, (_req, res) => {
  const clearedErrors = clearServerDiagnostics();
  res.json({ ok: true, clearedErrors });
});

app.post('/api/admin/robot/sync', requireAdminBearer, async (_req, res) => {
  try {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    lastPublicRobotSyncMs = Date.now();
    const fresh = await runRobotSync();
    res.json(fresh);
  } catch (err) {
    recordProviderError('server', {
      endpoint: '/api/admin/robot/sync',
      statusCode: 500,
      message: err instanceof Error ? err.message : 'Error ejecutando sync admin',
    });
    res.status(500).json({ error: 'Error al sincronizar el robot.' });
  }
});

app.post('/api/admin/robot/config', requireAdminBearer, async (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  const body = req.body ?? {};
  const enabled = typeof body.enabled === 'boolean' ? body.enabled : undefined;
  const intervalSeconds =
    typeof body.intervalSeconds === 'number' && [10, 15, 30, 60, 120, 300].includes(body.intervalSeconds)
      ? body.intervalSeconds
      : undefined;
  const scope = body.scope === 'all' || body.scope === 'top' ? body.scope : undefined;
  try {
    const updated = await updateRobotConfig({ enabled, intervalSeconds, scope });
    res.json(updated);
  } catch (err) {
    recordProviderError('server', {
      endpoint: '/api/admin/robot/config',
      statusCode: 500,
      message: err instanceof Error ? err.message : 'Error configurando robot',
    });
    res.status(500).json({ error: 'No se pudo actualizar la configuración del robot.' });
  }
});

// Standings & Players direct aliases (prevent SPA HTML fallback on REST probes)
app.get('/api/football/standings', async (req, res) => {
  const leagueParam = typeof req.query.league === 'string' ? Number(req.query.league) : 140;
  const leagueId = Number.isInteger(leagueParam) && leagueParam > 0 ? leagueParam : 140;
  const seasonParam = typeof req.query.season === 'string' ? Number(req.query.season) : undefined;
  const season = seasonParam && Number.isInteger(seasonParam) && seasonParam >= 2000 ? seasonParam : undefined;
  try {
    const result = await getLeagueDetail(leagueId, season);
    if (!result.data) {
      res.status(404).json({ error: 'Clasificación no encontrada.' });
      return;
    }
    res.json({
      source: result.source,
      notice: result.notice,
      updatedAt: result.updatedAt,
      data: {
        league: result.data.league,
        standings: result.data.standings,
        standingGroups: result.data.standingGroups,
      },
    });
  } catch (err) {
    console.error('Error /api/football/standings:', err);
    res.status(500).json({ error: 'No se pudo cargar la clasificación.' });
  }
});

app.get('/api/football/players', async (req, res) => {
  const leagueParam = typeof req.query.league === 'string' ? Number(req.query.league) : undefined;
  const leagueId = leagueParam && Number.isInteger(leagueParam) && leagueParam > 0 ? leagueParam : undefined;
  const seasonParam = typeof req.query.season === 'string' ? Number(req.query.season) : undefined;
  const season = seasonParam && Number.isInteger(seasonParam) && seasonParam >= 2000 ? seasonParam : undefined;
  try {
    if (leagueId) {
      const result = await getLeagueDetail(leagueId, season);
      if (!result.data) {
        res.status(404).json({ error: 'Jugadores no encontrados para esta competición.' });
        return;
      }
      res.json({
        source: result.source,
        notice: result.notice,
        updatedAt: result.updatedAt,
        data: {
          league: result.data.league,
          topScorers: result.data.topScorers,
        },
      });
      return;
    }
    const globalRes = await getGlobalStats();
    res.json({
      source: globalRes.source,
      notice: globalRes.notice,
      updatedAt: globalRes.updatedAt,
      data: {
        topScorers: globalRes.data.topScorers,
        topAssists: globalRes.data.topAssists,
      },
    });
  } catch (err) {
    console.error('Error /api/football/players:', err);
    res.status(500).json({ error: 'No se pudieron cargar los datos de jugadores.' });
  }
});

app.get('/api/football/squad', async (req, res) => {
  const teamParam = typeof req.query.team === 'string' ? Number(req.query.team) : NaN;
  if (!Number.isInteger(teamParam) || teamParam <= 0) {
    res.status(400).json({ error: 'Identificador de equipo no válido.' });
    return;
  }
  const seasonParam = typeof req.query.season === 'string' ? Number(req.query.season) : undefined;
  const season =
    seasonParam && Number.isInteger(seasonParam) && seasonParam >= 2018 ? seasonParam : undefined;
  try {
    const result = await getTeamSquad(teamParam, season);
    if (!result.data) {
      res.status(404).json({ error: 'Plantilla no disponible para este equipo o temporada.' });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error('Error /api/football/squad:', err);
    res.status(500).json({ error: 'No se pudo cargar la plantilla del equipo.' });
  }
});

app.get('/api/football/players/directory', async (req, res) => {
  const leagueRaw = typeof req.query.league === 'string' ? req.query.league : undefined;
  const leagueNum = leagueRaw && leagueRaw !== 'all' ? Number(leagueRaw) : NaN;
  const leagueId: number | 'all' =
    Number.isInteger(leagueNum) && leagueNum > 0 ? leagueNum : 'all';

  const teamRaw = typeof req.query.team === 'string' ? Number(req.query.team) : undefined;
  const teamId = teamRaw && Number.isInteger(teamRaw) && teamRaw > 0 ? teamRaw : undefined;

  const seasonRaw = typeof req.query.season === 'string' ? Number(req.query.season) : undefined;
  const season =
    seasonRaw && Number.isInteger(seasonRaw) && seasonRaw >= 2018 ? seasonRaw : undefined;

  const position = typeof req.query.position === 'string' ? req.query.position.slice(0, 40) : undefined;
  const country = typeof req.query.country === 'string' ? req.query.country.slice(0, 60) : undefined;
  const search = typeof req.query.search === 'string' ? req.query.search.slice(0, 80) : undefined;

  try {
    const result = await getPlayersDirectory({
      leagueId,
      teamId,
      season,
      position,
      country,
      search,
    });
    res.json(result);
  } catch (err) {
    console.error('Error /api/football/players/directory:', err);
    res.status(500).json({ error: 'No se pudo cargar el directorio de jugadores.' });
  }
});

app.get('/api/football/player/:id', async (req, res) => {
  const playerId = Number(req.params.id);
  if (!Number.isInteger(playerId) || playerId <= 0) {
    res.status(400).json({ error: 'Identificador de jugador no válido.' });
    return;
  }
  const teamRaw = typeof req.query.team === 'string' ? Number(req.query.team) : undefined;
  const teamId = teamRaw && Number.isInteger(teamRaw) && teamRaw > 0 ? teamRaw : undefined;

  const leagueRaw = typeof req.query.league === 'string' ? Number(req.query.league) : undefined;
  const leagueId =
    leagueRaw && Number.isInteger(leagueRaw) && leagueRaw > 0 ? leagueRaw : undefined;

  const seasonRaw = typeof req.query.season === 'string' ? Number(req.query.season) : undefined;
  const season =
    seasonRaw && Number.isInteger(seasonRaw) && seasonRaw >= 2018 ? seasonRaw : undefined;

  try {
    const result = await getPlayerProfile({ playerId, teamId, leagueId, season });
    if (!result.data) {
      res.status(404).json({ error: 'Ficha de jugador no encontrada.' });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error('Error /api/football/player/:id:', err);
    res.status(500).json({ error: 'No se pudo cargar la ficha del jugador.' });
  }
});

// Confirmed & Probable Lineups Directory (HYMKOORA ALINEACIONES)
app.get('/api/football/lineups', async (req, res) => {
  const leagueRaw = typeof req.query.league === 'string' ? req.query.league : undefined;
  const leagueNum = leagueRaw && leagueRaw !== 'all' ? Number(leagueRaw) : NaN;
  const leagueId: number | 'all' =
    Number.isInteger(leagueNum) && leagueNum > 0 ? leagueNum : 'all';

  const status = typeof req.query.status === 'string' ? req.query.status.slice(0, 20) : undefined;
  const search = typeof req.query.search === 'string' ? req.query.search.slice(0, 80) : undefined;
  const selectedRaw = typeof req.query.selected === 'string' ? Number(req.query.selected) : undefined;
  const selectedId =
    selectedRaw && Number.isInteger(selectedRaw) && selectedRaw > 0 ? selectedRaw : undefined;
  const bypassCache = req.query.refresh === 'true';

  try {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const result = await getLineupsDirectory({
      leagueId,
      status,
      search,
      selectedId,
      bypassCache,
    });
    res.json(result);
  } catch (err) {
    console.error('Error /api/football/lineups:', err);
    res.status(500).json({ error: 'No se pudieron cargar las alineaciones de los partidos.' });
  }
});

app.get('/api/football/lineups/:id', async (req, res) => {
  const matchId = Number(req.params.id);
  if (!Number.isInteger(matchId) || matchId <= 0) {
    res.status(400).json({ error: 'Identificador de partido no válido.' });
    return;
  }
  const bypassCache = req.query.refresh === 'true';

  try {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const item = await resolveMatchLineupDetail(matchId, { enrichPhotos: true, bypassCache });
    if (!item) {
      res.status(404).json({ error: 'Partido o alineación no encontrada.' });
      return;
    }
    res.json({
      source: 'espn',
      updatedAt: new Date().toISOString(),
      data: item,
    });
  } catch (err) {
    console.error('Error /api/football/lineups/:id:', err);
    res.status(500).json({ error: 'No se pudo cargar la alineación del partido.' });
  }
});

// Mobile Push / FCM & Web Push subscription routes
app.get('/api/push/public-key', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.json(getPublicVapidInfo());
});

app.post('/api/push/subscribe', (req, res) => {
  const body = (req.body ?? {}) as {
    subscription?: unknown;
    fcmToken?: unknown;
    platform?: unknown;
    favoriteTeamIds?: unknown;
    favoriteLeagueIds?: unknown;
    favoriteMatchIds?: unknown;
    favoritePlayerIds?: unknown;
    favoritePlayerNames?: unknown;
    prefs?: unknown;
  };
  const validSub = validatePushSubscription(body.subscription);
  if (!validSub) {
    res.status(400).json({ error: 'Suscripción Push inválida.' });
    return;
  }
  const result = upsertPushSubscription({
    subscription: validSub,
    fcmToken: typeof body.fcmToken === 'string' ? body.fcmToken : undefined,
    platform: typeof body.platform === 'string' ? body.platform : undefined,
    favoriteTeamIds: body.favoriteTeamIds,
    favoriteLeagueIds: body.favoriteLeagueIds,
    favoriteMatchIds: body.favoriteMatchIds,
    favoritePlayerIds: body.favoritePlayerIds,
    favoritePlayerNames: body.favoritePlayerNames,
    prefs: body.prefs,
  });
  res.json({ ok: true, subscriptionId: result.subscriptionId });
});

app.post('/api/push/preferences', (req, res) => {
  const body = (req.body ?? {}) as {
    endpoint?: unknown;
    fcmToken?: unknown;
    favoriteTeamIds?: unknown;
    favoriteLeagueIds?: unknown;
    favoriteMatchIds?: unknown;
    favoritePlayerIds?: unknown;
    favoritePlayerNames?: unknown;
    prefs?: unknown;
  };
  if (!isValidPushEndpoint(body.endpoint)) {
    res.status(400).json({ error: 'Endpoint Push inválido.' });
    return;
  }
  const updated = updatePushSubscriberPreferences({
    endpoint: body.endpoint,
    fcmToken: typeof body.fcmToken === 'string' ? body.fcmToken : undefined,
    favoriteTeamIds: body.favoriteTeamIds,
    favoriteLeagueIds: body.favoriteLeagueIds,
    favoriteMatchIds: body.favoriteMatchIds,
    favoritePlayerIds: body.favoritePlayerIds,
    favoritePlayerNames: body.favoritePlayerNames,
    prefs: body.prefs,
  });
  res.json({ ok: updated });
});

app.post('/api/push/unsubscribe', (req, res) => {
  const body = (req.body ?? {}) as { endpoint?: unknown };
  if (!isValidPushEndpoint(body.endpoint)) {
    res.status(400).json({ error: 'Endpoint Push inválido.' });
    return;
  }
  const removed = removePushSubscription(body.endpoint);
  res.json({ ok: true, removed });
});

app.post('/api/push/test', async (req, res) => {
  const body = (req.body ?? {}) as { endpoint?: unknown; kind?: unknown; matchId?: unknown };
  if (!isValidPushEndpoint(body.endpoint)) {
    res.status(400).json({ error: 'Activa las notificaciones Push en este dispositivo antes de probar.' });
    return;
  }
  const allowedKinds = new Set<ServerAlertKind>([
    'pre_match_15',
    'kickoff',
    'minute_update',
    'halftime',
    'second_half',
    'goal',
    'var_disallowed',
    'yellow_card',
    'red_card',
    'extra_time',
    'penalties',
    'postponed_delayed',
    'fulltime',
  ]);
  const kind: ServerAlertKind =
    typeof body.kind === 'string' && allowedKinds.has(body.kind as ServerAlertKind)
      ? (body.kind as ServerAlertKind)
      : 'goal';

  const snap = getRobotSnapshot();
  const requestedId = typeof body.matchId === 'number' ? body.matchId : undefined;
  const sampleMatch =
    (requestedId ? snap.matches.find((m) => m.id === requestedId) : undefined) ??
    snap.matches.find((m) => ['LIVE', '1H', 'HT', '2H', 'ET', 'P'].includes(m.statusShort)) ??
    snap.matches[0];

  const result = await sendTestPushToEndpoint({
    endpoint: body.endpoint,
    kind,
    match: sampleMatch,
  });
  if (!result.ok) {
    res.status(400).json({ error: result.error || 'No se pudo enviar la prueba Push.' });
    return;
  }
  res.json({ ok: true });
});

// Email 6-digit verification routes (Gmail, Outlook, Hotmail, etc.)
app.get('/api/auth/verification/status', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.json(getEmailVerificationStatusPayload());
});

app.post('/api/auth/verification/send', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  const body = (req.body ?? {}) as { email?: unknown; fullName?: unknown; username?: unknown };
  const clientKey = req.ip || req.socket.remoteAddress || 'unknown';
  const result = await sendEmailVerificationCode({
    email: body.email,
    fullName: body.fullName,
    username: body.username,
    clientKey,
  });
  if (!result.ok) {
    res.status(result.status).json({
      error: result.error,
      ...(typeof result.retryAfterSec === 'number' ? { retryAfterSec: result.retryAfterSec } : {}),
    });
    return;
  }
  res.json(result);
});

app.post('/api/auth/verification/verify', (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  const body = (req.body ?? {}) as { email?: unknown; code?: unknown };
  const result = verifyEmailVerificationCode({
    email: body.email,
    code: body.code,
  });
  if (!result.ok) {
    res.status(result.status).json({
      error: result.error,
      ...(typeof result.remainingAttempts === 'number'
        ? { remainingAttempts: result.remainingAttempts }
        : {}),
      ...(result.expired ? { expired: true } : {}),
    });
    return;
  }
  res.json(result);
});

// Return JSON 404 for any unknown /api/* route instead of falling through to SPA HTML
app.all('/api/*', (_req, res) => {
  res.status(404).json({ error: 'Ruta API no encontrada.' });
});

// Sanitized JSON error handler so unhandled errors never leak stack traces
app.use((err: unknown, req: express.Request, res: express.Response, _next: express.NextFunction) => {
  const status =
    typeof (err as { status?: unknown })?.status === 'number'
      ? ((err as { status: number }).status)
      : 500;
  const message = err instanceof Error ? err.message : 'Error interno del servidor';
  recordProviderError('server', {
    endpoint: req.path || '/api',
    statusCode: status,
    message,
  });
  if (res.headersSent) return;
  if (req.path.startsWith('/api')) {
    res.status(status).json({
      error: status >= 500 ? 'Error interno del servidor.' : 'Solicitud no válida.',
    });
    return;
  }
  res.status(status).send('Error interno del servidor.');
});

async function startServer() {
  const port = Number(process.env.PORT) || 3000;
  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      plugins: disableHmr
        ? [
            {
              name: 'hymkoora-disable-hmr-ws',
              enforce: 'post',
              transform(code, id) {
                if (id.includes('vite/dist/client/client.mjs')) {
                  return code
                    .replace(
                      'transport.connect(createHMRHandler(handleMessage));',
                      '/* HMR disabled */',
                    )
                    .replace(
                      'else throw new SendBeforeConnectError("send was called before connect");',
                      'else return;',
                    );
                }
              },
            },
          ]
        : [],
      server: {
        middlewareMode: true,
        hmr: disableHmr ? false : { server: httpServer },
        ws: disableHmr ? false : { server: httpServer },
        watch: disableHmr ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(port, '0.0.0.0', () => {
    startRobotScheduler();
    // Warm fixtures, global teams & world stats caches in background so lineups & HYMKOORA ROBOT respond fast
    const madridToday = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Madrid' });
    const yDt = new Date(`${madridToday}T12:00:00`);
    yDt.setDate(yDt.getDate() - 1);
    const madridYesterday = `${yDt.getFullYear()}-${String(yDt.getMonth() + 1).padStart(2, '0')}-${String(yDt.getDate()).padStart(2, '0')}`;
    const tDt = new Date(`${madridToday}T12:00:00`);
    tDt.setDate(tDt.getDate() + 1);
    const madridTomorrow = `${tDt.getFullYear()}-${String(tDt.getMonth() + 1).padStart(2, '0')}-${String(tDt.getDate()).padStart(2, '0')}`;
    getFixtures({ date: madridToday }).catch(() => {});
    getFixtures({ date: madridYesterday }).catch(() => {});
    getFixtures({ date: madridTomorrow }).catch(() => {});
    getAllTeams().catch(() => {});
    getWorldFootballStats({}).catch(() => {});
    console.log(`HYMkoora server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start HYMkoora server:', err);
  process.exit(1);
});
