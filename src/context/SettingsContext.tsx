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
import {
  OperationType,
  db,
  handleFirestoreError,
  isClientNetworkOffline,
  isFirestoreOfflineError,
} from '../lib/firebase';
import { clearOfflineResponses } from '../lib/offlineCache';
import { SUPPORTED_LANGUAGES, type SupportedLang, type TimeFormatMode } from '../lib/i18n';
import { useAuth } from './AuthContext';
import { useLocale, type DateFormatMode } from './LocaleContext';
import { useTheme, type ThemeMode } from './ThemeContext';

export type AccentPreset = 'electric-blue' | 'black-contrast' | 'ice-white';
export type TextSizeMode = 'small' | 'normal' | 'large';
export type LayoutDensityMode = 'compact' | 'comfortable';
export type FootballScopeMode = 'all' | 'men' | 'women';
export type CookieConsentMode = 'all' | 'essential' | 'custom';
export type PerformanceMode = 'balanced' | 'turbo' | 'eco';
export type CloudSyncStatus = 'synced' | 'saving' | 'local-only' | 'offline';

export interface AppSettings {
  customTimeZone: string;
  accentPreset: AccentPreset;
  textSize: TextSizeMode;
  layoutDensity: LayoutDensityMode;
  animationsEnabled: boolean;
  footballScope: FootballScopeMode;
  favoriteNationalTeamIds: string[];
  tvCountryCode: string;
  favoriteTvChannels: string[];
  favoriteTvPlatforms: string[];
  cookieConsent: CookieConsentMode;
  analyticsConsent: boolean;
  dataSaver: boolean;
  performanceMode: PerformanceMode;
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
  customTimeZone: '',
  accentPreset: 'electric-blue',
  textSize: 'normal',
  layoutDensity: 'comfortable',
  animationsEnabled: true,
  footballScope: 'all',
  favoriteNationalTeamIds: ['ESP', 'MAR', 'ARG'],
  tvCountryCode: '',
  favoriteTvChannels: ['Movistar Plus+', 'RTVE Play / Teledeporte', 'DAZN España'],
  favoriteTvPlatforms: ['movistar', 'rtve', 'dazn'],
  cookieConsent: 'all',
  analyticsConsent: true,
  dataSaver: false,
  performanceMode: 'balanced',
};

const APP_SETTINGS_STORAGE_KEY = 'hymkoora_app_settings_v1';

function sanitizeStringList(raw: unknown, maxLen: number, maxItemLen: number, fallback: string[]): string[] {
  if (!Array.isArray(raw)) return fallback;
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim().slice(0, maxItemLen);
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
    if (out.length >= maxLen) break;
  }
  return out;
}

function sanitizeAppSettings(raw: Partial<AppSettings> | null | undefined): AppSettings {
  if (!raw || typeof raw !== 'object') return DEFAULT_APP_SETTINGS;
  return {
    customTimeZone:
      typeof raw.customTimeZone === 'string' ? raw.customTimeZone.trim().slice(0, 80) : '',
    accentPreset:
      raw.accentPreset === 'black-contrast' || raw.accentPreset === 'ice-white'
        ? raw.accentPreset
        : 'electric-blue',
    textSize:
      raw.textSize === 'small' || raw.textSize === 'large' ? raw.textSize : 'normal',
    layoutDensity:
      raw.layoutDensity === 'compact' ? 'compact' : 'comfortable',
    animationsEnabled:
      typeof raw.animationsEnabled === 'boolean' ? raw.animationsEnabled : true,
    footballScope:
      raw.footballScope === 'men' || raw.footballScope === 'women' ? raw.footballScope : 'all',
    favoriteNationalTeamIds: sanitizeStringList(
      raw.favoriteNationalTeamIds,
      60,
      40,
      DEFAULT_APP_SETTINGS.favoriteNationalTeamIds,
    ),
    tvCountryCode:
      typeof raw.tvCountryCode === 'string' ? raw.tvCountryCode.trim().toUpperCase().slice(0, 8) : '',
    favoriteTvChannels: sanitizeStringList(
      raw.favoriteTvChannels,
      40,
      80,
      DEFAULT_APP_SETTINGS.favoriteTvChannels,
    ),
    favoriteTvPlatforms: sanitizeStringList(
      raw.favoriteTvPlatforms,
      20,
      60,
      DEFAULT_APP_SETTINGS.favoriteTvPlatforms,
    ),
    cookieConsent:
      raw.cookieConsent === 'essential' || raw.cookieConsent === 'custom'
        ? raw.cookieConsent
        : 'all',
    analyticsConsent:
      typeof raw.analyticsConsent === 'boolean' ? raw.analyticsConsent : true,
    dataSaver: typeof raw.dataSaver === 'boolean' ? raw.dataSaver : false,
    performanceMode:
      raw.performanceMode === 'turbo' || raw.performanceMode === 'eco'
        ? raw.performanceMode
        : 'balanced',
  };
}

function readInitialAppSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(APP_SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_APP_SETTINGS;
    return sanitizeAppSettings(JSON.parse(raw) as Partial<AppSettings>);
  } catch {
    return DEFAULT_APP_SETTINGS;
  }
}

interface RemoteAppSettingsPayload extends AppSettings {
  lang?: SupportedLang;
  zoneId?: string;
  timeFormat?: TimeFormatMode;
  dateFormat?: DateFormatMode;
  theme?: ThemeMode;
}

interface SettingsContextValue {
  settings: AppSettings;
  syncStatus: CloudSyncStatus;
  lastSavedAt: string | null;
  pollingIntervalMs: number;
  updateSetting: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
  updateSettings: (patch: Partial<AppSettings>) => void;
  toggleFavoriteNationalTeam: (code: string) => void;
  toggleFavoriteTvChannel: (channelName: string) => void;
  toggleFavoriteTvPlatform: (platformId: string) => void;
  resetAllSettings: () => void;
  clearLocalAppCache: () => Promise<void>;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const { user, authReady, userDocData, userDocLoaded } = useAuth();
  const {
    lang,
    zoneId,
    timeFormat,
    dateFormat,
    savePreferences,
    resetPreferences,
  } = useLocale();
  const { theme, setTheme } = useTheme();

  const [settings, setSettings] = useState<AppSettings>(() => readInitialAppSettings());
  const [syncStatus, setSyncStatus] = useState<CloudSyncStatus>('local-only');
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);

  const lastSerializedPayloadRef = useRef<string>('');
  const hydratingRemoteRef = useRef<boolean>(false);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Persist locally & apply global DOM classes/variables immediately
  useEffect(() => {
    try {
      localStorage.setItem(APP_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // ignore quota errors
    }

    const root = document.documentElement;
    root.style.fontSize =
      settings.textSize === 'small' ? '14px' : settings.textSize === 'large' ? '18px' : '16px';
    root.setAttribute('data-text-size', settings.textSize);
    root.setAttribute('data-hym-accent', settings.accentPreset);

    if (settings.layoutDensity === 'compact') {
      root.classList.add('hym-density-compact');
    } else {
      root.classList.remove('hym-density-compact');
    }

    if (settings.animationsEnabled) {
      root.classList.remove('hym-no-animations');
    } else {
      root.classList.add('hym-no-animations');
    }
  }, [settings]);

  // Build unified payload synchronized to users/{uid}.appSettings
  const buildCloudPayload = useCallback(
    (s: AppSettings): RemoteAppSettingsPayload => ({
      lang,
      zoneId: zoneId.slice(0, 80),
      customTimeZone: s.customTimeZone.slice(0, 80),
      timeFormat,
      dateFormat,
      theme,
      accentPreset: s.accentPreset,
      textSize: s.textSize,
      layoutDensity: s.layoutDensity,
      animationsEnabled: s.animationsEnabled,
      footballScope: s.footballScope,
      favoriteNationalTeamIds: sanitizeStringList(s.favoriteNationalTeamIds, 60, 40, []),
      tvCountryCode: s.tvCountryCode.slice(0, 8),
      favoriteTvChannels: sanitizeStringList(s.favoriteTvChannels, 40, 80, []),
      favoriteTvPlatforms: sanitizeStringList(s.favoriteTvPlatforms, 20, 60, []),
      cookieConsent: s.cookieConsent,
      analyticsConsent: s.analyticsConsent,
      dataSaver: s.dataSaver,
      performanceMode: s.performanceMode,
    }),
    [lang, zoneId, timeFormat, dateFormat, theme],
  );

  // Hydrate remote appSettings from shared AuthContext snapshot when signed in
  useEffect(() => {
    if (!authReady || !user) {
      setSyncStatus('local-only');
      return;
    }
    if (isClientNetworkOffline()) {
      setSyncStatus('offline');
      return;
    }
    if (!userDocLoaded || !userDocData) {
      return;
    }

    const data = userDocData as { appSettings?: Partial<RemoteAppSettingsPayload> };
    if (!data.appSettings || typeof data.appSettings !== 'object') {
      setSyncStatus('synced');
      return;
    }

    const remote = data.appSettings;
    const sanitizedApp = sanitizeAppSettings(remote);

    hydratingRemoteRef.current = true;
    setSettings(sanitizedApp);

    const nextLang = SUPPORTED_LANGUAGES.some((l) => l.code === remote.lang)
      ? (remote.lang as SupportedLang)
      : lang;
    const nextZone =
      typeof remote.zoneId === 'string' && remote.zoneId.trim() ? remote.zoneId : zoneId;
    const nextTimeFmt: TimeFormatMode =
      remote.timeFormat === '12h' || remote.timeFormat === '24h' ? remote.timeFormat : timeFormat;
    const nextDateFmt: DateFormatMode =
      remote.dateFormat === 'auto' ||
      remote.dateFormat === 'dd/mm/yyyy' ||
      remote.dateFormat === 'mm/dd/yyyy' ||
      remote.dateFormat === 'yyyy-mm-dd'
        ? remote.dateFormat
        : dateFormat;

    if (
      nextLang !== lang ||
      nextZone !== zoneId ||
      nextTimeFmt !== timeFormat ||
      nextDateFmt !== dateFormat
    ) {
      savePreferences({
        lang: nextLang,
        zoneId: nextZone,
        timeFormat: nextTimeFmt,
        dateFormat: nextDateFmt,
      });
    }

    if ((remote.theme === 'dark' || remote.theme === 'light') && remote.theme !== theme) {
      setTheme(remote.theme);
    }

    const mergedPayload: RemoteAppSettingsPayload = {
      lang: nextLang,
      zoneId: nextZone.slice(0, 80),
      customTimeZone: sanitizedApp.customTimeZone,
      timeFormat: nextTimeFmt,
      dateFormat: nextDateFmt,
      theme: remote.theme === 'light' || remote.theme === 'dark' ? remote.theme : theme,
      accentPreset: sanitizedApp.accentPreset,
      textSize: sanitizedApp.textSize,
      layoutDensity: sanitizedApp.layoutDensity,
      animationsEnabled: sanitizedApp.animationsEnabled,
      footballScope: sanitizedApp.footballScope,
      favoriteNationalTeamIds: sanitizedApp.favoriteNationalTeamIds,
      tvCountryCode: sanitizedApp.tvCountryCode,
      favoriteTvChannels: sanitizedApp.favoriteTvChannels,
      favoriteTvPlatforms: sanitizedApp.favoriteTvPlatforms,
      cookieConsent: sanitizedApp.cookieConsent,
      analyticsConsent: sanitizedApp.analyticsConsent,
      dataSaver: sanitizedApp.dataSaver,
      performanceMode: sanitizedApp.performanceMode,
    };
    lastSerializedPayloadRef.current = JSON.stringify(mergedPayload);
    setSyncStatus('synced');
    const t = setTimeout(() => {
      hydratingRemoteRef.current = false;
    }, 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, user, userDocData, userDocLoaded]);

  // Debounced auto-save to Firestore whenever local settings/locale/theme change
  useEffect(() => {
    const payload = buildCloudPayload(settings);
    const serialized = JSON.stringify(payload);
    setLastSavedAt(new Date().toISOString());

    if (hydratingRemoteRef.current) return;
    if (!authReady || !user) {
      setSyncStatus('local-only');
      return;
    }
    if (isClientNetworkOffline()) {
      setSyncStatus('offline');
      return;
    }
    if (!userDocLoaded) {
      return;
    }
    if (serialized === lastSerializedPayloadRef.current) {
      return;
    }

    setSyncStatus('saving');
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);

    saveTimerRef.current = setTimeout(() => {
      const userPath = `users/${user.uid}`;
      void updateDoc(doc(db, 'users', user.uid), {
        appSettings: payload,
        updatedAt: serverTimestamp(),
      })
        .then(() => {
          lastSerializedPayloadRef.current = serialized;
          setSyncStatus('synced');
        })
        .catch((err) => {
          if (isFirestoreOfflineError(err)) {
            setSyncStatus('offline');
            return;
          }
          try {
            handleFirestoreError(err, OperationType.UPDATE, userPath);
          } catch {
            setSyncStatus('offline');
          }
        });
    }, 350);

    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [settings, authReady, user, buildCloudPayload]);

  const updateSetting = useCallback(
    <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
      setSettings((prev) => sanitizeAppSettings({ ...prev, [key]: value }));
    },
    [],
  );

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => sanitizeAppSettings({ ...prev, ...patch }));
  }, []);

  const toggleFavoriteNationalTeam = useCallback((code: string) => {
    const clean = code.trim().toUpperCase().slice(0, 40);
    if (!clean) return;
    setSettings((prev) => {
      const exists = prev.favoriteNationalTeamIds.includes(clean);
      const next = exists
        ? prev.favoriteNationalTeamIds.filter((c) => c !== clean)
        : [...prev.favoriteNationalTeamIds, clean].slice(0, 60);
      return { ...prev, favoriteNationalTeamIds: next };
    });
  }, []);

  const toggleFavoriteTvChannel = useCallback((channelName: string) => {
    const clean = channelName.trim().slice(0, 80);
    if (!clean) return;
    setSettings((prev) => {
      const exists = prev.favoriteTvChannels.includes(clean);
      const next = exists
        ? prev.favoriteTvChannels.filter((c) => c !== clean)
        : [...prev.favoriteTvChannels, clean].slice(0, 40);
      return { ...prev, favoriteTvChannels: next };
    });
  }, []);

  const toggleFavoriteTvPlatform = useCallback((platformId: string) => {
    const clean = platformId.trim().slice(0, 60);
    if (!clean) return;
    setSettings((prev) => {
      const exists = prev.favoriteTvPlatforms.includes(clean);
      const next = exists
        ? prev.favoriteTvPlatforms.filter((c) => c !== clean)
        : [...prev.favoriteTvPlatforms, clean].slice(0, 20);
      return { ...prev, favoriteTvPlatforms: next };
    });
  }, []);

  const resetAllSettings = useCallback(() => {
    resetPreferences();
    setTheme('dark');
    setSettings(DEFAULT_APP_SETTINGS);
  }, [resetPreferences, setTheme]);

  const clearLocalAppCache = useCallback(async () => {
    await clearOfflineResponses();
    setLastSavedAt(new Date().toISOString());
  }, []);

  const pollingIntervalMs = useMemo(() => {
    if (settings.dataSaver || settings.performanceMode === 'eco') return 45_000;
    if (settings.performanceMode === 'turbo') return 10_000;
    return 15_000;
  }, [settings.dataSaver, settings.performanceMode]);

  const value = useMemo<SettingsContextValue>(
    () => ({
      settings,
      syncStatus,
      lastSavedAt,
      pollingIntervalMs,
      updateSetting,
      updateSettings,
      toggleFavoriteNationalTeam,
      toggleFavoriteTvChannel,
      toggleFavoriteTvPlatform,
      resetAllSettings,
      clearLocalAppCache,
    }),
    [
      settings,
      syncStatus,
      lastSavedAt,
      pollingIntervalMs,
      updateSetting,
      updateSettings,
      toggleFavoriteNationalTeam,
      toggleFavoriteTvChannel,
      toggleFavoriteTvPlatform,
      resetAllSettings,
      clearLocalAppCache,
    ],
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) {
    throw new Error('useSettings debe usarse dentro de SettingsProvider');
  }
  return ctx;
}
