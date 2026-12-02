import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  formatTimeForLocale,
  SUPPORTED_LANGUAGES,
  TRANSLATIONS,
  WORLD_TIMEZONE_PRESETS,
  type SupportedLang,
  type TimeFormatMode,
  type TimeZonePreset,
  type TranslationKey,
} from '../lib/i18n';

export type DateFormatMode = 'auto' | 'dd/mm/yyyy' | 'mm/dd/yyyy' | 'yyyy-mm-dd';

export interface StoredLocalePreferences {
  lang: SupportedLang;
  zoneId: string;
  timeFormat: TimeFormatMode;
  dateFormat?: DateFormatMode;
}

export const DEFAULT_LOCALE_PREFERENCES: StoredLocalePreferences = {
  lang: 'es',
  zoneId: 'auto',
  timeFormat: '24h',
  dateFormat: 'auto',
};

interface LocaleContextValue {
  lang: SupportedLang;
  setLang: (lang: SupportedLang) => void;
  zoneId: string;
  setZoneId: (zoneId: string) => void;
  timeFormat: TimeFormatMode;
  setTimeFormat: (format: TimeFormatMode) => void;
  dateFormat: DateFormatMode;
  setDateFormat: (format: DateFormatMode) => void;
  savePreferences: (prefs: StoredLocalePreferences) => void;
  resetPreferences: () => void;
  activeZone: TimeZonePreset;
  resolvedTimeZone: string;
  broadcastCountryCode: string;
  isRtl: boolean;
  intlLocale: string;
  t: (key: TranslationKey) => string;
  formatMatchTime: (kickoffIso: string, fallbackKickoff: string) => string;
  formatMatchDate: (dateInput: string | Date) => string;
  formatMatchDateTime: (iso: string) => string;
  formatClockTime: (dateInput: string | Date, includeSeconds?: boolean) => string;
}

const PREFS_STORAGE_KEY = 'hymkoora_preferences_v1';
const LANG_STORAGE_KEY = 'hymkoora_lang_v1';
const ZONE_STORAGE_KEY = 'hymkoora_timezone_v1';
const TIME_FORMAT_STORAGE_KEY = 'hymkoora_time_format_v1';
const DATE_FORMAT_STORAGE_KEY = 'hymkoora_date_format_v1';

const LocaleContext = createContext<LocaleContextValue | undefined>(undefined);

export function detectDeviceTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Madrid';
  } catch {
    return 'Europe/Madrid';
  }
}

export function isValidIanaTimeZone(tz: string): boolean {
  if (!tz || typeof tz !== 'string' || tz === 'auto') return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz }).format(new Date());
    return true;
  } catch {
    return false;
  }
}

function isValidZoneSelection(zoneId: unknown): zoneId is string {
  if (typeof zoneId !== 'string') return false;
  if (WORLD_TIMEZONE_PRESETS.some((z) => z.id === zoneId)) return true;
  if (zoneId.startsWith('custom:')) {
    return isValidIanaTimeZone(zoneId.slice(7));
  }
  return false;
}

function isValidDateFormat(fmt: unknown): fmt is DateFormatMode {
  return fmt === 'auto' || fmt === 'dd/mm/yyyy' || fmt === 'mm/dd/yyyy' || fmt === 'yyyy-mm-dd';
}

function inferCountryCodeFromTimeZone(tz: string): string {
  const lower = tz.toLowerCase();
  if (lower.includes('casablanca') || lower.includes('africa/el_aaiun')) return 'MA';
  if (lower.includes('london')) return 'GB';
  if (lower.includes('paris')) return 'FR';
  if (lower.includes('rome')) return 'IT';
  if (lower.includes('berlin')) return 'DE';
  if (lower.includes('lisbon') || lower.includes('azores') || lower.includes('madeira')) return 'PT';
  if (lower.includes('buenos_aires') || lower.includes('argentina')) return 'AR';
  if (
    lower.includes('sao_paulo') ||
    lower.includes('manaus') ||
    lower.includes('fortaleza') ||
    lower.includes('rio_branco') ||
    lower.includes('bahia') ||
    lower.includes('recife') ||
    lower.includes('belem')
  ) {
    return 'BR';
  }
  if (
    lower.includes('mexico') ||
    lower.includes('cancun') ||
    lower.includes('mazatlan') ||
    lower.includes('tijuana') ||
    lower.includes('monterrey') ||
    lower.includes('chihuahua') ||
    lower.includes('merida')
  ) {
    return 'MX';
  }
  if (
    lower.includes('new_york') ||
    lower.includes('los_angeles') ||
    lower.includes('chicago') ||
    lower.includes('denver') ||
    lower.includes('anchorage') ||
    lower.includes('honolulu') ||
    lower.includes('phoenix') ||
    lower.includes('detroit')
  ) {
    return 'US';
  }
  if (lower.includes('riyadh')) return 'SA';
  if (lower.includes('tokyo')) return 'JP';
  return 'ES';
}

function readInitialPreferences(): Required<StoredLocalePreferences> {
  try {
    const rawUnified = localStorage.getItem(PREFS_STORAGE_KEY);
    if (rawUnified) {
      const parsed = JSON.parse(rawUnified) as Partial<StoredLocalePreferences>;
      const validLang = SUPPORTED_LANGUAGES.some((l) => l.code === parsed.lang)
        ? (parsed.lang as SupportedLang)
        : DEFAULT_LOCALE_PREFERENCES.lang;
      const validZone = isValidZoneSelection(parsed.zoneId)
        ? parsed.zoneId
        : DEFAULT_LOCALE_PREFERENCES.zoneId;
      const validFormat: TimeFormatMode = parsed.timeFormat === '12h' ? '12h' : '24h';
      const validDateFormat: DateFormatMode = isValidDateFormat(parsed.dateFormat)
        ? parsed.dateFormat
        : 'auto';
      return { lang: validLang, zoneId: validZone, timeFormat: validFormat, dateFormat: validDateFormat };
    }
  } catch {
    // fallback to individual legacy keys
  }

  let lang: SupportedLang = DEFAULT_LOCALE_PREFERENCES.lang;
  let zoneId: string = DEFAULT_LOCALE_PREFERENCES.zoneId;
  let timeFormat: TimeFormatMode = DEFAULT_LOCALE_PREFERENCES.timeFormat;
  let dateFormat: DateFormatMode = 'auto';

  try {
    const savedLang = localStorage.getItem(LANG_STORAGE_KEY) as SupportedLang | null;
    if (savedLang && SUPPORTED_LANGUAGES.some((l) => l.code === savedLang)) {
      lang = savedLang;
    }
    const savedZone = localStorage.getItem(ZONE_STORAGE_KEY);
    if (isValidZoneSelection(savedZone)) {
      zoneId = savedZone;
    }
    const savedFormat = localStorage.getItem(TIME_FORMAT_STORAGE_KEY);
    if (savedFormat === '12h' || savedFormat === '24h') {
      timeFormat = savedFormat;
    }
    const savedDateFormat = localStorage.getItem(DATE_FORMAT_STORAGE_KEY);
    if (isValidDateFormat(savedDateFormat)) {
      dateFormat = savedDateFormat;
    }
  } catch {
    // ignore storage failure
  }

  return { lang, zoneId, timeFormat, dateFormat };
}

function persistPreferences(prefs: Required<StoredLocalePreferences>) {
  try {
    localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
    localStorage.setItem(LANG_STORAGE_KEY, prefs.lang);
    localStorage.setItem(ZONE_STORAGE_KEY, prefs.zoneId);
    localStorage.setItem(TIME_FORMAT_STORAGE_KEY, prefs.timeFormat);
    localStorage.setItem(DATE_FORMAT_STORAGE_KEY, prefs.dateFormat);
  } catch {
    // ignore storage quota errors
  }
}

export function formatDateWithPattern(
  dateInput: string | Date,
  options: {
    timeZone: string;
    intlLocale: string;
    dateFormat: DateFormatMode;
  },
): string {
  const parsed =
    dateInput instanceof Date
      ? dateInput
      : /^\d{4}-\d{2}-\d{2}$/.test(dateInput)
        ? new Date(`${dateInput}T12:00:00Z`)
        : new Date(dateInput);
  if (Number.isNaN(parsed.getTime())) return typeof dateInput === 'string' ? dateInput : '';

  try {
    if (options.dateFormat === 'auto') {
      return new Intl.DateTimeFormat(options.intlLocale, {
        timeZone: options.timeZone,
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      }).format(parsed);
    }

    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: options.timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(parsed);

    const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
    const m = parts.find((p) => p.type === 'month')?.value ?? '01';
    const d = parts.find((p) => p.type === 'day')?.value ?? '01';

    if (options.dateFormat === 'mm/dd/yyyy') return `${m}/${d}/${y}`;
    if (options.dateFormat === 'yyyy-mm-dd') return `${y}-${m}-${d}`;
    return `${d}/${m}/${y}`;
  } catch {
    return typeof dateInput === 'string' ? dateInput : '';
  }
}

export function LocaleProvider({ children }: { children: ReactNode }) {
  const initial = useMemo(() => readInitialPreferences(), []);
  const [lang, setLangState] = useState<SupportedLang>(initial.lang);
  const [zoneId, setZoneIdState] = useState<string>(initial.zoneId);
  const [timeFormat, setTimeFormatState] = useState<TimeFormatMode>(initial.timeFormat);
  const [dateFormat, setDateFormatState] = useState<DateFormatMode>(initial.dateFormat);

  const setLang = useCallback(
    (next: SupportedLang) => {
      setLangState(next);
      persistPreferences({ lang: next, zoneId, timeFormat, dateFormat });
    },
    [zoneId, timeFormat, dateFormat],
  );

  const setZoneId = useCallback(
    (next: string) => {
      const validZone = isValidZoneSelection(next) ? next : 'auto';
      setZoneIdState(validZone);
      persistPreferences({ lang, zoneId: validZone, timeFormat, dateFormat });
    },
    [lang, timeFormat, dateFormat],
  );

  const setTimeFormat = useCallback(
    (next: TimeFormatMode) => {
      setTimeFormatState(next);
      persistPreferences({ lang, zoneId, timeFormat: next, dateFormat });
    },
    [lang, zoneId, dateFormat],
  );

  const setDateFormat = useCallback(
    (next: DateFormatMode) => {
      const valid: DateFormatMode = isValidDateFormat(next) ? next : 'auto';
      setDateFormatState(valid);
      persistPreferences({ lang, zoneId, timeFormat, dateFormat: valid });
    },
    [lang, zoneId, timeFormat],
  );

  const savePreferences = useCallback((prefs: StoredLocalePreferences) => {
    const validLang = SUPPORTED_LANGUAGES.some((l) => l.code === prefs.lang)
      ? prefs.lang
      : DEFAULT_LOCALE_PREFERENCES.lang;
    const validZone = isValidZoneSelection(prefs.zoneId)
      ? prefs.zoneId
      : DEFAULT_LOCALE_PREFERENCES.zoneId;
    const validFormat: TimeFormatMode = prefs.timeFormat === '12h' ? '12h' : '24h';
    const validDateFormat: DateFormatMode = isValidDateFormat(prefs.dateFormat)
      ? prefs.dateFormat
      : dateFormat;
    setLangState(validLang);
    setZoneIdState(validZone);
    setTimeFormatState(validFormat);
    setDateFormatState(validDateFormat);
    persistPreferences({
      lang: validLang,
      zoneId: validZone,
      timeFormat: validFormat,
      dateFormat: validDateFormat,
    });
  }, [dateFormat]);

  const resetPreferences = useCallback(() => {
    setLangState(DEFAULT_LOCALE_PREFERENCES.lang);
    setZoneIdState(DEFAULT_LOCALE_PREFERENCES.zoneId);
    setTimeFormatState(DEFAULT_LOCALE_PREFERENCES.timeFormat);
    setDateFormatState('auto');
    persistPreferences({
      lang: DEFAULT_LOCALE_PREFERENCES.lang,
      zoneId: DEFAULT_LOCALE_PREFERENCES.zoneId,
      timeFormat: DEFAULT_LOCALE_PREFERENCES.timeFormat,
      dateFormat: 'auto',
    });
  }, []);

  const langMeta = useMemo(
    () => SUPPORTED_LANGUAGES.find((l) => l.code === lang) ?? SUPPORTED_LANGUAGES[0],
    [lang],
  );

  const isRtl = Boolean(langMeta.rtl);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = isRtl ? 'rtl' : 'ltr';
  }, [lang, isRtl]);

  const activeZone = useMemo<TimeZonePreset>(() => {
    if (zoneId.startsWith('custom:')) {
      const tz = zoneId.slice(7);
      if (isValidIanaTimeZone(tz)) {
        const cc = inferCountryCodeFromTimeZone(tz);
        return {
          id: zoneId,
          countryCode: cc,
          countryGroup: 'CUSTOM',
          regionLabel: tz,
          label: `Personalizada · ${tz}`,
          flag: '🌐',
          timeZone: tz,
          shortLabel: tz.split('/').pop()?.replace(/_/g, ' ').slice(0, 8) || 'IANA',
        };
      }
    }
    return WORLD_TIMEZONE_PRESETS.find((z) => z.id === zoneId) ?? WORLD_TIMEZONE_PRESETS[0];
  }, [zoneId]);

  const resolvedTimeZone = useMemo(() => {
    if (activeZone.timeZone === 'auto') {
      return detectDeviceTimeZone();
    }
    return activeZone.timeZone;
  }, [activeZone]);

  const broadcastCountryCode = useMemo(() => {
    if (activeZone.countryCode === 'AUTO') {
      return inferCountryCodeFromTimeZone(resolvedTimeZone);
    }
    return activeZone.countryCode;
  }, [activeZone, resolvedTimeZone]);

  const t = useCallback(
    (key: TranslationKey): string => {
      return TRANSLATIONS[lang]?.[key] ?? TRANSLATIONS.es[key];
    },
    [lang],
  );

  const formatMatchTime = useCallback(
    (kickoffIso: string, fallbackKickoff: string): string => {
      return formatTimeForLocale(kickoffIso, {
        timeZone: resolvedTimeZone,
        intlLocale: langMeta.intlLocale,
        timeFormat,
        fallback: fallbackKickoff,
      });
    },
    [langMeta.intlLocale, resolvedTimeZone, timeFormat],
  );

  const formatMatchDate = useCallback(
    (dateInput: string | Date): string => {
      return formatDateWithPattern(dateInput, {
        timeZone: resolvedTimeZone,
        intlLocale: langMeta.intlLocale,
        dateFormat,
      });
    },
    [langMeta.intlLocale, resolvedTimeZone, dateFormat],
  );

  const formatMatchDateTime = useCallback(
    (iso: string): string => {
      const parsed = new Date(iso);
      if (Number.isNaN(parsed.getTime())) return iso;
      if (dateFormat !== 'auto') {
        const dateStr = formatDateWithPattern(parsed, {
          timeZone: resolvedTimeZone,
          intlLocale: langMeta.intlLocale,
          dateFormat,
        });
        const timeStr = formatTimeForLocale(parsed, {
          timeZone: resolvedTimeZone,
          intlLocale: langMeta.intlLocale,
          timeFormat,
        });
        return `${dateStr} · ${timeStr}`;
      }
      const hour12 = timeFormat === '12h';
      try {
        return new Intl.DateTimeFormat(langMeta.intlLocale, {
          timeZone: resolvedTimeZone,
          day: '2-digit',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
          hour12,
          hourCycle: hour12 ? 'h12' : 'h23',
        }).format(parsed);
      } catch {
        return iso;
      }
    },
    [langMeta.intlLocale, resolvedTimeZone, timeFormat, dateFormat],
  );

  const formatClockTime = useCallback(
    (dateInput: string | Date, includeSeconds = false): string => {
      return formatTimeForLocale(dateInput, {
        timeZone: resolvedTimeZone,
        intlLocale: langMeta.intlLocale,
        timeFormat,
        fallback: '--:--',
        includeSeconds,
      });
    },
    [langMeta.intlLocale, resolvedTimeZone, timeFormat],
  );

  const value = useMemo<LocaleContextValue>(
    () => ({
      lang,
      setLang,
      zoneId,
      setZoneId,
      timeFormat,
      setTimeFormat,
      dateFormat,
      setDateFormat,
      savePreferences,
      resetPreferences,
      activeZone,
      resolvedTimeZone,
      broadcastCountryCode,
      isRtl,
      intlLocale: langMeta.intlLocale,
      t,
      formatMatchTime,
      formatMatchDate,
      formatMatchDateTime,
      formatClockTime,
    }),
    [
      lang,
      setLang,
      zoneId,
      setZoneId,
      timeFormat,
      setTimeFormat,
      dateFormat,
      setDateFormat,
      savePreferences,
      resetPreferences,
      activeZone,
      resolvedTimeZone,
      broadcastCountryCode,
      isRtl,
      langMeta.intlLocale,
      t,
      formatMatchTime,
      formatMatchDate,
      formatMatchDateTime,
      formatClockTime,
    ],
  );

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale(): LocaleContextValue {
  const ctx = useContext(LocaleContext);
  if (!ctx) {
    throw new Error('useLocale must be used inside LocaleProvider');
  }
  return ctx;
}
