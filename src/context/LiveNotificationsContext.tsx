import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { useOfflineMode } from '../hooks/useOnlineStatus';
import {
  fetchAllTeams,
  fetchNews,
  fetchPushPublicKey,
  fetchRobotStatus,
  fetchTransfers,
  sendPushTestApi,
  subscribeMobilePushApi,
  syncPushPreferencesApi,
  unsubscribeMobilePushApi,
} from '../lib/api';
import {
  OperationType,
  db,
  getFcmTokenIfConfigured,
  handleFirestoreError,
  subscribeForegroundFcmMessages,
  syncPushDeviceToFirestore,
} from '../lib/firebase';
import { formatMatchMinuteLabel } from '../lib/liveClock';
import type { Match, MatchEvent, NotificationPreferences } from '../types/football';
import { useAuth } from './AuthContext';
import { useFavorites } from './FavoritesContext';
import { useLocale } from './LocaleContext';
import { useSettings } from './SettingsContext';

export type AlertKind =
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
  | 'lineup'
  | 'news'
  | 'fulltime';

export type PushPermissionState = NotificationPermission | 'unsupported';

export interface NotificationTeamRef {
  id: number;
  name: string;
  shortCode: string;
  logo?: string;
}

export interface FavoriteMatchNotification {
  id: string;
  kind: AlertKind;
  matchId: number;
  title: string;
  subtitle: string;
  score: string;
  leagueName: string;
  minuteLabel: string;
  scorer?: string;
  goalType?: MatchEvent['goalType'];
  cardKind?: MatchEvent['cardKind'];
  scorerPhoto?: string | null;
  scorersSummary?: string;
  cardsSummary?: string;
  eventTeamLogo?: string;
  homeTeam?: NotificationTeamRef;
  awayTeam?: NotificationTeamRef;
  timestamp: string;
  read: boolean;
}

interface LiveNotificationsContextValue {
  notifications: FavoriteMatchNotification[];
  activeToasts: FavoriteMatchNotification[];
  watchedMatches: Match[];
  unreadCount: number;
  prefs: NotificationPreferences;
  soundEnabled: boolean;
  leagueAlertsEnabled: boolean;
  pushSupported: boolean;
  pushPermission: PushPermissionState;
  pushEnabled: boolean;
  pushBusy: boolean;
  backgroundPushReady: boolean;
  fcmToken: string | null;
  pushEndpoint: string | null;
  pushStatusMessage: string | null;
  updatePref: (key: keyof NotificationPreferences, value: boolean) => void;
  toggleSound: () => void;
  toggleLeagueAlerts: () => void;
  requestPushPermission: () => Promise<PushPermissionState>;
  togglePushNotifications: () => Promise<void>;
  sendDevicePushTest: (kind?: AlertKind) => Promise<void>;
  clearPushStatusMessage: () => void;
  dismissToast: (id: string) => void;
  markAsRead: (id: string) => void;
  markAllRead: () => void;
  clearNotifications: () => void;
  triggerTestAlert: (kind?: AlertKind) => void;
}

interface SnapshotEntry {
  homeScore: number | null;
  awayScore: number | null;
  statusShort: string;
  goalEventIds: string[];
  yellowCardEventIds: string[];
  redCardEventIds: string[];
  varEventIds: string[];
  lastMilestoneMinute: number;
}

const LiveNotificationsContext = createContext<LiveNotificationsContextValue | null>(null);

const LIVE_STATUSES = new Set(['LIVE', '1H', 'HT', '2H', 'ET', 'P']);
const FINISHED_STATUSES = new Set(['FT', 'AET', 'PEN']);
const SOUND_STORAGE_KEY = 'hymkoora_alert_sound_v1';
const LEAGUE_ALERTS_STORAGE_KEY = 'hymkoora_league_alerts_v1';
const PUSH_ENABLED_STORAGE_KEY = 'hymkoora_push_enabled_v1';
const PREFS_STORAGE_KEY = 'hymkoora_notif_prefs_v3';
const DEVICE_ID_STORAGE_KEY = 'hymkoora_device_id_v1';

function readBrowserPushPermission(): PushPermissionState {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

function getOrCreateDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,120}$/.test(existing)) {
      return existing;
    }
    const created = `dev_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`;
    localStorage.setItem(DEVICE_ID_STORAGE_KEY, created);
    return created;
  } catch {
    return `dev_session_${Date.now().toString(36)}`;
  }
}

function detectPlatform(): 'android' | 'ios' | 'desktop' | 'other' {
  if (typeof navigator === 'undefined') return 'other';
  const ua = navigator.userAgent.toLowerCase();
  if (/android/.test(ua)) return 'android';
  if (/iphone|ipad|ipod/.test(ua)) return 'ios';
  if (/windows|macintosh|linux|cros/.test(ua)) return 'desktop';
  return 'other';
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function readInitialPrefs(): NotificationPreferences {
  const pushGranted = readBrowserPushPermission() === 'granted';
  let legacySound = true;
  let legacyLeague = true;
  let legacyPush = pushGranted;
  try {
    legacySound = localStorage.getItem(SOUND_STORAGE_KEY) !== '0';
    legacyLeague = localStorage.getItem(LEAGUE_ALERTS_STORAGE_KEY) !== '0';
    if (pushGranted) legacyPush = localStorage.getItem(PUSH_ENABLED_STORAGE_KEY) !== '0';
  } catch {
    // ignore storage errors
  }

  const defaults: NotificationPreferences = {
    preMatch15: true,
    kickoff: true,
    goals: true,
    varAlerts: true,
    halftime: true,
    secondHalf: true,
    yellowCards: true,
    redCards: true,
    postponedAlerts: true,
    minuteUpdates: false,
    important: true,
    fulltime: true,
    leagueAlerts: legacyLeague,
    lineups: true,
    newsAlerts: true,
    sound: legacySound,
    push: legacyPush,
  };

  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY) || localStorage.getItem('hymkoora_notif_prefs_v2');
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<NotificationPreferences>;
    return {
      preMatch15: typeof parsed.preMatch15 === 'boolean' ? parsed.preMatch15 : defaults.preMatch15,
      kickoff: typeof parsed.kickoff === 'boolean' ? parsed.kickoff : defaults.kickoff,
      goals: typeof parsed.goals === 'boolean' ? parsed.goals : defaults.goals,
      varAlerts: typeof parsed.varAlerts === 'boolean' ? parsed.varAlerts : defaults.varAlerts,
      halftime: typeof parsed.halftime === 'boolean' ? parsed.halftime : defaults.halftime,
      secondHalf: typeof parsed.secondHalf === 'boolean' ? parsed.secondHalf : defaults.secondHalf,
      yellowCards: typeof parsed.yellowCards === 'boolean' ? parsed.yellowCards : defaults.yellowCards,
      redCards: typeof parsed.redCards === 'boolean' ? parsed.redCards : defaults.redCards,
      postponedAlerts:
        typeof parsed.postponedAlerts === 'boolean' ? parsed.postponedAlerts : defaults.postponedAlerts,
      minuteUpdates:
        typeof parsed.minuteUpdates === 'boolean' ? parsed.minuteUpdates : defaults.minuteUpdates,
      important: typeof parsed.important === 'boolean' ? parsed.important : defaults.important,
      fulltime: typeof parsed.fulltime === 'boolean' ? parsed.fulltime : defaults.fulltime,
      leagueAlerts: typeof parsed.leagueAlerts === 'boolean' ? parsed.leagueAlerts : defaults.leagueAlerts,
      lineups: typeof parsed.lineups === 'boolean' ? parsed.lineups : defaults.lineups,
      newsAlerts: typeof parsed.newsAlerts === 'boolean' ? parsed.newsAlerts : defaults.newsAlerts,
      sound: typeof parsed.sound === 'boolean' ? parsed.sound : defaults.sound,
      push: pushGranted && (typeof parsed.push === 'boolean' ? parsed.push : defaults.push),
    };
  } catch {
    return defaults;
  }
}

function normalizePersonKey(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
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

function formatGoalTypeLabel(goalType?: MatchEvent['goalType']): string {
  switch (goalType) {
    case 'penalti':
      return 'penalti';
    case 'cabeza':
      return 'cabeza';
    case 'falta':
      return 'falta';
    case 'autogol':
      return 'autogol';
    case 'jugada':
      return 'jugada';
    default:
      return '';
  }
}

function buildFulltimeDigest(m: Match): { scorersSummary?: string; cardsSummary?: string } {
  const events = m.events ?? [];
  const goals = events.filter((e) => e.type === 'Goal');
  const yellows = events.filter(isYellowCardEvent);
  const reds = events.filter(isRedCardEvent);

  const scorersSummary =
    goals.length > 0
      ? goals
          .map((g) => {
            const min = formatMatchMinuteLabel(g.minute, g.extraMinute) || `${g.minute}'`;
            return `${g.player} ${min}`;
          })
          .join(', ')
      : undefined;

  const cardTokens: string[] = [];
  for (const rc of reds) {
    const min = formatMatchMinuteLabel(rc.minute, rc.extraMinute) || `${rc.minute}'`;
    cardTokens.push(`🟥 ${rc.player} ${min}`);
  }
  for (const yc of yellows.slice(0, 6)) {
    const min = formatMatchMinuteLabel(yc.minute, yc.extraMinute) || `${yc.minute}'`;
    cardTokens.push(`🟨 ${yc.player} ${min}`);
  }
  if (yellows.length > 6) {
    cardTokens.push(`(+${yellows.length - 6} amarillas)`);
  }

  return {
    scorersSummary,
    cardsSummary: cardTokens.length > 0 ? cardTokens.join(' · ') : undefined,
  };
}

function playGoalChime(kind: AlertKind) {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const notes =
      kind === 'goal'
        ? [523.25, 659.25, 783.99]
        : kind === 'fulltime'
          ? [659.25, 523.25]
          : kind === 'red_card'
            ? [440, 349.23]
            : kind === 'yellow_card'
              ? [493.88]
              : [587.33];

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.09);
      gain.gain.setValueAtTime(0.001, now + idx * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.08, now + idx * 0.09 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 0.26);
    });

    setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 900);
  } catch {
    // ignore Web Audio restrictions
  }
}

async function dispatchBrowserPushNotification(item: FavoriteMatchNotification): Promise<void> {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  const targetUrl =
    item.kind === 'news' || item.matchId <= 0 ? '/noticias' : `/partido/${item.matchId}`;
  const bodyParts = [
    item.subtitle,
    item.scorer ? item.scorer : undefined,
    item.scorersSummary ? `Goles: ${item.scorersSummary}` : undefined,
    item.cardsSummary ? `Tarjetas: ${item.cardsSummary}` : undefined,
    `${item.minuteLabel} · ${item.leagueName}`,
  ].filter(Boolean);

  const options: NotificationOptions & {
    renotify?: boolean;
    vibrate?: number[];
    image?: string;
    actions?: Array<{ action: string; title: string }>;
  } = {
    body: bodyParts.join(' · '),
    icon: item.eventTeamLogo || item.homeTeam?.logo || '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: `hymkoora-${item.matchId}-${item.kind}`,
    renotify: true,
    data: { url: targetUrl },
    vibrate:
      item.kind === 'goal'
        ? [200, 90, 200]
        : item.kind === 'red_card' || item.kind === 'var_disallowed'
          ? [260, 100, 260]
          : [130],
    actions: [{ action: 'open_match', title: 'Ver partido' }],
  };
  if (item.scorerPhoto) {
    options.image = item.scorerPhoto;
  }

  try {
    if ('serviceWorker' in navigator) {
      const registration = await navigator.serviceWorker.getRegistration();
      if (registration && typeof registration.showNotification === 'function') {
        await registration.showNotification(item.title, options);
        return;
      }
    }
  } catch {
    // fallback to standard Notification API below
  }

  try {
    const notif = new Notification(item.title, options);
    notif.onclick = () => {
      window.focus();
      window.dispatchEvent(new CustomEvent('hymkoora:navigate', { detail: targetUrl }));
      notif.close();
    };
  } catch {
    // ignore blocked/sandboxed notification errors
  }
}

export function LiveNotificationsProvider({ children }: { children: ReactNode }) {
  const { user, authReady, userDocData, userDocLoaded } = useAuth();
  const {
    favoriteMatchIds,
    favoriteTeamIds,
    favoriteLeagueIds,
    favoritePlayerIds,
    favoritePlayerNames,
  } = useFavorites();
  const { isOffline } = useOfflineMode();
  const { formatMatchTime } = useLocale();
  const { pollingIntervalMs } = useSettings();
  const [allMatches, setAllMatches] = useState<Match[]>([]);
  const [notifications, setNotifications] = useState<FavoriteMatchNotification[]>([]);
  const [activeToasts, setActiveToasts] = useState<FavoriteMatchNotification[]>([]);
  const [prefs, setPrefs] = useState<NotificationPreferences>(() => readInitialPrefs());

  const pushSupported = typeof window !== 'undefined' && 'Notification' in window;
  const [pushPermission, setPushPermission] = useState<PushPermissionState>(() =>
    readBrowserPushPermission(),
  );
  const [pushBusy, setPushBusy] = useState(false);
  const [pushEndpoint, setPushEndpoint] = useState<string | null>(null);
  const [fcmToken, setFcmToken] = useState<string | null>(null);
  const [pushStatusMessage, setPushStatusMessage] = useState<string | null>(null);

  const prevSnapshotRef = useRef<Map<number, SnapshotEntry>>(new Map());
  const preMatch15SentRef = useRef<Set<number>>(new Set());
  const lineupConfirmedRef = useRef<Set<number>>(new Set());
  const notifiedNewsIdsRef = useRef<Set<string>>(new Set());
  const newsSeededRef = useRef(false);
  const hasSeededRef = useRef(false);
  const toastTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;
  const pushPermissionRef = useRef(pushPermission);
  pushPermissionRef.current = pushPermission;

  const favoriteMatchSet = useMemo(() => new Set(favoriteMatchIds), [favoriteMatchIds]);
  const favoriteTeamSet = useMemo(() => new Set(favoriteTeamIds), [favoriteTeamIds]);
  const favoriteLeagueSet = useMemo(() => new Set(favoriteLeagueIds), [favoriteLeagueIds]);
  const favoritePlayerNameSet = useMemo(
    () => new Set(favoritePlayerNames.map(normalizePersonKey).filter(Boolean)),
    [favoritePlayerNames],
  );
  const favoritePlayerNameSetRef = useRef(favoritePlayerNameSet);
  favoritePlayerNameSetRef.current = favoritePlayerNameSet;

  const isMatchWatchedRef = useRef<(m: Match) => boolean>(() => false);
  isMatchWatchedRef.current = (m: Match) =>
    favoriteMatchSet.has(m.id) ||
    favoriteTeamSet.has(m.homeTeam.id) ||
    favoriteTeamSet.has(m.awayTeam.id) ||
    (prefsRef.current.leagueAlerts && favoriteLeagueSet.has(m.leagueId)) ||
    (favoritePlayerNameSetRef.current.size > 0 &&
      (m.events ?? []).some(
        (e) => e.player && favoritePlayerNameSetRef.current.has(normalizePersonKey(e.player)),
      ));

  // Restore existing Service Worker Push subscription if already granted
  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator) || !('PushManager' in window)) {
      return;
    }
    let cancelled = false;
    navigator.serviceWorker.ready
      .then(async (reg) => {
        const sub = await reg.pushManager.getSubscription();
        if (!cancelled && sub) {
          setPushEndpoint(sub.endpoint);
          const token = await getFcmTokenIfConfigured(reg);
          if (!cancelled && token) {
            setFcmToken(token);
          }
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Listen for FCM foreground messages if Firebase VAPID key is active
  useEffect(() => {
    let unsub: () => void = () => {};
    void subscribeForegroundFcmMessages((payload) => {
      const title = payload.notification?.title || 'HYMKOORA · Alerta Push';
      const body = payload.notification?.body || 'Actualización de partido seguido.';
      const matchIdNum = Number(payload.data?.matchId) || 0;
      const alert: FavoriteMatchNotification = {
        id: `fcm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        kind: (payload.data?.kind as AlertKind) || 'goal',
        matchId: matchIdNum,
        title,
        subtitle: body,
        score: '',
        leagueName: 'Firebase Cloud Messaging',
        minuteLabel: 'Ahora',
        timestamp: new Date().toISOString(),
        read: false,
      };
      setNotifications((prev) => [alert, ...prev].slice(0, 60));
      setActiveToasts((prev) => [alert, ...prev].slice(0, 4));
      if (prefsRef.current.sound) {
        playGoalChime(alert.kind);
      }
    }).then((fn) => {
      unsub = fn;
    });
    return () => {
      unsub();
    };
  }, []);

  // Sync subscription preferences & favorite clubs/leagues/players to server whenever they change
  useEffect(() => {
    if (!pushEndpoint || isOffline) return;
    void syncPushPreferencesApi({
      endpoint: pushEndpoint,
      fcmToken,
      favoriteTeamIds,
      favoriteLeagueIds,
      favoriteMatchIds,
      favoritePlayerIds,
      favoritePlayerNames,
      prefs: { ...prefs },
    }).catch(() => {});
  }, [
    pushEndpoint,
    fcmToken,
    favoriteTeamIds,
    favoriteLeagueIds,
    favoriteMatchIds,
    favoritePlayerIds,
    favoritePlayerNames,
    prefs,
    isOffline,
  ]);

  // Sync device token/endpoint to Firestore /users/{uid}/pushDevices/{deviceId} when authenticated
  useEffect(() => {
    if (!authReady || !user || (!pushEndpoint && !fcmToken)) return;
    const deviceId = getOrCreateDeviceId();
    void syncPushDeviceToFirestore({
      uid: user.uid,
      deviceId,
      platform: detectPlatform(),
      enabled: Boolean(prefs.push && pushPermission === 'granted'),
      fcmToken,
      endpoint: pushEndpoint,
    });
  }, [authReady, user, pushEndpoint, fcmToken, prefs.push, pushPermission]);

  const registerBackgroundPush = useCallback(
    async (nextPrefs: NotificationPreferences): Promise<{ ok: boolean; endpoint: string | null; fcm: string | null }> => {
      if (typeof window === 'undefined' || !('serviceWorker' in navigator) || !('PushManager' in window)) {
        return { ok: false, endpoint: null, fcm: null };
      }
      try {
        const reg =
          (await navigator.serviceWorker.getRegistration('/')) ??
          (await navigator.serviceWorker.register('/service-worker.js', { scope: '/' }));
        const readyReg = await navigator.serviceWorker.ready.catch(() => reg);

        const keyInfo = await fetchPushPublicKey();
        if (!keyInfo.vapidPublicKey) {
          return { ok: false, endpoint: null, fcm: null };
        }

        let sub = await readyReg.pushManager.getSubscription();
        if (!sub) {
          sub = await readyReg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(keyInfo.vapidPublicKey),
          });
        }

        const fcm = await getFcmTokenIfConfigured(readyReg, keyInfo.vapidPublicKey);
        const subJson = sub.toJSON();
        await subscribeMobilePushApi({
          subscription: subJson,
          fcmToken: fcm,
          platform: detectPlatform(),
          favoriteTeamIds,
          favoriteLeagueIds,
          favoriteMatchIds,
          favoritePlayerIds,
          favoritePlayerNames,
          prefs: { ...nextPrefs },
        });

        setPushEndpoint(sub.endpoint);
        if (fcm) setFcmToken(fcm);
        return { ok: true, endpoint: sub.endpoint, fcm };
      } catch {
        return { ok: false, endpoint: null, fcm: null };
      }
    },
    [favoriteTeamIds, favoriteLeagueIds, favoriteMatchIds, favoritePlayerIds, favoritePlayerNames],
  );

  // Persist prefs locally & optionally sync to Firestore when authenticated
  const persistPrefs = useCallback(
    (next: NotificationPreferences) => {
      try {
        localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next));
        localStorage.setItem(SOUND_STORAGE_KEY, next.sound ? '1' : '0');
        localStorage.setItem(LEAGUE_ALERTS_STORAGE_KEY, next.leagueAlerts ? '1' : '0');
        localStorage.setItem(PUSH_ENABLED_STORAGE_KEY, next.push ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      if (authReady && user) {
        const userPath = `users/${user.uid}`;
        void updateDoc(doc(db, 'users', user.uid), {
          notificationPrefs: {
            preMatch15: Boolean(next.preMatch15),
            kickoff: Boolean(next.kickoff),
            goals: Boolean(next.goals),
            varAlerts: Boolean(next.varAlerts),
            halftime: Boolean(next.halftime),
            secondHalf: Boolean(next.secondHalf),
            yellowCards: Boolean(next.yellowCards),
            redCards: Boolean(next.redCards),
            postponedAlerts: Boolean(next.postponedAlerts),
            minuteUpdates: Boolean(next.minuteUpdates),
            important: Boolean(next.important),
            fulltime: Boolean(next.fulltime),
            leagueAlerts: Boolean(next.leagueAlerts),
            lineups: next.lineups ?? true,
            newsAlerts: next.newsAlerts ?? true,
            sound: Boolean(next.sound),
            push: Boolean(next.push),
          },
          updatedAt: serverTimestamp(),
        }).catch((err) => {
          try {
            handleFirestoreError(err, OperationType.UPDATE, userPath);
          } catch {
            // keep local state if user document is temporarily busy
          }
        });
      }
    },
    [authReady, user],
  );

  // Hydrate notification preferences from shared AuthContext snapshot when user signs in
  useEffect(() => {
    if (!authReady || !user || !userDocLoaded || !userDocData) return;
    const data = userDocData as { notificationPrefs?: Partial<NotificationPreferences> };
    if (!data.notificationPrefs) return;
    const np = data.notificationPrefs;
    const permGranted = readBrowserPushPermission() === 'granted';
    setPrefs((prev) => {
      const merged: NotificationPreferences = {
        preMatch15: typeof np.preMatch15 === 'boolean' ? np.preMatch15 : prev.preMatch15,
        kickoff: typeof np.kickoff === 'boolean' ? np.kickoff : prev.kickoff,
        goals: typeof np.goals === 'boolean' ? np.goals : prev.goals,
        varAlerts: typeof np.varAlerts === 'boolean' ? np.varAlerts : prev.varAlerts,
        halftime: typeof np.halftime === 'boolean' ? np.halftime : prev.halftime,
        secondHalf: typeof np.secondHalf === 'boolean' ? np.secondHalf : prev.secondHalf,
        yellowCards: typeof np.yellowCards === 'boolean' ? np.yellowCards : prev.yellowCards,
        redCards: typeof np.redCards === 'boolean' ? np.redCards : prev.redCards,
        postponedAlerts:
          typeof np.postponedAlerts === 'boolean' ? np.postponedAlerts : prev.postponedAlerts,
        minuteUpdates:
          typeof np.minuteUpdates === 'boolean' ? np.minuteUpdates : prev.minuteUpdates,
        important: typeof np.important === 'boolean' ? np.important : prev.important,
        fulltime: typeof np.fulltime === 'boolean' ? np.fulltime : prev.fulltime,
        leagueAlerts: typeof np.leagueAlerts === 'boolean' ? np.leagueAlerts : prev.leagueAlerts,
        lineups: typeof np.lineups === 'boolean' ? np.lineups : prev.lineups ?? true,
        newsAlerts: typeof np.newsAlerts === 'boolean' ? np.newsAlerts : prev.newsAlerts ?? true,
        sound: typeof np.sound === 'boolean' ? np.sound : prev.sound,
        push: permGranted && (typeof np.push === 'boolean' ? np.push : prev.push),
      };
      try {
        localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(merged));
      } catch {
        // ignore
      }
      return merged;
    });
  }, [authReady, user, userDocData, userDocLoaded]);

  // Keep permission state synced if user updates permissions in browser settings
  useEffect(() => {
    if (!pushSupported) return;
    const syncPerm = () => {
      const latest = readBrowserPushPermission();
      setPushPermission(latest);
      if (latest !== 'granted') {
        setPrefs((prev) => (prev.push ? { ...prev, push: false } : prev));
      }
    };
    window.addEventListener('focus', syncPerm);
    document.addEventListener('visibilitychange', syncPerm);
    return () => {
      window.removeEventListener('focus', syncPerm);
      document.removeEventListener('visibilitychange', syncPerm);
    };
  }, [pushSupported]);

  const clearPushStatusMessage = useCallback(() => {
    setPushStatusMessage(null);
  }, []);

  const updatePref = useCallback(
    (key: keyof NotificationPreferences, value: boolean) => {
      setPrefs((prev) => {
        const next = { ...prev, [key]: value };
        persistPrefs(next);
        return next;
      });
    },
    [persistPrefs],
  );

  const requestPushPermission = useCallback(async (): Promise<PushPermissionState> => {
    if (!pushSupported) {
      setPushPermission('unsupported');
      updatePref('push', false);
      setPushStatusMessage('Este navegador no admite notificaciones push nativas.');
      return 'unsupported';
    }

    setPushBusy(true);
    try {
      const result = await Notification.requestPermission();
      setPushPermission(result);
      if (result === 'granted') {
        const nextPrefs = { ...prefsRef.current, push: true };
        setPrefs(nextPrefs);
        persistPrefs(nextPrefs);
        const bgResult = await registerBackgroundPush(nextPrefs);
        setPushStatusMessage(
          bgResult.ok
            ? 'Notificaciones Push activadas en segundo plano: recibirás goles, tarjetas, inicios y finales incluso con la web cerrada.'
            : 'Permiso concedido. Recibirás alertas en directo mientras HYMKOORA esté abierto o instalado como PWA.',
        );
      } else if (result === 'denied') {
        updatePref('push', false);
        setPushStatusMessage(
          'Permiso bloqueado en el navegador. Actívalo en el candado junto a la dirección web.',
        );
      } else {
        updatePref('push', false);
        setPushStatusMessage('Solicitud de permiso cancelada. Puedes activarla cuando quieras.');
      }
      return result;
    } catch {
      setPushStatusMessage('No se pudo solicitar el permiso de notificaciones en este contexto.');
      return readBrowserPushPermission();
    } finally {
      setPushBusy(false);
    }
  }, [pushSupported, updatePref, persistPrefs, registerBackgroundPush]);

  const togglePushNotifications = useCallback(async () => {
    if (!pushSupported) {
      setPushStatusMessage('Este navegador no admite notificaciones push nativas.');
      return;
    }

    const latestPerm = readBrowserPushPermission();
    setPushPermission(latestPerm);

    if (latestPerm !== 'granted') {
      await requestPushPermission();
      return;
    }

    const turningOn = !prefsRef.current.push;
    const next = { ...prefsRef.current, push: turningOn };
    setPrefs(next);
    persistPrefs(next);

    if (turningOn) {
      setPushBusy(true);
      const bgResult = await registerBackgroundPush(next);
      setPushBusy(false);
      setPushStatusMessage(
        bgResult.ok
          ? 'Notificaciones Push y Service Worker sincronizados para Android / Chrome en segundo plano.'
          : 'Notificaciones del navegador reactivadas según tus preferencias HYMKOORA.',
      );
    } else {
      if (pushEndpoint) {
        void unsubscribeMobilePushApi(pushEndpoint).catch(() => {});
      }
      setPushStatusMessage('Notificaciones Push pausadas (seguirás viendo alertas en pantalla).');
    }
  }, [pushSupported, requestPushPermission, persistPrefs, registerBackgroundPush, pushEndpoint]);

  const sendDevicePushTest = useCallback(
    async (kind: AlertKind = 'goal') => {
      if (!pushEndpoint) {
        setPushStatusMessage('Primero pulsa «Permitir / Activar Push» para vincular tu dispositivo Android o navegador.');
        return;
      }
      setPushBusy(true);
      try {
        const candidate =
          allMatches.find((m) => isMatchWatchedRef.current(m) && LIVE_STATUSES.has(m.statusShort)) ??
          allMatches.find((m) => isMatchWatchedRef.current(m)) ??
          allMatches[0];
        await sendPushTestApi({
          endpoint: pushEndpoint,
          kind,
          matchId: candidate?.id,
        });
        setPushStatusMessage('Aviso Push enviado al Service Worker del dispositivo.');
      } catch (err) {
        setPushStatusMessage(
          err instanceof Error ? err.message : 'No se pudo enviar la prueba Push al dispositivo.',
        );
      } finally {
        setPushBusy(false);
      }
    },
    [pushEndpoint, allMatches],
  );

  const toggleSound = useCallback(() => {
    updatePref('sound', !prefsRef.current.sound);
  }, [updatePref]);

  const toggleLeagueAlerts = useCallback(() => {
    updatePref('leagueAlerts', !prefsRef.current.leagueAlerts);
  }, [updatePref]);

  const enqueueNotification = useCallback((item: FavoriteMatchNotification) => {
    setNotifications((prev) => [item, ...prev].slice(0, 60));
    setActiveToasts((prev) => [item, ...prev].slice(0, 4));
    if (prefsRef.current.sound) {
      playGoalChime(item.kind);
    }
    if (prefsRef.current.push && pushPermissionRef.current === 'granted') {
      void dispatchBrowserPushNotification(item);
    }

    const timer = setTimeout(() => {
      setActiveToasts((prev) => prev.filter((t) => t.id !== item.id));
      toastTimersRef.current.delete(item.id);
    }, 9500);
    toastTimersRef.current.set(item.id, timer);
  }, []);

  const pollMatches = useCallback(async () => {
    try {
      const snap = await fetchRobotStatus();
      const matches = snap.matches ?? [];
      setAllMatches(matches);

      const nextSnapshot = new Map<number, SnapshotEntry>();
      const newAlerts: FavoriteMatchNotification[] = [];
      const nowIso = new Date().toISOString();
      const nowMs = Date.now();
      const curPrefs = prefsRef.current;

      for (const m of matches) {
        const events = m.events ?? [];
        const goalIds = events.filter((e) => e.type === 'Goal').map((e) => e.id);
        const yellowCardIds = events.filter(isYellowCardEvent).map((e) => e.id);
        const redCardIds = events.filter(isRedCardEvent).map((e) => e.id);
        const varEventIds = events.filter(isVarDisallowedEvent).map((e) => e.id);

        const prev = prevSnapshotRef.current.get(m.id);
        let nextMilestone = prev?.lastMilestoneMinute ?? 0;

        const baseWatched = isMatchWatchedRef.current(m);
        const homeRef: NotificationTeamRef = {
          id: m.homeTeam.id,
          name: m.homeTeam.name,
          shortCode: m.homeTeam.shortCode,
          logo: m.homeTeam.logo,
        };
        const awayRef: NotificationTeamRef = {
          id: m.awayTeam.id,
          name: m.awayTeam.name,
          shortCode: m.awayTeam.shortCode,
          logo: m.awayTeam.logo,
        };

        // 15 minutes before kickoff alert
        if (
          baseWatched &&
          curPrefs.preMatch15 &&
          m.statusShort === 'NS' &&
          m.kickoffIso &&
          !preMatch15SentRef.current.has(m.id)
        ) {
          const kickoffMs = new Date(m.kickoffIso).getTime();
          const diffMs = kickoffMs - nowMs;
          if (Number.isFinite(diffMs) && diffMs > 60_000 && diffMs <= 15 * 60_000) {
            preMatch15SentRef.current.add(m.id);
            const minsLeft = Math.max(1, Math.round(diffMs / 60_000));
            const localStart = formatMatchTime(m.kickoffIso, m.kickoffTime);
            newAlerts.push({
              id: `pre15-${m.id}-${Date.now()}`,
              kind: 'pre_match_15',
              matchId: m.id,
              title: `Empieza en ${minsLeft} min · ${m.homeTeam.shortCode} vs ${m.awayTeam.shortCode}`,
              subtitle: `${m.homeTeam.name} vs ${m.awayTeam.name}`,
              score: localStart,
              leagueName: m.leagueName,
              minuteLabel: `-${minsLeft} min`,
              scorer: `Hora local: ${localStart}`,
              eventTeamLogo: m.homeTeam.logo || m.awayTeam.logo,
              homeTeam: homeRef,
              awayTeam: awayRef,
              timestamp: nowIso,
              read: false,
            });
          }
        }

        const hasConfirmedLineup = Boolean(
          m.lineups && (m.lineups.home?.confirmed || m.lineups.away?.confirmed),
        );
        if (!hasSeededRef.current && hasConfirmedLineup) {
          lineupConfirmedRef.current.add(m.id);
        }

        if (hasSeededRef.current && prev && baseWatched) {
          // Confirmed lineups transition
          if (
            curPrefs.lineups !== false &&
            hasConfirmedLineup &&
            !lineupConfirmedRef.current.has(m.id)
          ) {
            lineupConfirmedRef.current.add(m.id);
            newAlerts.push({
              id: `lineup-${m.id}-${Date.now()}`,
              kind: 'lineup',
              matchId: m.id,
              title: `Alineaciones confirmadas · ${m.homeTeam.shortCode} vs ${m.awayTeam.shortCode}`,
              subtitle: `${m.homeTeam.name} vs ${m.awayTeam.name}`,
              score: 'XI Oficial',
              leagueName: m.leagueName,
              minuteLabel: m.kickoffTime || 'Previa',
              scorer: 'Onces titulares confirmados en HYMKOORA',
              eventTeamLogo: m.homeTeam.logo || m.awayTeam.logo,
              homeTeam: homeRef,
              awayTeam: awayRef,
              timestamp: nowIso,
              read: false,
            });
          }
          const prevHome = prev.homeScore ?? 0;
          const prevAway = prev.awayScore ?? 0;
          const curHome = m.homeScore ?? 0;
          const curAway = m.awayScore ?? 0;

          // Postponed / delayed
          if (
            curPrefs.postponedAlerts &&
            prev.statusShort !== m.statusShort &&
            (m.statusShort === 'PST' || m.statusShort === 'CANC')
          ) {
            newAlerts.push({
              id: `pst-${m.id}-${Date.now()}`,
              kind: 'postponed_delayed',
              matchId: m.id,
              title: `${m.statusShort === 'CANC' ? 'Partido suspendido' : 'Partido aplazado / retrasado'} · ${m.homeTeam.shortCode} vs ${m.awayTeam.shortCode}`,
              subtitle: `${m.homeTeam.name} vs ${m.awayTeam.name}`,
              score: m.statusLabel,
              leagueName: m.leagueName,
              minuteLabel: m.statusShort === 'CANC' ? 'Suspendido' : 'Aplazado',
              scorer: m.statusLabel,
              eventTeamLogo: m.homeTeam.logo,
              homeTeam: homeRef,
              awayTeam: awayRef,
              timestamp: nowIso,
              read: false,
            });
          }

          // Live minute milestone updates (15', 30', 60', 75')
          if (
            curPrefs.minuteUpdates &&
            LIVE_STATUSES.has(m.statusShort) &&
            typeof m.elapsed === 'number' &&
            m.elapsed > 0
          ) {
            const crossed = [15, 30, 60, 75].filter((ms) => ms > nextMilestone && m.elapsed! >= ms);
            const latestMs = crossed[crossed.length - 1];
            if (latestMs) {
              nextMilestone = latestMs;
              newAlerts.push({
                id: `min-${m.id}-${latestMs}-${Date.now()}`,
                kind: 'minute_update',
                matchId: m.id,
                title: `Minuto ${m.elapsed}' · ${m.homeTeam.shortCode} ${curHome}-${curAway} ${m.awayTeam.shortCode}`,
                subtitle: `${m.homeTeam.name} vs ${m.awayTeam.name}`,
                score: `${curHome} - ${curAway}`,
                leagueName: m.leagueName,
                minuteLabel: `${m.elapsed}'`,
                eventTeamLogo: m.homeTeam.logo,
                homeTeam: homeRef,
                awayTeam: awayRef,
                timestamp: nowIso,
                read: false,
              });
            }
          }

          // Goals
          const scoreIncreased =
            m.homeScore !== null &&
            m.awayScore !== null &&
            (curHome > prevHome || curAway > prevAway);

          const prevGoalSet = new Set(prev.goalEventIds);
          const addedGoalEvents = events.filter(
            (e) => e.type === 'Goal' && !prevGoalSet.has(e.id),
          );

          if (curPrefs.goals && (scoreIncreased || addedGoalEvents.length > 0)) {
            const latestGoal = addedGoalEvents[addedGoalEvents.length - 1];
            const isHomeScorer =
              curHome > prevHome
                ? true
                : curAway > prevAway
                  ? false
                  : latestGoal?.teamId === m.homeTeam.id;
            const scoringTeam = isHomeScorer ? m.homeTeam : m.awayTeam;

            const minuteLabel = latestGoal?.minute
              ? formatMatchMinuteLabel(latestGoal.minute, latestGoal.extraMinute) || `${latestGoal.minute}'`
              : m.elapsed
                ? formatMatchMinuteLabel(m.elapsed, m.elapsedExtra) || `${m.elapsed}'`
                : 'GOL';

            const typeLabel = formatGoalTypeLabel(latestGoal?.goalType);
            const scorerText = latestGoal?.player
              ? `Gol de: ${latestGoal.player}${typeLabel ? ` (${typeLabel})` : ''}`
              : scoringTeam.name;

            newAlerts.push({
              id: `goal-${m.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              kind: 'goal',
              matchId: m.id,
              title: `¡GOOOOOOL! · ${m.homeTeam.shortCode} ${curHome}-${curAway} ${m.awayTeam.shortCode}`,
              subtitle: `${m.homeTeam.name} ${curHome}-${curAway} ${m.awayTeam.name}`,
              score: `${curHome} - ${curAway}`,
              leagueName: m.leagueName,
              minuteLabel,
              scorer: scorerText,
              goalType: latestGoal?.goalType,
              scorerPhoto: latestGoal?.playerPhoto ?? null,
              eventTeamLogo: scoringTeam.logo,
              homeTeam: homeRef,
              awayTeam: awayRef,
              timestamp: nowIso,
              read: false,
            });
          }

          // VAR disallowed goals
          const prevVarSet = new Set(prev.varEventIds);
          const addedVarEvents = events.filter(
            (e) => isVarDisallowedEvent(e) && !prevVarSet.has(e.id),
          );
          const scoreDropped =
            m.homeScore !== null &&
            m.awayScore !== null &&
            (curHome < prevHome || curAway < prevAway);

          if (curPrefs.varAlerts && (addedVarEvents.length > 0 || scoreDropped)) {
            const latestVar = addedVarEvents[addedVarEvents.length - 1];
            const minLabel = latestVar?.minute
              ? formatMatchMinuteLabel(latestVar.minute, latestVar.extraMinute) || `${latestVar.minute}'`
              : m.elapsed
                ? formatMatchMinuteLabel(m.elapsed, m.elapsedExtra) || `${m.elapsed}'`
                : 'VAR';
            newAlerts.push({
              id: `var-${m.id}-${Date.now()}`,
              kind: 'var_disallowed',
              matchId: m.id,
              title: `Gol ANULADO por el VAR · ${m.homeTeam.shortCode} ${curHome}-${curAway} ${m.awayTeam.shortCode}`,
              subtitle: `${m.homeTeam.name} vs ${m.awayTeam.name}`,
              score: `${curHome} - ${curAway}`,
              leagueName: m.leagueName,
              minuteLabel: minLabel,
              scorer: latestVar?.player ? `Revisión VAR · ${latestVar.player}` : 'Revisión VAR · Gol anulado',
              scorerPhoto: latestVar?.playerPhoto ?? null,
              eventTeamLogo: m.homeTeam.logo,
              homeTeam: homeRef,
              awayTeam: awayRef,
              timestamp: nowIso,
              read: false,
            });
          }

          // Yellow cards
          const prevYellowSet = new Set(prev.yellowCardEventIds);
          const addedYellowEvents = events.filter(
            (e) => isYellowCardEvent(e) && !prevYellowSet.has(e.id),
          );
          if (curPrefs.yellowCards && addedYellowEvents.length > 0) {
            for (const yc of addedYellowEvents) {
              const cardTeam = yc.teamId === m.homeTeam.id ? m.homeTeam : m.awayTeam;
              const minLabel = formatMatchMinuteLabel(yc.minute, yc.extraMinute) || `${yc.minute}'`;
              newAlerts.push({
                id: `yc-${m.id}-${yc.id}-${Date.now()}`,
                kind: 'yellow_card',
                matchId: m.id,
                title: `Tarjeta Amarilla (${cardTeam.shortCode}) · ${yc.player}`,
                subtitle: `${m.homeTeam.name} vs ${m.awayTeam.name}`,
                score: `${curHome} - ${curAway}`,
                leagueName: m.leagueName,
                minuteLabel: minLabel,
                scorer: `${yc.player} · ${cardTeam.name}`,
                cardKind: 'yellow',
                scorerPhoto: yc.playerPhoto ?? null,
                eventTeamLogo: cardTeam.logo,
                homeTeam: homeRef,
                awayTeam: awayRef,
                timestamp: nowIso,
                read: false,
              });
            }
          }

          // Red cards & second yellows
          const prevRedSet = new Set(prev.redCardEventIds);
          const addedRedEvents = events.filter(
            (e) => isRedCardEvent(e) && !prevRedSet.has(e.id),
          );
          if ((curPrefs.redCards || curPrefs.yellowCards || curPrefs.important) && addedRedEvents.length > 0) {
            for (const rc of addedRedEvents) {
              const isSecond = isSecondYellowEvent(rc);
              if (isSecond && !curPrefs.redCards && !curPrefs.yellowCards) continue;
              if (!isSecond && !curPrefs.redCards && !curPrefs.important) continue;
              const rcTeam = rc.teamId === m.homeTeam.id ? m.homeTeam : m.awayTeam;
              const minLabel = formatMatchMinuteLabel(rc.minute, rc.extraMinute) || `${rc.minute}'`;
              newAlerts.push({
                id: `rc-${m.id}-${rc.id}-${Date.now()}`,
                kind: 'red_card',
                matchId: m.id,
                title: isSecond
                  ? `Segunda Amarilla (${rcTeam.shortCode}) · ${rc.player}`
                  : `Tarjeta Roja (${rcTeam.shortCode}) · ${rc.player}`,
                subtitle: `${m.homeTeam.name} vs ${m.awayTeam.name}`,
                score: `${curHome} - ${curAway}`,
                leagueName: m.leagueName,
                minuteLabel: minLabel,
                scorer: isSecond
                  ? `Doble amarilla: ${rc.player} · ${rcTeam.name}`
                  : `Expulsado: ${rc.player} · ${rcTeam.name}`,
                cardKind: isSecond ? 'second_yellow' : 'red',
                scorerPhoto: rc.playerPhoto ?? null,
                eventTeamLogo: rcTeam.logo,
                homeTeam: homeRef,
                awayTeam: awayRef,
                timestamp: nowIso,
                read: false,
              });
            }
          }

          // Kickoff transition (NS -> LIVE/1H)
          if (curPrefs.kickoff && prev.statusShort === 'NS' && LIVE_STATUSES.has(m.statusShort)) {
            newAlerts.push({
              id: `ko-${m.id}-${Date.now()}`,
              kind: 'kickoff',
              matchId: m.id,
              title: `Inicio del partido · ${m.homeTeam.shortCode} vs ${m.awayTeam.shortCode}`,
              subtitle: `${m.homeTeam.name} vs ${m.awayTeam.name}`,
              score: `${curHome} - ${curAway}`,
              leagueName: m.leagueName,
              minuteLabel: "1'",
              eventTeamLogo: m.homeTeam.logo,
              homeTeam: homeRef,
              awayTeam: awayRef,
              timestamp: nowIso,
              read: false,
            });
          }

          // Halftime
          if (curPrefs.halftime && prev.statusShort === '1H' && m.statusShort === 'HT') {
            newAlerts.push({
              id: `ht-${m.id}-${Date.now()}`,
              kind: 'halftime',
              matchId: m.id,
              title: `Descanso · ${m.homeTeam.shortCode} ${curHome}-${curAway} ${m.awayTeam.shortCode}`,
              subtitle: `${m.homeTeam.name} vs ${m.awayTeam.name}`,
              score: `${curHome} - ${curAway}`,
              leagueName: m.leagueName,
              minuteLabel: 'Descanso',
              eventTeamLogo: m.homeTeam.logo,
              homeTeam: homeRef,
              awayTeam: awayRef,
              timestamp: nowIso,
              read: false,
            });
          }

          // Second half start
          if (
            curPrefs.secondHalf &&
            (prev.statusShort === 'HT' || prev.statusShort === '1H') &&
            m.statusShort === '2H'
          ) {
            newAlerts.push({
              id: `2h-${m.id}-${Date.now()}`,
              kind: 'second_half',
              matchId: m.id,
              title: `Inicio 2.ª parte · ${m.homeTeam.shortCode} ${curHome}-${curAway} ${m.awayTeam.shortCode}`,
              subtitle: `${m.homeTeam.name} vs ${m.awayTeam.name}`,
              score: `${curHome} - ${curAway}`,
              leagueName: m.leagueName,
              minuteLabel: "46'",
              eventTeamLogo: m.homeTeam.logo,
              homeTeam: homeRef,
              awayTeam: awayRef,
              timestamp: nowIso,
              read: false,
            });
          }

          // Extra time & penalties
          if (curPrefs.important && prev.statusShort !== 'ET' && m.statusShort === 'ET') {
            newAlerts.push({
              id: `et-${m.id}-${Date.now()}`,
              kind: 'extra_time',
              matchId: m.id,
              title: `Prórroga en juego · ${m.homeTeam.shortCode} ${curHome}-${curAway} ${m.awayTeam.shortCode}`,
              subtitle: `${m.homeTeam.name} vs ${m.awayTeam.name}`,
              score: `${curHome} - ${curAway}`,
              leagueName: m.leagueName,
              minuteLabel: 'Prórroga',
              homeTeam: homeRef,
              awayTeam: awayRef,
              timestamp: nowIso,
              read: false,
            });
          }

          if (curPrefs.important && prev.statusShort !== 'P' && m.statusShort === 'P') {
            newAlerts.push({
              id: `pen-${m.id}-${Date.now()}`,
              kind: 'penalties',
              matchId: m.id,
              title: `Tanda de penaltis · ${m.homeTeam.shortCode} ${curHome}-${curAway} ${m.awayTeam.shortCode}`,
              subtitle: `${m.homeTeam.name} vs ${m.awayTeam.name}`,
              score: `${curHome} - ${curAway}`,
              leagueName: m.leagueName,
              minuteLabel: 'Penaltis',
              homeTeam: homeRef,
              awayTeam: awayRef,
              timestamp: nowIso,
              read: false,
            });
          }

          // Fulltime with definitive score, scorers & cards
          const wasFinished = FINISHED_STATUSES.has(prev.statusShort);
          const nowFinished = FINISHED_STATUSES.has(m.statusShort);
          if (curPrefs.fulltime && !wasFinished && nowFinished) {
            const digest = buildFulltimeDigest(m);
            newAlerts.push({
              id: `ft-${m.id}-${Date.now()}`,
              kind: 'fulltime',
              matchId: m.id,
              title: `Final del partido · ${m.homeTeam.shortCode} ${curHome}-${curAway} ${m.awayTeam.shortCode}`,
              subtitle: `${m.homeTeam.name} vs ${m.awayTeam.name}`,
              score: `${curHome} - ${curAway}`,
              leagueName: m.leagueName,
              minuteLabel: m.statusLabel || 'Final',
              scorersSummary: digest.scorersSummary,
              cardsSummary: digest.cardsSummary,
              eventTeamLogo: m.homeTeam.logo,
              homeTeam: homeRef,
              awayTeam: awayRef,
              timestamp: nowIso,
              read: false,
            });
          }
        }

        nextSnapshot.set(m.id, {
          homeScore: m.homeScore,
          awayScore: m.awayScore,
          statusShort: m.statusShort,
          goalEventIds: goalIds,
          yellowCardEventIds: yellowCardIds,
          redCardEventIds: redCardIds,
          varEventIds,
          lastMilestoneMinute: nextMilestone,
        });
      }

      prevSnapshotRef.current = nextSnapshot;
      hasSeededRef.current = true;

      for (const alert of newAlerts) {
        enqueueNotification(alert);
      }
    } catch {
      // ignore transient network errors on background polling
    }
  }, [enqueueNotification]);

  useEffect(() => {
    void pollMatches();
    if (isOffline) {
      const timers = toastTimersRef.current;
      return () => {
        timers.forEach((t) => clearTimeout(t));
        timers.clear();
      };
    }
    const id = setInterval(() => {
      void pollMatches();
    }, pollingIntervalMs);

    const timers = toastTimersRef.current;
    return () => {
      clearInterval(id);
      timers.forEach((t) => clearTimeout(t));
      timers.clear();
    };
  }, [pollMatches, isOffline, pollingIntervalMs]);

  // Real favorite-team news & transfers watcher (only emits new items detected after initial seed)
  useEffect(() => {
    if (isOffline || prefs.newsAlerts === false || favoriteTeamIds.length === 0) {
      return;
    }
    let cancelled = false;
    const favSet = new Set(favoriteTeamIds);

    const checkFavoriteNews = async () => {
      try {
        const [teamsRes, newsRes, transfersRes] = await Promise.all([
          fetchAllTeams().catch(() => null),
          fetchNews().catch(() => null),
          fetchTransfers().catch(() => null),
        ]);
        if (cancelled) return;

        const favTeamMap = new Map<string, NotificationTeamRef>();
        for (const t of teamsRes?.data ?? []) {
          if (favSet.has(t.id)) {
            favTeamMap.set(normalizePersonKey(t.name), {
              id: t.id,
              name: t.name,
              shortCode: t.shortCode,
              logo: t.logo,
            });
          }
        }
        for (const m of allMatches) {
          if (favSet.has(m.homeTeam.id)) {
            favTeamMap.set(normalizePersonKey(m.homeTeam.name), m.homeTeam);
          }
          if (favSet.has(m.awayTeam.id)) {
            favTeamMap.set(normalizePersonKey(m.awayTeam.name), m.awayTeam);
          }
        }
        if (favTeamMap.size === 0) return;

        const articles = newsRes?.data ?? [];
        const transfers = transfersRes?.data?.transfers ?? [];
        const nowIso = new Date().toISOString();

        if (!newsSeededRef.current) {
          for (const a of articles) notifiedNewsIdsRef.current.add(`news:${a.id}`);
          for (const tr of transfers) notifiedNewsIdsRef.current.add(`tr:${tr.id}`);
          newsSeededRef.current = true;
          return;
        }

        const findMatchedTeam = (text: string): NotificationTeamRef | undefined => {
          const norm = normalizePersonKey(text);
          for (const [key, ref] of favTeamMap.entries()) {
            if (key.length >= 3 && norm.includes(key)) return ref;
          }
          return undefined;
        };

        for (const a of articles.slice(0, 12)) {
          const key = `news:${a.id}`;
          if (notifiedNewsIdsRef.current.has(key)) continue;
          notifiedNewsIdsRef.current.add(key);
          const matchedTeam = findMatchedTeam(`${a.title} ${a.summary}`);
          if (matchedTeam) {
            enqueueNotification({
              id: `news-${a.id}-${Date.now()}`,
              kind: 'news',
              matchId: 0,
              title: `Noticia de ${matchedTeam.name}`,
              subtitle: a.title,
              score: a.category,
              leagueName: a.source,
              minuteLabel: 'Última hora',
              scorer: a.summary.slice(0, 90),
              eventTeamLogo: matchedTeam.logo,
              homeTeam: matchedTeam,
              timestamp: nowIso,
              read: false,
            });
          }
        }

        for (const tr of transfers.slice(0, 12)) {
          const key = `tr:${tr.id}`;
          if (notifiedNewsIdsRef.current.has(key)) continue;
          notifiedNewsIdsRef.current.add(key);
          const matchedTeam = findMatchedTeam(`${tr.playerName} ${tr.fromTeam} ${tr.toTeam}`);
          if (matchedTeam) {
            enqueueNotification({
              id: `tr-${tr.id}-${Date.now()}`,
              kind: 'news',
              matchId: 0,
              title: `Fichaje / Mercado · ${matchedTeam.name}`,
              subtitle: `${tr.playerName}: ${tr.fromTeam} → ${tr.toTeam}`,
              score: tr.fee || tr.type,
              leagueName: 'Mercado de transferencias',
              minuteLabel: 'Oficial',
              scorer: tr.headline || tr.leagueName,
              eventTeamLogo: matchedTeam.logo,
              homeTeam: matchedTeam,
              timestamp: nowIso,
              read: false,
            });
          }
        }
      } catch {
        // ignore transient errors
      }
    };

    void checkFavoriteNews();
    const timer = setInterval(() => {
      void checkFavoriteNews();
    }, 180_000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [isOffline, prefs.newsAlerts, favoriteTeamIds, allMatches, enqueueNotification]);

  const watchedMatches = useMemo(() => {
    const filtered = allMatches.filter(
      (m) =>
        favoriteMatchSet.has(m.id) ||
        favoriteTeamSet.has(m.homeTeam.id) ||
        favoriteTeamSet.has(m.awayTeam.id) ||
        (prefs.leagueAlerts && favoriteLeagueSet.has(m.leagueId)),
    );
    return filtered.sort((a, b) => {
      const rank = (m: Match) =>
        LIVE_STATUSES.has(m.statusShort) ? 0 : FINISHED_STATUSES.has(m.statusShort) ? 1 : 2;
      const ra = rank(a);
      const rb = rank(b);
      if (ra !== rb) return ra - rb;
      return a.kickoffTime.localeCompare(b.kickoffTime);
    });
  }, [allMatches, favoriteMatchSet, favoriteTeamSet, favoriteLeagueSet, prefs.leagueAlerts]);

  const dismissToast = useCallback((id: string) => {
    const timer = toastTimersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      toastTimersRef.current.delete(id);
    }
    setActiveToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const markAsRead = useCallback((id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n)),
    );
  }, []);

  const markAllRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const clearNotifications = useCallback(() => {
    setNotifications([]);
    setActiveToasts([]);
  }, []);

  const triggerTestAlert = useCallback(
    (kind: AlertKind = 'goal') => {
      const candidate =
        watchedMatches.find((m) => LIVE_STATUSES.has(m.statusShort)) ??
        watchedMatches[0] ??
        allMatches.find((m) => LIVE_STATUSES.has(m.statusShort)) ??
        allMatches[0];

      if (!candidate) return;

      const homeRef: NotificationTeamRef = {
        id: candidate.homeTeam.id,
        name: candidate.homeTeam.name,
        shortCode: candidate.homeTeam.shortCode,
        logo: candidate.homeTeam.logo,
      };
      const awayRef: NotificationTeamRef = {
        id: candidate.awayTeam.id,
        name: candidate.awayTeam.name,
        shortCode: candidate.awayTeam.shortCode,
        logo: candidate.awayTeam.logo,
      };

      const goals = (candidate.events ?? []).filter((e) => e.type === 'Goal');
      const yellows = (candidate.events ?? []).filter(isYellowCardEvent);
      const reds = (candidate.events ?? []).filter(isRedCardEvent);
      const lastGoal = goals[goals.length - 1];
      const lastYellow = yellows[yellows.length - 1];
      const lastRed = reds[reds.length - 1];
      const homeS = candidate.homeScore ?? 0;
      const awayS = candidate.awayScore ?? 0;

      if (kind === 'pre_match_15') {
        const localStart = formatMatchTime(candidate.kickoffIso, candidate.kickoffTime);
        enqueueNotification({
          id: `preview-pre15-${candidate.id}-${Date.now()}`,
          kind: 'pre_match_15',
          matchId: candidate.id,
          title: `[Prueba] Empieza en 15 min · ${candidate.homeTeam.shortCode} vs ${candidate.awayTeam.shortCode}`,
          subtitle: `${candidate.homeTeam.name} vs ${candidate.awayTeam.name}`,
          score: localStart,
          leagueName: candidate.leagueName,
          minuteLabel: '-15 min',
          scorer: `Hora local: ${localStart}`,
          eventTeamLogo: candidate.homeTeam.logo,
          homeTeam: homeRef,
          awayTeam: awayRef,
          timestamp: new Date().toISOString(),
          read: false,
        });
        return;
      }

      if (kind === 'var_disallowed') {
        enqueueNotification({
          id: `preview-var-${candidate.id}-${Date.now()}`,
          kind: 'var_disallowed',
          matchId: candidate.id,
          title: `[Prueba] Gol ANULADO por el VAR · ${candidate.homeTeam.shortCode} ${homeS}-${awayS} ${candidate.awayTeam.shortCode}`,
          subtitle: `${candidate.homeTeam.name} vs ${candidate.awayTeam.name}`,
          score: `${homeS} - ${awayS}`,
          leagueName: candidate.leagueName,
          minuteLabel: "58'",
          scorer: 'Revisión VAR · Posición antirreglamentaria',
          eventTeamLogo: candidate.homeTeam.logo,
          homeTeam: homeRef,
          awayTeam: awayRef,
          timestamp: new Date().toISOString(),
          read: false,
        });
        return;
      }

      if (kind === 'postponed_delayed') {
        enqueueNotification({
          id: `preview-pst-${candidate.id}-${Date.now()}`,
          kind: 'postponed_delayed',
          matchId: candidate.id,
          title: `[Prueba] Partido aplazado / retrasado · ${candidate.homeTeam.shortCode} vs ${candidate.awayTeam.shortCode}`,
          subtitle: `${candidate.homeTeam.name} vs ${candidate.awayTeam.name}`,
          score: 'Aplazado',
          leagueName: candidate.leagueName,
          minuteLabel: 'Aviso oficial',
          scorer: 'Cambio de horario comunicado por la competición',
          eventTeamLogo: candidate.homeTeam.logo,
          homeTeam: homeRef,
          awayTeam: awayRef,
          timestamp: new Date().toISOString(),
          read: false,
        });
        return;
      }

      if (kind === 'minute_update') {
        enqueueNotification({
          id: `preview-min-${candidate.id}-${Date.now()}`,
          kind: 'minute_update',
          matchId: candidate.id,
          title: `[Prueba] Minuto 60' · ${candidate.homeTeam.shortCode} ${homeS}-${awayS} ${candidate.awayTeam.shortCode}`,
          subtitle: `${candidate.homeTeam.name} vs ${candidate.awayTeam.name}`,
          score: `${homeS} - ${awayS}`,
          leagueName: candidate.leagueName,
          minuteLabel: "60'",
          eventTeamLogo: candidate.homeTeam.logo,
          homeTeam: homeRef,
          awayTeam: awayRef,
          timestamp: new Date().toISOString(),
          read: false,
        });
        return;
      }

      if (kind === 'yellow_card') {
        const cardTeam =
          lastYellow?.teamId === candidate.awayTeam.id ? candidate.awayTeam : candidate.homeTeam;
        enqueueNotification({
          id: `preview-yc-${candidate.id}-${Date.now()}`,
          kind: 'yellow_card',
          matchId: candidate.id,
          title: `[Prueba] Tarjeta Amarilla (${cardTeam.shortCode}) · ${lastYellow?.player ?? 'Jugador ejemplo'}`,
          subtitle: `${candidate.homeTeam.name} vs ${candidate.awayTeam.name}`,
          score: `${homeS} - ${awayS}`,
          leagueName: candidate.leagueName,
          minuteLabel: lastYellow ? `${lastYellow.minute}'` : "38'",
          scorer: `${lastYellow?.player ?? 'Jugador'} · ${cardTeam.name}`,
          cardKind: 'yellow',
          scorerPhoto: lastYellow?.playerPhoto ?? null,
          eventTeamLogo: cardTeam.logo,
          homeTeam: homeRef,
          awayTeam: awayRef,
          timestamp: new Date().toISOString(),
          read: false,
        });
        return;
      }

      if (kind === 'red_card') {
        const rcTeam =
          lastRed?.teamId === candidate.homeTeam.id ? candidate.homeTeam : candidate.awayTeam;
        const isSecond = lastRed ? isSecondYellowEvent(lastRed) : false;
        enqueueNotification({
          id: `preview-rc-${candidate.id}-${Date.now()}`,
          kind: 'red_card',
          matchId: candidate.id,
          title: isSecond
            ? `[Prueba] Segunda Amarilla (${rcTeam.shortCode}) · ${lastRed?.player ?? 'Jugador'}`
            : `[Prueba] Tarjeta Roja (${rcTeam.shortCode}) · ${lastRed?.player ?? 'Jugador'}`,
          subtitle: `${candidate.homeTeam.name} vs ${candidate.awayTeam.name}`,
          score: `${homeS} - ${awayS}`,
          leagueName: candidate.leagueName,
          minuteLabel: lastRed ? `${lastRed.minute}'` : "64'",
          scorer: isSecond
            ? `Doble amarilla: ${lastRed?.player ?? 'Jugador'} · ${rcTeam.name}`
            : `Expulsado: ${lastRed?.player ?? 'Jugador'} · ${rcTeam.name}`,
          cardKind: isSecond ? 'second_yellow' : 'red',
          scorerPhoto: lastRed?.playerPhoto ?? null,
          eventTeamLogo: rcTeam.logo,
          homeTeam: homeRef,
          awayTeam: awayRef,
          timestamp: new Date().toISOString(),
          read: false,
        });
        return;
      }

      if (kind === 'fulltime') {
        const digest = buildFulltimeDigest(candidate);
        enqueueNotification({
          id: `preview-ft-${candidate.id}-${Date.now()}`,
          kind: 'fulltime',
          matchId: candidate.id,
          title: `[Prueba] Final del partido · ${candidate.homeTeam.shortCode} ${homeS}-${awayS} ${candidate.awayTeam.shortCode}`,
          subtitle: `${candidate.homeTeam.name} vs ${candidate.awayTeam.name}`,
          score: `${homeS} - ${awayS}`,
          leagueName: candidate.leagueName,
          minuteLabel: 'Final del partido',
          scorersSummary: digest.scorersSummary ?? (lastGoal ? `${lastGoal.player} ${lastGoal.minute}'` : 'Según acta oficial'),
          cardsSummary: digest.cardsSummary ?? 'Sin tarjetas registradas en este avance',
          eventTeamLogo: candidate.homeTeam.logo,
          homeTeam: homeRef,
          awayTeam: awayRef,
          timestamp: new Date().toISOString(),
          read: false,
        });
        return;
      }

      if (kind === 'kickoff') {
        enqueueNotification({
          id: `preview-ko-${candidate.id}-${Date.now()}`,
          kind: 'kickoff',
          matchId: candidate.id,
          title: `[Prueba] Inicio del partido · ${candidate.leagueName}`,
          subtitle: `${candidate.homeTeam.name} vs ${candidate.awayTeam.name}`,
          score: `${homeS} - ${awayS}`,
          leagueName: candidate.leagueName,
          minuteLabel: "1'",
          eventTeamLogo: candidate.homeTeam.logo,
          homeTeam: homeRef,
          awayTeam: awayRef,
          timestamp: new Date().toISOString(),
          read: false,
        });
        return;
      }

      if (kind === 'lineup') {
        enqueueNotification({
          id: `preview-lineup-${candidate.id}-${Date.now()}`,
          kind: 'lineup',
          matchId: candidate.id,
          title: `[Prueba] Alineaciones confirmadas · ${candidate.homeTeam.shortCode} vs ${candidate.awayTeam.shortCode}`,
          subtitle: `${candidate.homeTeam.name} vs ${candidate.awayTeam.name}`,
          score: 'XI Oficial',
          leagueName: candidate.leagueName,
          minuteLabel: 'Previa',
          scorer: 'Onces titulares disponibles en HYMKOORA',
          eventTeamLogo: candidate.homeTeam.logo,
          homeTeam: homeRef,
          awayTeam: awayRef,
          timestamp: new Date().toISOString(),
          read: false,
        });
        return;
      }

      if (kind === 'news') {
        enqueueNotification({
          id: `preview-news-${candidate.id}-${Date.now()}`,
          kind: 'news',
          matchId: candidate.id,
          title: `[Prueba] Noticia importante · ${candidate.leagueName}`,
          subtitle: `Actualidad de ${candidate.homeTeam.name} y ${candidate.awayTeam.name}`,
          score: 'Última hora',
          leagueName: candidate.leagueName,
          minuteLabel: 'Noticias',
          scorer: 'Resumen verificado en Noticias HYMKOORA',
          eventTeamLogo: candidate.homeTeam.logo,
          homeTeam: homeRef,
          awayTeam: awayRef,
          timestamp: new Date().toISOString(),
          read: false,
        });
        return;
      }

      if (kind === 'halftime' || kind === 'second_half' || kind === 'extra_time' || kind === 'penalties') {
        const label =
          kind === 'halftime'
            ? 'Descanso'
            : kind === 'second_half'
              ? 'Inicio 2.ª parte'
              : kind === 'extra_time'
                ? 'Prórroga en juego'
                : 'Tanda de penaltis';
        enqueueNotification({
          id: `preview-${kind}-${candidate.id}-${Date.now()}`,
          kind,
          matchId: candidate.id,
          title: `[Prueba] ${label} · ${candidate.homeTeam.shortCode} ${homeS}-${awayS} ${candidate.awayTeam.shortCode}`,
          subtitle: `${candidate.homeTeam.name} vs ${candidate.awayTeam.name}`,
          score: `${homeS} - ${awayS}`,
          leagueName: candidate.leagueName,
          minuteLabel:
            kind === 'halftime'
              ? 'Descanso'
              : kind === 'second_half'
                ? "46'"
                : kind === 'extra_time'
                  ? 'Prórroga'
                  : 'Penaltis',
          eventTeamLogo: candidate.homeTeam.logo,
          homeTeam: homeRef,
          awayTeam: awayRef,
          timestamp: new Date().toISOString(),
          read: false,
        });
        return;
      }

      const scoringTeam =
        lastGoal?.teamId === candidate.awayTeam.id ? candidate.awayTeam : candidate.homeTeam;
      const gTypeLabel = formatGoalTypeLabel(lastGoal?.goalType);
      enqueueNotification({
        id: `preview-goal-${candidate.id}-${Date.now()}`,
        kind: 'goal',
        matchId: candidate.id,
        title: `[Prueba] ¡GOOOOOOL! · ${candidate.homeTeam.shortCode} ${homeS}-${awayS} ${candidate.awayTeam.shortCode}`,
        subtitle: `${candidate.homeTeam.name} ${homeS}-${awayS} ${candidate.awayTeam.name}`,
        score: `${homeS} - ${awayS}`,
        leagueName: candidate.leagueName,
        minuteLabel: lastGoal?.minute
          ? formatMatchMinuteLabel(lastGoal.minute, lastGoal.extraMinute) || `${lastGoal.minute}'`
          : candidate.elapsed
            ? formatMatchMinuteLabel(candidate.elapsed, candidate.elapsedExtra) || `${candidate.elapsed}'`
            : "75'",
        scorer: `Gol de: ${lastGoal?.player ?? scoringTeam.name}${gTypeLabel ? ` (${gTypeLabel})` : ''}`,
        goalType: lastGoal?.goalType ?? 'jugada',
        scorerPhoto: lastGoal?.playerPhoto ?? null,
        eventTeamLogo: scoringTeam.logo,
        homeTeam: homeRef,
        awayTeam: awayRef,
        timestamp: new Date().toISOString(),
        read: false,
      });
    },
    [allMatches, watchedMatches, enqueueNotification],
  );

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications],
  );

  const contextValue = useMemo<LiveNotificationsContextValue>(
    () => ({
      notifications,
      activeToasts,
      watchedMatches,
      unreadCount,
      prefs,
      soundEnabled: prefs.sound,
      leagueAlertsEnabled: prefs.leagueAlerts,
      pushSupported,
      pushPermission,
      pushEnabled: prefs.push,
      pushBusy,
      backgroundPushReady: Boolean(pushEndpoint),
      fcmToken,
      pushEndpoint,
      pushStatusMessage,
      updatePref,
      toggleSound,
      toggleLeagueAlerts,
      requestPushPermission,
      togglePushNotifications,
      sendDevicePushTest,
      clearPushStatusMessage,
      dismissToast,
      markAsRead,
      markAllRead,
      clearNotifications,
      triggerTestAlert,
    }),
    [
      notifications,
      activeToasts,
      watchedMatches,
      unreadCount,
      prefs,
      pushSupported,
      pushPermission,
      pushBusy,
      pushEndpoint,
      fcmToken,
      pushStatusMessage,
      updatePref,
      toggleSound,
      toggleLeagueAlerts,
      requestPushPermission,
      togglePushNotifications,
      sendDevicePushTest,
      clearPushStatusMessage,
      dismissToast,
      markAsRead,
      markAllRead,
      clearNotifications,
      triggerTestAlert,
    ],
  );

  return (
    <LiveNotificationsContext.Provider value={contextValue}>
      {children}
    </LiveNotificationsContext.Provider>
  );
}

export function useLiveNotifications(): LiveNotificationsContextValue {
  const ctx = useContext(LiveNotificationsContext);
  if (!ctx) {
    throw new Error('useLiveNotifications debe usarse dentro de LiveNotificationsProvider');
  }
  return ctx;
}
