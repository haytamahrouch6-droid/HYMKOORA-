import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import * as webPush from 'web-push';
import type { Match, MatchEvent, NotificationPreferences, PushSubscriptionPayload } from '../src/types/football.ts';

export type ServerAlertKind =
  | 'pre_match_15'
  | 'kickoff'
  | 'minute_update'
  | 'halftime'
  | 'second_half'
  | 'goal'
  | 'var_disallowed'
  | 'yellow_card'
  | 'red_card'
  | 'extra_time'
  | 'penalties'
  | 'postponed_delayed'
  | 'fulltime';

interface StoredSubscription {
  id: string;
  subscription: PushSubscriptionPayload;
  fcmToken?: string;
  platform: 'android' | 'ios' | 'desktop' | 'other';
  favoriteTeamIds: number[];
  favoriteLeagueIds: number[];
  favoriteMatchIds: number[];
  favoritePlayerIds: number[];
  favoritePlayerNames: string[];
  prefs: NotificationPreferences;
  updatedAt: string;
}

interface MatchAlertSnapshot {
  homeScore: number | null;
  awayScore: number | null;
  statusShort: string;
  goalEventIds: string[];
  yellowCardEventIds: string[];
  redCardEventIds: string[];
  varEventIds: string[];
  lastMilestoneMinute: number;
}

interface VapidKeysFile {
  publicKey: string;
  privateKey: string;
  subject: string;
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const VAPID_FILE = path.join(DATA_DIR, 'vapid.json');
const SUBS_FILE = path.join(DATA_DIR, 'push-subscriptions.json');

const LIVE_STATUSES = new Set(['LIVE', '1H', 'HT', '2H', 'ET', 'P']);
const FINISHED_STATUSES = new Set(['FT', 'AET', 'PEN']);

const subscriptionsById = new Map<string, StoredSubscription>();
const previousSnapshots = new Map<number, MatchAlertSnapshot>();
const sentAlertKeys = new Set<string>();

let vapidConfig: VapidKeysFile | null = null;
let initialized = false;

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  }
}

function hashEndpoint(endpoint: string): string {
  return crypto.createHash('sha256').update(endpoint).digest('hex').slice(0, 32);
}

function isPrivateOrLoopbackHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (lower === 'localhost' || lower.endsWith('.local') || lower === '::1') return true;
  if (/^127\./.test(lower) || /^10\./.test(lower) || /^192\.168\./.test(lower)) return true;
  if (/^169\.254\./.test(lower)) return true;
  const m172 = lower.match(/^172\.(\d+)\./);
  if (m172) {
    const second = Number(m172[1]);
    if (second >= 16 && second <= 31) return true;
  }
  return false;
}

export function isValidPushEndpoint(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 1024) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    if (isPrivateOrLoopbackHost(parsed.hostname)) return false;
    return true;
  } catch {
    return false;
  }
}

export function validatePushSubscription(raw: unknown): PushSubscriptionPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as {
    endpoint?: unknown;
    expirationTime?: unknown;
    keys?: { p256dh?: unknown; auth?: unknown };
  };
  if (!isValidPushEndpoint(obj.endpoint)) return null;
  const p256dh = typeof obj.keys?.p256dh === 'string' ? obj.keys.p256dh.trim() : '';
  const auth = typeof obj.keys?.auth === 'string' ? obj.keys.auth.trim() : '';
  if (!p256dh || p256dh.length > 256 || !/^[A-Za-z0-9\-_=]+$/.test(p256dh)) return null;
  if (!auth || auth.length > 128 || !/^[A-Za-z0-9\-_=]+$/.test(auth)) return null;

  return {
    endpoint: obj.endpoint.trim(),
    expirationTime: typeof obj.expirationTime === 'number' ? obj.expirationTime : null,
    keys: { p256dh, auth },
  };
}

function sanitizeIntArray(raw: unknown, maxLen: number): number[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<number>();
  const out: number[] = [];
  for (const item of raw) {
    if (typeof item === 'number' && Number.isInteger(item) && item > 0 && !seen.has(item)) {
      seen.add(item);
      out.push(item);
      if (out.length >= maxLen) break;
    }
  }
  return out;
}

function sanitizeStringArray(raw: unknown, maxLen: number, maxItemLen: number): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item === 'string') {
      const trimmed = item.trim().slice(0, maxItemLen);
      const key = normalizePersonName(trimmed);
      if (trimmed.length >= 1 && !seen.has(key)) {
        seen.add(key);
        out.push(trimmed);
        if (out.length >= maxLen) break;
      }
    }
  }
  return out;
}

function normalizePersonName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function sanitizePrefs(raw: unknown): NotificationPreferences {
  const src = (raw && typeof raw === 'object' ? raw : {}) as Partial<NotificationPreferences>;
  return {
    preMatch15: typeof src.preMatch15 === 'boolean' ? src.preMatch15 : true,
    kickoff: typeof src.kickoff === 'boolean' ? src.kickoff : true,
    goals: typeof src.goals === 'boolean' ? src.goals : true,
    varAlerts: typeof src.varAlerts === 'boolean' ? src.varAlerts : true,
    halftime: typeof src.halftime === 'boolean' ? src.halftime : true,
    secondHalf: typeof src.secondHalf === 'boolean' ? src.secondHalf : true,
    yellowCards: typeof src.yellowCards === 'boolean' ? src.yellowCards : true,
    redCards: typeof src.redCards === 'boolean' ? src.redCards : true,
    postponedAlerts: typeof src.postponedAlerts === 'boolean' ? src.postponedAlerts : true,
    minuteUpdates: typeof src.minuteUpdates === 'boolean' ? src.minuteUpdates : false,
    important: typeof src.important === 'boolean' ? src.important : true,
    fulltime: typeof src.fulltime === 'boolean' ? src.fulltime : true,
    leagueAlerts: typeof src.leagueAlerts === 'boolean' ? src.leagueAlerts : true,
    sound: typeof src.sound === 'boolean' ? src.sound : true,
    push: typeof src.push === 'boolean' ? src.push : true,
  };
}

function normalizeVapidSubject(raw: string | undefined): string {
  const fallback = 'mailto:hymkoora@gmail.com';
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return fallback;
  const candidate =
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed) ? `mailto:${trimmed}` : trimmed;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'mailto:' || parsed.protocol === 'https:') {
      return candidate;
    }
  } catch {
    // invalid URL such as plain brand name "HYMkoora" -> fall back safely
  }
  return fallback;
}

function initPushService() {
  if (initialized) return;
  initialized = true;

  try {
    ensureDataDir();

    const envPub = (process.env.VAPID_PUBLIC_KEY ?? '').trim();
    const envPriv = (process.env.VAPID_PRIVATE_KEY ?? '').trim();
    const envSubject = normalizeVapidSubject(process.env.VAPID_SUBJECT);

    if (envPub && envPriv) {
      vapidConfig = { publicKey: envPub, privateKey: envPriv, subject: envSubject };
    } else if (fs.existsSync(VAPID_FILE)) {
      const raw = JSON.parse(fs.readFileSync(VAPID_FILE, 'utf-8')) as Partial<VapidKeysFile>;
      if (raw.publicKey && raw.privateKey) {
        const normalizedSubject = normalizeVapidSubject(raw.subject || envSubject);
        vapidConfig = {
          publicKey: raw.publicKey,
          privateKey: raw.privateKey,
          subject: normalizedSubject,
        };
        if (raw.subject !== normalizedSubject) {
          fs.writeFileSync(VAPID_FILE, JSON.stringify(vapidConfig, null, 2), { mode: 0o600 });
        }
      }
    }

    if (!vapidConfig) {
      const generated = webPush.generateVAPIDKeys();
      vapidConfig = {
        publicKey: generated.publicKey,
        privateKey: generated.privateKey,
        subject: envSubject,
      };
      fs.writeFileSync(VAPID_FILE, JSON.stringify(vapidConfig, null, 2), { mode: 0o600 });
    }

    try {
      webPush.setVapidDetails(vapidConfig.subject, vapidConfig.publicKey, vapidConfig.privateKey);
    } catch {
      const regenerated = webPush.generateVAPIDKeys();
      vapidConfig = {
        publicKey: regenerated.publicKey,
        privateKey: regenerated.privateKey,
        subject: 'mailto:hymkoora@gmail.com',
      };
      fs.writeFileSync(VAPID_FILE, JSON.stringify(vapidConfig, null, 2), { mode: 0o600 });
      webPush.setVapidDetails(vapidConfig.subject, vapidConfig.publicKey, vapidConfig.privateKey);
    }

    if (fs.existsSync(SUBS_FILE)) {
      const rawList = JSON.parse(fs.readFileSync(SUBS_FILE, 'utf-8')) as StoredSubscription[];
      if (Array.isArray(rawList)) {
        for (const item of rawList) {
          if (item?.id && validatePushSubscription(item.subscription)) {
            subscriptionsById.set(item.id, {
              ...item,
              favoriteTeamIds: sanitizeIntArray(item.favoriteTeamIds, 150),
              favoriteLeagueIds: sanitizeIntArray(item.favoriteLeagueIds, 100),
              favoriteMatchIds: sanitizeIntArray(item.favoriteMatchIds, 150),
              favoritePlayerIds: sanitizeIntArray(item.favoritePlayerIds, 150),
              favoritePlayerNames: sanitizeStringArray(item.favoritePlayerNames, 150, 80),
              prefs: sanitizePrefs(item.prefs),
            });
          }
        }
      }
    }
  } catch (err) {
    console.error('Error inicializando pushService:', err);
  }
}

function persistSubscriptionsToDisk() {
  try {
    ensureDataDir();
    const list = Array.from(subscriptionsById.values());
    fs.writeFileSync(SUBS_FILE, JSON.stringify(list, null, 2), { mode: 0o600 });
  } catch {
    // ignore non-fatal disk persistence errors
  }
}

export function getPublicVapidInfo() {
  initPushService();
  return {
    vapidPublicKey: vapidConfig?.publicKey ?? '',
    fcmConfigured: Boolean((process.env.VITE_FIREBASE_VAPID_KEY ?? '').trim()),
    totalSubscribers: subscriptionsById.size,
  };
}

export function upsertPushSubscription(params: {
  subscription: PushSubscriptionPayload;
  fcmToken?: string;
  platform?: string;
  favoriteTeamIds?: unknown;
  favoriteLeagueIds?: unknown;
  favoriteMatchIds?: unknown;
  favoritePlayerIds?: unknown;
  favoritePlayerNames?: unknown;
  prefs?: unknown;
}): { subscriptionId: string } {
  initPushService();
  const id = hashEndpoint(params.subscription.endpoint);
  const safePlatform: StoredSubscription['platform'] =
    params.platform === 'android' || params.platform === 'ios' || params.platform === 'desktop'
      ? params.platform
      : 'other';

  const record: StoredSubscription = {
    id,
    subscription: params.subscription,
    fcmToken: typeof params.fcmToken === 'string' && params.fcmToken.length <= 512 ? params.fcmToken.trim() : undefined,
    platform: safePlatform,
    favoriteTeamIds: sanitizeIntArray(params.favoriteTeamIds, 150),
    favoriteLeagueIds: sanitizeIntArray(params.favoriteLeagueIds, 100),
    favoriteMatchIds: sanitizeIntArray(params.favoriteMatchIds, 150),
    favoritePlayerIds: sanitizeIntArray(params.favoritePlayerIds, 150),
    favoritePlayerNames: sanitizeStringArray(params.favoritePlayerNames, 150, 80),
    prefs: sanitizePrefs(params.prefs),
    updatedAt: new Date().toISOString(),
  };

  subscriptionsById.set(id, record);
  persistSubscriptionsToDisk();
  return { subscriptionId: id };
}

export function updatePushSubscriberPreferences(params: {
  endpoint: string;
  fcmToken?: string;
  favoriteTeamIds?: unknown;
  favoriteLeagueIds?: unknown;
  favoriteMatchIds?: unknown;
  favoritePlayerIds?: unknown;
  favoritePlayerNames?: unknown;
  prefs?: unknown;
}): boolean {
  initPushService();
  const id = hashEndpoint(params.endpoint);
  const existing = subscriptionsById.get(id);
  if (!existing) return false;

  existing.favoriteTeamIds = sanitizeIntArray(params.favoriteTeamIds, 150);
  existing.favoriteLeagueIds = sanitizeIntArray(params.favoriteLeagueIds, 100);
  existing.favoriteMatchIds = sanitizeIntArray(params.favoriteMatchIds, 150);
  if (params.favoritePlayerIds !== undefined) {
    existing.favoritePlayerIds = sanitizeIntArray(params.favoritePlayerIds, 150);
  }
  if (params.favoritePlayerNames !== undefined) {
    existing.favoritePlayerNames = sanitizeStringArray(params.favoritePlayerNames, 150, 80);
  }
  existing.prefs = sanitizePrefs(params.prefs);
  if (typeof params.fcmToken === 'string' && params.fcmToken.length <= 512) {
    existing.fcmToken = params.fcmToken.trim();
  }
  existing.updatedAt = new Date().toISOString();
  subscriptionsById.set(id, existing);
  persistSubscriptionsToDisk();
  return true;
}

export function removePushSubscription(endpoint: string): boolean {
  initPushService();
  const id = hashEndpoint(endpoint);
  const deleted = subscriptionsById.delete(id);
  if (deleted) persistSubscriptionsToDisk();
  return deleted;
}

function isRedCardEvent(ev: MatchEvent): boolean {
  return (
    ev.type === 'Card' &&
    (ev.cardKind === 'red' ||
      ev.cardKind === 'second_yellow' ||
      /red|roja|second yellow|segunda amarilla|doble amarilla/i.test(ev.detail))
  );
}

function isSecondYellowEvent(ev: MatchEvent): boolean {
  return (
    ev.type === 'Card' &&
    (ev.cardKind === 'second_yellow' ||
      /second yellow|segunda amarilla|doble amarilla/i.test(ev.detail))
  );
}

function isYellowCardEvent(ev: MatchEvent): boolean {
  return ev.type === 'Card' && !isRedCardEvent(ev) && /yellow|amarilla|card/i.test(ev.detail);
}

function isVarDisallowedEvent(ev: MatchEvent): boolean {
  return ev.type === 'Var' && /anulado|disallowed|cancel|no goal/i.test(ev.detail);
}

function formatGoalTypeSuffix(goalType?: MatchEvent['goalType']): string {
  switch (goalType) {
    case 'penalti':
      return ' (penalti)';
    case 'cabeza':
      return ' (cabeza)';
    case 'falta':
      return ' (falta)';
    case 'autogol':
      return ' (autogol)';
    case 'jugada':
      return ' (jugada)';
    default:
      return '';
  }
}

function formatMinuteText(minute?: number | null, extra?: number | null): string {
  if (!minute || minute <= 0) return '';
  return extra && extra > 0 ? `${minute}+${extra}'` : `${minute}'`;
}

function formatFulltimeDigest(match: Match): { scorersText: string; cardsText: string } {
  const events = match.events ?? [];
  const goals = events.filter((e) => e.type === 'Goal');
  const yellows = events.filter(isYellowCardEvent);
  const reds = events.filter(isRedCardEvent);

  const scorersText =
    goals.length > 0
      ? `⚽ Goles: ${goals
          .map((g) => `${g.player} ${formatMinuteText(g.minute, g.extraMinute) || ''}`.trim())
          .join(', ')}`
      : 'Sin goles registrados';

  const cardParts: string[] = [];
  if (reds.length > 0) {
    cardParts.push(
      `🟥 ${reds.map((c) => `${c.player} ${formatMinuteText(c.minute, c.extraMinute)}`.trim()).join(', ')}`,
    );
  }
  if (yellows.length > 0) {
    cardParts.push(
      `🟨 ${yellows
        .slice(0, 6)
        .map((c) => `${c.player} ${formatMinuteText(c.minute, c.extraMinute)}`.trim())
        .join(', ')}${yellows.length > 6 ? ` (+${yellows.length - 6})` : ''}`,
    );
  }
  const cardsText = cardParts.length > 0 ? cardParts.join(' · ') : 'Sin tarjetas';
  return { scorersText, cardsText };
}

interface OutgoingPushAlert {
  kind: ServerAlertKind;
  match: Match;
  title: string;
  body: string;
  tag: string;
  icon: string;
  image?: string;
  playerNames?: string[];
  isSecondYellow?: boolean;
}

function buildPrefEnabledForKind(prefs: NotificationPreferences, kind: ServerAlertKind): boolean {
  if (!prefs.push) return false;
  switch (kind) {
    case 'pre_match_15':
      return prefs.preMatch15;
    case 'kickoff':
      return prefs.kickoff;
    case 'minute_update':
      return prefs.minuteUpdates;
    case 'halftime':
      return prefs.halftime;
    case 'second_half':
      return prefs.secondHalf;
    case 'goal':
      return prefs.goals;
    case 'var_disallowed':
      return prefs.varAlerts;
    case 'yellow_card':
      return prefs.yellowCards;
    case 'red_card':
      return prefs.redCards;
    case 'extra_time':
    case 'penalties':
      return prefs.important;
    case 'postponed_delayed':
      return prefs.postponedAlerts;
    case 'fulltime':
      return prefs.fulltime;
  }
}

async function deliverAlertToSubscribers(alert: OutgoingPushAlert): Promise<void> {
  if (!vapidConfig || subscriptionsById.size === 0) return;

  const { match } = alert;
  const normalizedEventPlayers = (alert.playerNames ?? [])
    .map(normalizePersonName)
    .filter(Boolean);

  const targets = Array.from(subscriptionsById.values()).filter((sub) => {
    const kindAllowed = alert.isSecondYellow
      ? sub.prefs.push && (sub.prefs.redCards || sub.prefs.yellowCards)
      : buildPrefEnabledForKind(sub.prefs, alert.kind);
    if (!kindAllowed) return false;

    const matchesTeam =
      sub.favoriteTeamIds.includes(match.homeTeam.id) ||
      sub.favoriteTeamIds.includes(match.awayTeam.id);
    const matchesMatch = sub.favoriteMatchIds.includes(match.id);
    const matchesLeague = sub.prefs.leagueAlerts && sub.favoriteLeagueIds.includes(match.leagueId);
    const matchesPlayer =
      normalizedEventPlayers.length > 0 &&
      (sub.favoritePlayerNames ?? []).some((fav) =>
        normalizedEventPlayers.includes(normalizePersonName(fav)),
      );
    return matchesTeam || matchesMatch || matchesLeague || matchesPlayer;
  });

  if (targets.length === 0) return;

  const payload = JSON.stringify({
    title: alert.title,
    body: alert.body,
    icon: alert.icon,
    image: alert.image || undefined,
    badge: '/pwa-192x192.png',
    tag: alert.tag,
    kind: alert.kind,
    matchId: match.id,
    url: `/partido/${match.id}`,
  });

  let prunedAny = false;
  await Promise.allSettled(
    targets.map(async (sub) => {
      try {
        await webPush.sendNotification(sub.subscription, payload, {
          TTL: 300,
          urgency:
            alert.kind === 'goal' || alert.kind === 'red_card' || alert.kind === 'var_disallowed'
              ? 'high'
              : 'normal',
        });
      } catch (err) {
        const statusCode =
          typeof err === 'object' && err !== null && 'statusCode' in err
            ? Number((err as { statusCode?: number }).statusCode)
            : 0;
        if (statusCode === 404 || statusCode === 410) {
          subscriptionsById.delete(sub.id);
          prunedAny = true;
        }
      }
    }),
  );

  if (prunedAny) {
    persistSubscriptionsToDisk();
  }
}

function recordOnce(key: string): boolean {
  if (sentAlertKeys.has(key)) return false;
  sentAlertKeys.add(key);
  if (sentAlertKeys.size > 6000) {
    const first = sentAlertKeys.values().next().value;
    if (first) sentAlertKeys.delete(first);
  }
  return true;
}

const MINUTE_MILESTONES = [15, 30, 60, 75];

export async function processMatchAlertsForPush(
  matches: Match[],
  options: { isInitialSweep: boolean },
): Promise<void> {
  initPushService();
  const nowMs = Date.now();
  const alertsToSend: OutgoingPushAlert[] = [];

  for (const m of matches) {
    const events = m.events ?? [];
    const goalIds = events.filter((e) => e.type === 'Goal').map((e) => e.id);
    const yellowIds = events.filter(isYellowCardEvent).map((e) => e.id);
    const redIds = events.filter(isRedCardEvent).map((e) => e.id);
    const varIds = events.filter(isVarDisallowedEvent).map((e) => e.id);

    const prev = previousSnapshots.get(m.id);

    // 15 minutes before kickoff check
    if (m.statusShort === 'NS' && m.kickoffIso) {
      const kickoffMs = new Date(m.kickoffIso).getTime();
      const diffMs = kickoffMs - nowMs;
      if (Number.isFinite(diffMs) && diffMs > 60_000 && diffMs <= 15 * 60_000) {
        if (recordOnce(`pre15:${m.id}`)) {
          alertsToSend.push({
            kind: 'pre_match_15',
            match: m,
            title: `⏰ En 15 min: ${m.homeTeam.shortCode} vs ${m.awayTeam.shortCode}`,
            body: `${m.homeTeam.name} vs ${m.awayTeam.name} · ${m.kickoffTime} (Hora España) · ${m.leagueName}`,
            tag: `hymkoora-pre15-${m.id}`,
            icon: m.homeTeam.logo || m.awayTeam.logo || '/pwa-192x192.png',
          });
        }
      }
    }

    let nextMilestone = prev?.lastMilestoneMinute ?? 0;

    if (!options.isInitialSweep && prev) {
      const prevHome = prev.homeScore ?? 0;
      const prevAway = prev.awayScore ?? 0;
      const curHome = m.homeScore ?? 0;
      const curAway = m.awayScore ?? 0;

      // Postponed or delayed match
      if (prev.statusShort !== m.statusShort && (m.statusShort === 'PST' || m.statusShort === 'CANC')) {
        if (recordOnce(`pst:${m.id}:${m.statusShort}`)) {
          alertsToSend.push({
            kind: 'postponed_delayed',
            match: m,
            title: `⚠️ ${m.statusShort === 'CANC' ? 'Partido suspendido' : 'Partido retrasado / aplazado'}: ${m.homeTeam.shortCode} vs ${m.awayTeam.shortCode}`,
            body: `${m.homeTeam.name} vs ${m.awayTeam.name} · ${m.statusLabel} · ${m.leagueName}`,
            tag: `hymkoora-pst-${m.id}`,
            icon: m.homeTeam.logo || '/pwa-192x192.png',
          });
        }
      }

      // Kickoff
      if (prev.statusShort === 'NS' && LIVE_STATUSES.has(m.statusShort)) {
        if (recordOnce(`ko:${m.id}`)) {
          alertsToSend.push({
            kind: 'kickoff',
            match: m,
            title: `⚽ ¡Comienza! ${m.homeTeam.shortCode} vs ${m.awayTeam.shortCode}`,
            body: `${m.homeTeam.name} vs ${m.awayTeam.name} · Min 1' · ${m.leagueName}`,
            tag: `hymkoora-ko-${m.id}`,
            icon: m.homeTeam.logo || '/pwa-192x192.png',
          });
        }
      }

      // Live minute milestones (15', 30', 60', 75')
      if (LIVE_STATUSES.has(m.statusShort) && typeof m.elapsed === 'number' && m.elapsed > 0) {
        const crossed = MINUTE_MILESTONES.filter(
          (ms) => ms > nextMilestone && m.elapsed! >= ms,
        );
        const latestMilestone = crossed[crossed.length - 1];
        if (latestMilestone && recordOnce(`min:${m.id}:${latestMilestone}`)) {
          nextMilestone = latestMilestone;
          alertsToSend.push({
            kind: 'minute_update',
            match: m,
            title: `⏱️ Minuto ${m.elapsed}': ${m.homeTeam.shortCode} ${curHome}-${curAway} ${m.awayTeam.shortCode}`,
            body: `${m.homeTeam.name} ${curHome}-${curAway} ${m.awayTeam.name} · ${m.leagueName}`,
            tag: `hymkoora-min-${m.id}-${latestMilestone}`,
            icon: m.homeTeam.logo || '/pwa-192x192.png',
          });
        }
      }

      // Halftime
      if (prev.statusShort === '1H' && m.statusShort === 'HT') {
        if (recordOnce(`ht:${m.id}`)) {
          alertsToSend.push({
            kind: 'halftime',
            match: m,
            title: `⏸️ Descanso: ${m.homeTeam.shortCode} ${curHome}-${curAway} ${m.awayTeam.shortCode}`,
            body: `${m.homeTeam.name} ${curHome} - ${curAway} ${m.awayTeam.name} · ${m.leagueName}`,
            tag: `hymkoora-ht-${m.id}`,
            icon: m.homeTeam.logo || '/pwa-192x192.png',
          });
        }
      }

      // Second half start
      if ((prev.statusShort === 'HT' || prev.statusShort === '1H') && m.statusShort === '2H') {
        if (recordOnce(`2h:${m.id}`)) {
          alertsToSend.push({
            kind: 'second_half',
            match: m,
            title: `▶️ Empieza la 2.ª parte: ${m.homeTeam.shortCode} ${curHome}-${curAway} ${m.awayTeam.shortCode}`,
            body: `${m.homeTeam.name} ${curHome} - ${curAway} ${m.awayTeam.name} · Min 46' · ${m.leagueName}`,
            tag: `hymkoora-2h-${m.id}`,
            icon: m.homeTeam.logo || '/pwa-192x192.png',
          });
        }
      }

      // Goals
      const scoreIncreased =
        m.homeScore !== null &&
        m.awayScore !== null &&
        (curHome > prevHome || curAway > prevAway);
      const prevGoalSet = new Set(prev.goalEventIds);
      const newGoals = events.filter((e) => e.type === 'Goal' && !prevGoalSet.has(e.id));

      if (scoreIncreased || newGoals.length > 0) {
        const latestGoal = newGoals[newGoals.length - 1];
        const dedupeKey = latestGoal
          ? `goal:${m.id}:${latestGoal.id}`
          : `goal:${m.id}:${curHome}-${curAway}`;
        if (recordOnce(dedupeKey)) {
          const isHome =
            curHome > prevHome
              ? true
              : curAway > prevAway
                ? false
                : latestGoal?.teamId === m.homeTeam.id;
          const scoringTeam = isHome ? m.homeTeam : m.awayTeam;
          const minStr =
            formatMinuteText(latestGoal?.minute, latestGoal?.extraMinute) ||
            formatMinuteText(m.elapsed, m.elapsedExtra) ||
            'En vivo';
          const scorer = latestGoal?.player || `Gol de ${scoringTeam.name}`;
          const typeSuffix = formatGoalTypeSuffix(latestGoal?.goalType);

          alertsToSend.push({
            kind: 'goal',
            match: m,
            title: `🔴 ¡GOOOOOOL! ${m.homeTeam.shortCode} ${curHome}-${curAway} ${m.awayTeam.shortCode}`,
            body: `⚽ ${m.homeTeam.name} ${curHome}-${curAway} ${m.awayTeam.name}\n👤 Gol de: ${scorer}${typeSuffix} · ⏱️ Minuto ${minStr}`,
            tag: `hymkoora-goal-${m.id}-${curHome}-${curAway}`,
            icon: scoringTeam.logo || '/pwa-192x192.png',
            image: latestGoal?.playerPhoto || undefined,
            playerNames: latestGoal?.player ? [latestGoal.player] : undefined,
          });
        }
      }

      // VAR Disallowed Goal (either VAR event or score corrected downwards)
      const prevVarSet = new Set(prev.varEventIds);
      const newVarEvents = events.filter((e) => isVarDisallowedEvent(e) && !prevVarSet.has(e.id));
      const scoreDropped =
        m.homeScore !== null &&
        m.awayScore !== null &&
        (curHome < prevHome || curAway < prevAway);

      if (newVarEvents.length > 0 || scoreDropped) {
        const latestVar = newVarEvents[newVarEvents.length - 1];
        const varDedupe = latestVar
          ? `var:${m.id}:${latestVar.id}`
          : `var:${m.id}:drop:${curHome}-${curAway}`;
        if (recordOnce(varDedupe)) {
          const minStr =
            formatMinuteText(latestVar?.minute, latestVar?.extraMinute) ||
            formatMinuteText(m.elapsed, m.elapsedExtra) ||
            'VAR';
          const varActor = latestVar?.player ? ` (${latestVar.player})` : '';
          alertsToSend.push({
            kind: 'var_disallowed',
            match: m,
            title: `📺 ¡Gol ANULADO por el VAR! ${m.homeTeam.shortCode} ${curHome}-${curAway} ${m.awayTeam.shortCode}`,
            body: `Revisión VAR${varActor} · Min ${minStr} · Marcador: ${m.homeTeam.name} ${curHome}-${curAway} ${m.awayTeam.name}`,
            tag: `hymkoora-var-${m.id}-${latestVar?.id ?? `${curHome}-${curAway}`}`,
            icon: m.homeTeam.logo || '/pwa-192x192.png',
            image: latestVar?.playerPhoto || undefined,
            playerNames: latestVar?.player ? [latestVar.player] : undefined,
          });
        }
      }

      // Yellow cards
      const prevYellowSet = new Set(prev.yellowCardEventIds);
      const newYellows = events.filter((e) => isYellowCardEvent(e) && !prevYellowSet.has(e.id));
      for (const yc of newYellows) {
        if (recordOnce(`yc:${m.id}:${yc.id}`)) {
          const cardTeam = yc.teamId === m.homeTeam.id ? m.homeTeam : m.awayTeam;
          const minStr = formatMinuteText(yc.minute, yc.extraMinute) || 'En juego';
          alertsToSend.push({
            kind: 'yellow_card',
            match: m,
            title: `🟨 Tarjeta amarilla (${cardTeam.shortCode}) · ${yc.player}`,
            body: `${yc.player} (${cardTeam.name}) · Min ${minStr} · ${m.homeTeam.shortCode} ${curHome}-${curAway} ${m.awayTeam.shortCode}`,
            tag: `hymkoora-yc-${m.id}-${yc.id}`,
            icon: cardTeam.logo || '/pwa-192x192.png',
            image: yc.playerPhoto || undefined,
            playerNames: yc.player ? [yc.player] : undefined,
          });
        }
      }

      // Red cards & Second Yellows
      const prevRedSet = new Set(prev.redCardEventIds);
      const newReds = events.filter((e) => isRedCardEvent(e) && !prevRedSet.has(e.id));
      for (const rc of newReds) {
        if (recordOnce(`rc:${m.id}:${rc.id}`)) {
          const cardTeam = rc.teamId === m.homeTeam.id ? m.homeTeam : m.awayTeam;
          const minStr = formatMinuteText(rc.minute, rc.extraMinute) || 'En juego';
          const isSecond = isSecondYellowEvent(rc);
          alertsToSend.push({
            kind: 'red_card',
            match: m,
            isSecondYellow: isSecond,
            title: isSecond
              ? `🟨🟨➡️🟥 ¡Segunda amarilla! (${cardTeam.shortCode}) · ${rc.player}`
              : `🟥 ¡Tarjeta ROJA! (${cardTeam.shortCode}) · ${rc.player}`,
            body: isSecond
              ? `Expulsado por doble amarilla: ${rc.player} (${cardTeam.name}) · Min ${minStr} · ${m.homeTeam.shortCode} ${curHome}-${curAway} ${m.awayTeam.shortCode}`
              : `Expulsado ${rc.player} (${cardTeam.name}) · Min ${minStr} · ${m.homeTeam.shortCode} ${curHome}-${curAway} ${m.awayTeam.shortCode}`,
            tag: `hymkoora-rc-${m.id}-${rc.id}`,
            icon: cardTeam.logo || '/pwa-192x192.png',
            image: rc.playerPhoto || undefined,
            playerNames: rc.player ? [rc.player] : undefined,
          });
        }
      }

      // Extra time & Penalties
      if (prev.statusShort !== 'ET' && m.statusShort === 'ET' && recordOnce(`et:${m.id}`)) {
        alertsToSend.push({
          kind: 'extra_time',
          match: m,
          title: `⏱️ Prórroga: ${m.homeTeam.shortCode} ${curHome}-${curAway} ${m.awayTeam.shortCode}`,
          body: `${m.homeTeam.name} vs ${m.awayTeam.name} · ${m.leagueName}`,
          tag: `hymkoora-et-${m.id}`,
          icon: m.homeTeam.logo || '/pwa-192x192.png',
        });
      }
      if (prev.statusShort !== 'P' && m.statusShort === 'P' && recordOnce(`pen:${m.id}`)) {
        alertsToSend.push({
          kind: 'penalties',
          match: m,
          title: `🎯 Tanda de penaltis: ${m.homeTeam.shortCode} ${curHome}-${curAway} ${m.awayTeam.shortCode}`,
          body: `${m.homeTeam.name} vs ${m.awayTeam.name} · ${m.leagueName}`,
          tag: `hymkoora-pen-${m.id}`,
          icon: m.homeTeam.logo || '/pwa-192x192.png',
        });
      }

      // Fulltime with definitive score, scorers and cards
      if (!FINISHED_STATUSES.has(prev.statusShort) && FINISHED_STATUSES.has(m.statusShort)) {
        if (recordOnce(`ft:${m.id}`)) {
          const digest = formatFulltimeDigest(m);
          alertsToSend.push({
            kind: 'fulltime',
            match: m,
            title: `🏁 Final: ${m.homeTeam.shortCode} ${curHome}-${curAway} ${m.awayTeam.shortCode}`,
            body: `${digest.scorersText} · ${digest.cardsText} · ${m.leagueName}`,
            tag: `hymkoora-ft-${m.id}`,
            icon: m.homeTeam.logo || '/pwa-192x192.png',
          });
        }
      }
    }

    previousSnapshots.set(m.id, {
      homeScore: m.homeScore,
      awayScore: m.awayScore,
      statusShort: m.statusShort,
      goalEventIds: goalIds,
      yellowCardEventIds: yellowIds,
      redCardEventIds: redIds,
      varEventIds: varIds,
      lastMilestoneMinute: nextMilestone,
    });
  }

  for (const alert of alertsToSend) {
    await deliverAlertToSubscribers(alert);
  }
}

export async function sendTestPushToEndpoint(params: {
  endpoint: string;
  kind: ServerAlertKind;
  match?: Match;
}): Promise<{ ok: boolean; error?: string }> {
  initPushService();
  if (!vapidConfig) {
    return { ok: false, error: 'Servicio Push no inicializado.' };
  }
  const id = hashEndpoint(params.endpoint);
  const sub = subscriptionsById.get(id);
  if (!sub) {
    return { ok: false, error: 'Este dispositivo aún no está suscrito a las notificaciones Push.' };
  }

  const m = params.match;
  const homeCode = m?.homeTeam.shortCode ?? 'RMA';
  const awayCode = m?.awayTeam.shortCode ?? 'BAR';
  const homeName = m?.homeTeam.name ?? 'Real Madrid';
  const awayName = m?.awayTeam.name ?? 'FC Barcelona';
  const leagueName = m?.leagueName ?? 'LaLiga EA Sports';
  const score = m && m.homeScore !== null && m.awayScore !== null ? `${m.homeScore}-${m.awayScore}` : '2-1';
  const icon = m?.homeTeam.logo || '/pwa-192x192.png';
  const matchUrl = m ? `/partido/${m.id}` : '/notificaciones';
  const sampleGoal = m?.events?.find((e) => e.type === 'Goal');
  const sampleYellow = m?.events?.find(isYellowCardEvent);
  const sampleRed = m?.events?.find(isRedCardEvent);

  const messageByKind: Record<ServerAlertKind, { title: string; body: string; image?: string }> = {
    pre_match_15: {
      title: `⏰ [Prueba] En 15 min: ${homeCode} vs ${awayCode}`,
      body: `${homeName} vs ${awayName} · ${m?.kickoffTime ?? '21:00'} (Hora España) · ${leagueName}`,
    },
    kickoff: {
      title: `⚽ [Prueba] ¡Comienza! ${homeCode} vs ${awayCode}`,
      body: `${homeName} vs ${awayName} · Min 1' · ${leagueName}`,
    },
    minute_update: {
      title: `⏱️ [Prueba] Minuto 60': ${homeCode} ${score} ${awayCode}`,
      body: `${homeName} ${score} ${awayName} · ${leagueName}`,
    },
    halftime: {
      title: `⏸️ [Prueba] Descanso: ${homeCode} ${score} ${awayCode}`,
      body: `${homeName} vs ${awayName} · ${leagueName}`,
    },
    second_half: {
      title: `▶️ [Prueba] Empieza 2.ª parte: ${homeCode} ${score} ${awayCode}`,
      body: `${homeName} vs ${awayName} · Min 46' · ${leagueName}`,
    },
    goal: {
      title: `🔴 [Prueba] ¡GOOOOOOL! ${homeCode} ${score} ${awayCode}`,
      body: `⚽ ${homeName} ${score} ${awayName}\n👤 Gol de: ${sampleGoal?.player ?? 'Jugador destacado'}${formatGoalTypeSuffix(sampleGoal?.goalType)} · ⏱️ Minuto ${formatMinuteText(sampleGoal?.minute, sampleGoal?.extraMinute) || "75'"}`,
      image: sampleGoal?.playerPhoto || undefined,
    },
    var_disallowed: {
      title: `📺 [Prueba] ¡Gol ANULADO por el VAR! ${homeCode} ${score} ${awayCode}`,
      body: `Gol anulado tras revisión del VAR · ${homeName} ${score} ${awayName} · ${leagueName}`,
    },
    yellow_card: {
      title: `🟨 [Prueba] Tarjeta amarilla (${homeCode})`,
      body: `${sampleYellow?.player ?? 'Jugador amonestado'} (${homeName}) · Min 38' · ${leagueName}`,
      image: sampleYellow?.playerPhoto || undefined,
    },
    red_card: {
      title: `🟥 [Prueba] ¡Tarjeta ROJA! (${awayCode})`,
      body: `Expulsado ${sampleRed?.player ?? 'Jugador expulsado'} (${awayName}) · Min 74' · ${leagueName}`,
      image: sampleRed?.playerPhoto || undefined,
    },
    extra_time: {
      title: `⏱️ [Prueba] Prórroga: ${homeCode} ${score} ${awayCode}`,
      body: `${homeName} vs ${awayName} · ${leagueName}`,
    },
    penalties: {
      title: `🎯 [Prueba] Tanda de penaltis: ${homeCode} ${score} ${awayCode}`,
      body: `${homeName} vs ${awayName} · ${leagueName}`,
    },
    postponed_delayed: {
      title: `⚠️ [Prueba] Partido retrasado / aplazado: ${homeCode} vs ${awayCode}`,
      body: `${homeName} vs ${awayName} · Aviso oficial de cambio horario · ${leagueName}`,
    },
    fulltime: {
      title: `🏁 [Prueba] Final: ${homeCode} ${score} ${awayCode}`,
      body: m
        ? `${formatFulltimeDigest(m).scorersText} · ${formatFulltimeDigest(m).cardsText}`
        : `⚽ Goles: Jugador 24', Jugador 78' · 🟨 Tarjeta 41'`,
    },
  };

  const chosen = messageByKind[params.kind] ?? messageByKind.goal;

  try {
    await webPush.sendNotification(
      sub.subscription,
      JSON.stringify({
        title: chosen.title,
        body: chosen.body,
        icon,
        image: chosen.image || undefined,
        badge: '/pwa-192x192.png',
        tag: `hymkoora-test-${params.kind}`,
        kind: params.kind,
        matchId: m?.id ?? 0,
        url: matchUrl,
      }),
      { TTL: 120, urgency: 'high' },
    );
    return { ok: true };
  } catch (err) {
    const statusCode =
      typeof err === 'object' && err !== null && 'statusCode' in err
        ? Number((err as { statusCode?: number }).statusCode)
        : 0;
    if (statusCode === 404 || statusCode === 410) {
      subscriptionsById.delete(id);
      persistSubscriptionsToDisk();
    }
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'No se pudo entregar el Push al dispositivo.',
    };
  }
}
