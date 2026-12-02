import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  Check,
  Clock,
  Cloud,
  Download,
  ExternalLink,
  Globe2,
  Info,
  Languages,
  Lock,
  Mail,
  Monitor,
  Moon,
  Palette,
  RotateCcw,
  Save,
  Search,
  Shield,
  SlidersHorizontal,
  Smartphone,
  Star,
  Sun,
  Trash2,
  Tv,
  User,
  Volume2,
  Wifi,
  WifiOff,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useFavorites } from '../context/FavoritesContext';
import { useLiveNotifications } from '../context/LiveNotificationsContext';
import {
  detectDeviceTimeZone,
  isValidIanaTimeZone,
  useLocale,
  type DateFormatMode,
} from '../context/LocaleContext';
import {
  useSettings,
  type AccentPreset,
  type CookieConsentMode,
  type FootballScopeMode,
  type LayoutDensityMode,
  type PerformanceMode,
  type TextSizeMode,
} from '../context/SettingsContext';
import { useTheme } from '../context/ThemeContext';
import { useOfflineMode } from '../hooks/useOnlineStatus';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  fetchAllTeams,
  fetchLeagues,
  fetchPlayersDirectory,
  fetchRobotStatus,
  fetchWorldCountries,
} from '../lib/api';
import {
  formatMatchTimeForZone,
  getCountryBroadcastChannels,
  OFFICIAL_PLATFORMS,
  TV_GUIDE_COUNTRIES,
} from '../lib/broadcast';
import {
  COUNTRY_TIMEZONE_GROUPS,
  formatTimeForLocale,
  getTimeZoneInspection,
  SUPPORTED_LANGUAGES,
  TRANSLATIONS,
  WORLD_TIMEZONE_PRESETS,
  type TimeFormatMode,
} from '../lib/i18n';
import type { League, Match, TeamSummary, WorldCountry, WorldPlayerItem } from '../types/football';

type SettingsSectionId =
  | 'all'
  | 'idioma-region'
  | 'fecha-horario'
  | 'apariencia'
  | 'notificaciones'
  | 'preferencias-futbol'
  | 'hymkoora-tv'
  | 'cuenta-perfil'
  | 'privacidad-seguridad'
  | 'aplicacion'
  | 'informacion';

const SECTION_NAV: Array<{ id: SettingsSectionId; label: string }> = [
  { id: 'all', label: 'Todas (10)' },
  { id: 'idioma-region', label: '1. Idioma y región' },
  { id: 'fecha-horario', label: '2. Fecha y horario' },
  { id: 'apariencia', label: '3. Apariencia' },
  { id: 'notificaciones', label: '4. Notificaciones' },
  { id: 'preferencias-futbol', label: '5. Fútbol favorito' },
  { id: 'hymkoora-tv', label: '6. HYMKOORA TV' },
  { id: 'cuenta-perfil', label: '7. Cuenta y perfil' },
  { id: 'privacidad-seguridad', label: '8. Privacidad' },
  { id: 'aplicacion', label: '9. Aplicación' },
  { id: 'informacion', label: '10. Información' },
];

const SAMPLE_MATCH_SLOTS = [
  { id: 'slot-1', label: 'LaLiga · 16:00 UTC', utcHour: 16, utcMin: 0 },
  { id: 'slot-2', label: 'Premier League · 18:30 UTC', utcHour: 18, utcMin: 30 },
  { id: 'slot-3', label: 'Champions League · 20:00 UTC', utcHour: 20, utcMin: 0 },
];

const FALLBACK_IANA_ZONES = [
  'Europe/Madrid',
  'Atlantic/Canary',
  'Europe/London',
  'Europe/Paris',
  'Europe/Berlin',
  'Europe/Rome',
  'Europe/Lisbon',
  'Africa/Casablanca',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'America/Mexico_City',
  'America/Monterrey',
  'America/Tijuana',
  'America/Argentina/Buenos_Aires',
  'America/Sao_Paulo',
  'America/Bogota',
  'America/Lima',
  'America/Santiago',
  'Asia/Riyadh',
  'Asia/Dubai',
  'Asia/Tokyo',
  'UTC',
];

const CURATED_TV_CHANNELS = [
  'Movistar Plus+',
  'DAZN España',
  'RTVE Play / Teledeporte',
  'GOL Play',
  'Arryadia SNRT Live',
  'Sky Sports UK',
  'TNT Sports UK',
  'beIN Sports',
  'Canal+ France',
  'ESPN+',
  'Apple TV (MLS Season Pass)',
  'FIFA+ Oficial',
  'UEFA.tv Oficial',
];

const OFFICIAL_SOCIAL_LINKS = [
  { label: 'YouTube Oficial', url: 'https://youtube.com/@hym_yt' },
  { label: 'Kick Directos', url: 'https://kick.com/hym-yt' },
  { label: 'Instagram', url: 'https://www.instagram.com/hym_yt1/' },
  { label: 'Portal HYM_YT', url: 'https://hymyt656.base44.app' },
];

const AVATAR_PRESETS = [
  {
    id: 'hym-blue',
    label: 'Azul Eléctrico',
    url: 'https://ui-avatars.com/api/?name=HYM&background=0066ff&color=ffffff&bold=true&size=128',
  },
  {
    id: 'hym-black',
    label: 'Negro HYM',
    url: 'https://ui-avatars.com/api/?name=HYM&background=05080f&color=00a3ff&bold=true&size=128',
  },
  {
    id: 'hym-gold',
    label: 'Fútbol Mundial',
    url: 'https://ui-avatars.com/api/?name=FC&background=0a1222&color=f5c451&bold=true&size=128',
  },
];

function getAllSupportedTimeZones(): string[] {
  try {
    const intlAny = Intl as unknown as { supportedValuesOf?: (key: string) => string[] };
    const list = intlAny.supportedValuesOf?.('timeZone');
    if (Array.isArray(list) && list.length > 0) {
      return list;
    }
  } catch {
    // fallback below
  }
  return FALLBACK_IANA_ZONES;
}

export function SettingsPage() {
  const {
    lang,
    setLang,
    zoneId,
    setZoneId,
    timeFormat,
    setTimeFormat,
    dateFormat,
    setDateFormat,
    resolvedTimeZone,
    broadcastCountryCode,
    intlLocale,
    formatMatchDate,
    resetPreferences,
    t,
  } = useLocale();
  const { theme, setTheme } = useTheme();
  const {
    settings,
    syncStatus,
    lastSavedAt,
    pollingIntervalMs,
    updateSetting,
    toggleFavoriteNationalTeam,
    toggleFavoriteTvChannel,
    toggleFavoriteTvPlatform,
    resetAllSettings,
    clearLocalAppCache,
  } = useSettings();
  const {
    prefs,
    soundEnabled,
    leagueAlertsEnabled,
    pushSupported,
    pushPermission,
    pushEnabled,
    pushBusy,
    pushStatusMessage,
    updatePref,
    toggleSound,
    toggleLeagueAlerts,
    requestPushPermission,
    togglePushNotifications,
    triggerTestAlert,
  } = useLiveNotifications();
  const {
    favoriteLeagueIds,
    favoriteTeamIds,
    favoritePlayers,
    toggleFavoriteLeague,
    toggleFavoriteTeam,
    toggleFavoritePlayer,
  } = useFavorites();
  const {
    user,
    busy: authBusy,
    pinEnabled,
    openAuthModal,
    updateUserProfile,
    signOutUser,
    signOutAllSessions,
    deleteUserAccount,
  } = useAuth();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const { isNetworkOnline, manualOffline, cachedCount, setManualOffline } = useOfflineMode();

  const [activeSection, setActiveSection] = useState<SettingsSectionId>('all');
  const [now, setNow] = useState<Date>(() => new Date());
  const [actionBanner, setActionBanner] = useState<{ kind: 'success' | 'info' | 'error'; text: string } | null>(
    null,
  );
  const [tzFilter, setTzFilter] = useState('');

  // Football directory pickers state (Section 5)
  const [footballPickerTab, setFootballPickerTab] = useState<'leagues' | 'teams' | 'players' | 'national'>(
    'leagues',
  );
  const [footballSearch, setFootballSearch] = useState('');
  const [leaguesList, setLeaguesList] = useState<League[]>([]);
  const [teamsList, setTeamsList] = useState<TeamSummary[]>([]);
  const [playersList, setPlayersList] = useState<WorldPlayerItem[]>([]);
  const [countriesList, setCountriesList] = useState<WorldCountry[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(false);

  // TV agenda preview (Section 6)
  const [tvPreviewMatches, setTvPreviewMatches] = useState<Match[]>([]);

  // Account editor state (Section 7)
  const [profileName, setProfileName] = useState(user?.displayName || '');
  const [profilePhotoUrl, setProfilePhotoUrl] = useState(user?.photoURL || '');
  const [profileSaving, setProfileSaving] = useState(false);
  const [avatarLoadError, setAvatarLoadError] = useState(false);

  // Privacy / Account deletion state (Section 8)
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [cacheClearing, setCacheClearing] = useState(false);

  // PWA & Info viewers (Section 9 & 10)
  const [iosGuideOpen, setIosGuideOpen] = useState(false);
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | null>(null);

  useEffect(() => {
    setProfileName(user?.displayName || '');
    setProfilePhotoUrl(user?.photoURL || '');
    setAvatarLoadError(false);
  }, [user]);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  // Scroll to hash section if linked (e.g. /configuracion#hymkoora-tv)
  useEffect(() => {
    const hash = window.location.hash.replace('#', '') as SettingsSectionId;
    if (hash && SECTION_NAV.some((item) => item.id === hash)) {
      setTimeout(() => {
        document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
    }
  }, []);

  // Load football catalog lazily when user views all or section 5
  useEffect(() => {
    if (activeSection !== 'all' && activeSection !== 'preferencias-futbol') return;
    if (leaguesList.length > 0 && teamsList.length > 0 && countriesList.length > 0 && playersList.length > 0) {
      return;
    }
    let cancelled = false;
    setCatalogLoading(true);
    void Promise.all([
      fetchLeagues().catch(() => null),
      fetchAllTeams().catch(() => null),
      fetchWorldCountries().catch(() => null),
      fetchPlayersDirectory({ leagueId: 'all' }).catch(() => null),
    ]).then(([lRes, tRes, cRes, pRes]) => {
      if (cancelled) return;
      if (lRes?.data) setLeaguesList(lRes.data);
      if (tRes?.data) setTeamsList(tRes.data);
      if (cRes?.data) setCountriesList(cRes.data);
      if (pRes?.data?.players) setPlayersList(pRes.data.players);
      setCatalogLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [activeSection, leaguesList.length, teamsList.length, countriesList.length, playersList.length]);

  // Load upcoming matches for mini TV agenda preview (Section 6)
  useEffect(() => {
    if (activeSection !== 'all' && activeSection !== 'hymkoora-tv') return;
    if (tvPreviewMatches.length > 0) return;
    let cancelled = false;
    void fetchRobotStatus()
      .then((snap) => {
        if (!cancelled && Array.isArray(snap.matches)) {
          setTvPreviewMatches(snap.matches.slice(0, 4));
        }
      })
      .catch(() => {
        // ignore if offline
      });
    return () => {
      cancelled = true;
    };
  }, [activeSection, tvPreviewMatches.length]);

  const allIanaZones = useMemo(() => getAllSupportedTimeZones(), []);
  const filteredIanaZones = useMemo(() => {
    const q = tzFilter.trim().toLowerCase();
    if (!q) return allIanaZones.slice(0, 120);
    return allIanaZones.filter((tz) => tz.toLowerCase().includes(q)).slice(0, 120);
  }, [allIanaZones, tzFilter]);

  const currentLangMeta = useMemo(
    () => SUPPORTED_LANGUAGES.find((l) => l.code === lang) ?? SUPPORTED_LANGUAGES[0],
    [lang],
  );
  const langDict = TRANSLATIONS[lang] ?? TRANSLATIONS.es;

  const activePreset = useMemo(
    () => WORLD_TIMEZONE_PRESETS.find((z) => z.id === zoneId) ?? WORLD_TIMEZONE_PRESETS[0],
    [zoneId],
  );
  const activeCountryGroup = useMemo(
    () =>
      COUNTRY_TIMEZONE_GROUPS.find((g) => g.groupId === activePreset.countryGroup) ??
      COUNTRY_TIMEZONE_GROUPS[0],
    [activePreset.countryGroup],
  );

  const inspection = useMemo(
    () => getTimeZoneInspection(resolvedTimeZone, intlLocale, timeFormat, now),
    [resolvedTimeZone, intlLocale, timeFormat, now],
  );

  const sampleConvertedMatches = useMemo(() => {
    const y = now.getUTCFullYear();
    const m = now.getUTCMonth();
    const d = now.getUTCDate();
    return SAMPLE_MATCH_SLOTS.map((slot) => {
      const kickoffDate = new Date(Date.UTC(y, m, d, slot.utcHour, slot.utcMin, 0));
      return {
        ...slot,
        formatted: formatTimeForLocale(kickoffDate, {
          timeZone: resolvedTimeZone,
          intlLocale,
          timeFormat,
          fallback: '--:--',
        }),
      };
    });
  }, [now, resolvedTimeZone, intlLocale, timeFormat]);

  const effectiveTvCountry = settings.tvCountryCode || broadcastCountryCode || 'ES';

  const filteredFootballCatalog = useMemo(() => {
    const q = footballSearch.trim().toLowerCase();
    if (footballPickerTab === 'leagues') {
      return leaguesList
        .filter((l) => !q || `${l.name} ${l.country} ${l.shortName}`.toLowerCase().includes(q))
        .slice(0, 24);
    }
    if (footballPickerTab === 'teams') {
      return teamsList
        .filter((tm) => !q || `${tm.name} ${tm.country} ${tm.leagueName}`.toLowerCase().includes(q))
        .slice(0, 24);
    }
    if (footballPickerTab === 'players') {
      return playersList
        .filter((p) => !q || `${p.name} ${p.teamName} ${p.nationality ?? ''}`.toLowerCase().includes(q))
        .slice(0, 24);
    }
    return countriesList
      .filter((c) => !q || `${c.name} ${c.englishName} ${c.shortCode} ${c.confederation}`.toLowerCase().includes(q))
      .slice(0, 24);
  }, [footballPickerTab, footballSearch, leaguesList, teamsList, playersList, countriesList]);

  const shouldShowSection = (id: Exclude<SettingsSectionId, 'all'>) =>
    activeSection === 'all' || activeSection === id;

  const handleJumpSection = (id: SettingsSectionId) => {
    setActiveSection(id);
    if (id !== 'all') {
      setTimeout(() => {
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 40);
    }
  };

  const handleManualSaveConfirm = () => {
    setActionBanner({
      kind: 'success',
      text: user
        ? 'Preferencias guardadas en este dispositivo y sincronizadas con tu cuenta HYMKOORA.'
        : 'Preferencias guardadas automáticamente en este navegador.',
    });
  };

  const handleResetAll = () => {
    resetPreferences();
    resetAllSettings();
    setActionBanner({
      kind: 'info',
      text: 'Todas las preferencias de HYMKOORA se han restablecido a sus valores predeterminados.',
    });
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSaving(true);
    const ok = await updateUserProfile({
      displayName: profileName.trim(),
      photoURL: profilePhotoUrl.trim() ? profilePhotoUrl.trim() : null,
    });
    setProfileSaving(false);
    setActionBanner({
      kind: ok ? 'success' : 'error',
      text: ok
        ? 'Perfil actualizado y sincronizado correctamente.'
        : 'No se pudo actualizar tu perfil. Revisa la URL de imagen o la conexión.',
    });
  };

  const handleClearCache = async () => {
    setCacheClearing(true);
    await clearLocalAppCache();
    setCacheClearing(false);
    setActionBanner({
      kind: 'success',
      text: 'Caché local de partidos limpiada correctamente.',
    });
  };

  const handleDeleteAccount = async () => {
    setDeleteBusy(true);
    setDeleteError(null);
    const res = await deleteUserAccount();
    setDeleteBusy(false);
    if (!res.ok) {
      setDeleteError(res.error || 'No se pudo eliminar la cuenta.');
      return;
    }
    setConfirmDeleteOpen(false);
    setActionBanner({
      kind: 'info',
      text: 'Tu cuenta de HYMKOORA ha sido eliminada definitivamente.',
    });
  };

  const handlePwaInstall = async () => {
    if (isIOS) {
      setIosGuideOpen(true);
      return;
    }
    if (isInstallable) {
      const accepted = await install();
      if (accepted) {
        setActionBanner({
          kind: 'success',
          text: 'HYMKOORA se está instalando en tu dispositivo.',
        });
      }
      return;
    }
    setIosGuideOpen(true);
  };

  const surfaceClass =
    'rounded-xl bg-white dark:bg-[#0a1222] border border-slate-200 dark:border-[#1d2c4a] text-slate-900 dark:text-white p-5 space-y-4';
  const subSurfaceClass =
    'rounded-lg bg-slate-50 dark:bg-[#05080f] border border-slate-200 dark:border-[#1d2c4a] text-slate-900 dark:text-white';
  const mutedTextClass = 'text-slate-600 dark:text-slate-400';

  const syncLabel =
    syncStatus === 'synced'
      ? 'Sincronizado en la nube'
      : syncStatus === 'saving'
        ? 'Guardando cambios...'
        : syncStatus === 'offline'
          ? 'Modo sin conexión (local)'
          : 'Guardado automático local';

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <section className="hym-hero-panel hym-electric-surface rounded-2xl border border-[#1d2c4a] bg-gradient-to-br from-[#05080f] via-[#0a1222] to-[#081733] p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-3xl">
            <div className="flex items-center gap-2 text-xs font-bold text-[#00a3ff] tracking-wide">
              <SlidersHorizontal className="w-4 h-4 shrink-0" />
              <span>CONFIGURACIÓN HYMKOORA · CENTRO INTEGRAL DE PREFERENCIAS</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-white tracking-tight text-balance">
              {t('settingsTitle')}
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Personaliza idioma, zona horaria, apariencia, alertas, fútbol favorito, HYMKOORA TV, cuenta, privacidad y aplicación. Todos los cambios se guardan al instante.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleResetAll}
              className="min-h-[44px] px-4 py-2 rounded-lg bg-[#0a1222] hover:bg-[#101c33] border border-[#1d2c4a] hover:border-[#00a3ff]/60 text-xs sm:text-sm font-semibold text-slate-200 hover:text-white inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-4 h-4 shrink-0" />
              <span>{t('settingsResetBtn')}</span>
            </button>

            <button
              type="button"
              onClick={handleManualSaveConfirm}
              className="min-h-[44px] px-5 py-2 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 shadow-md"
            >
              <Save className="w-4 h-4 shrink-0" />
              <span>{t('settingsSaveBtn')}</span>
            </button>
          </div>
        </div>

        {/* Auto-save + Cloud Status Strip */}
        <div className="mt-4 pt-3 border-t border-[#1d2c4a] flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
          <div className="flex items-center gap-2">
            <Cloud className="w-4 h-4 text-[#00a3ff] shrink-0" />
            <span className="font-semibold text-white">{syncLabel}</span>
            {lastSavedAt && (
              <>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className="font-mono tabular-nums text-slate-400">
                  Último guardado:{' '}
                  {new Date(lastSavedAt).toLocaleTimeString(intlLocale, {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  })}
                </span>
              </>
            )}
          </div>
          <span className="font-mono text-[#00a3ff]">
            {resolvedTimeZone} · {timeFormat} · {theme === 'dark' ? 'Oscuro' : 'Claro'}
          </span>
        </div>

        {actionBanner && (
          <div
            role="status"
            aria-live="polite"
            className={`mt-3 px-4 py-2.5 rounded-lg border text-xs sm:text-sm flex items-center justify-between gap-3 ${
              actionBanner.kind === 'error'
                ? 'bg-red-950/50 border-red-500/60 text-red-200'
                : 'bg-[#0066ff]/20 border-[#00a3ff]/60 text-white'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <Check className="w-4 h-4 text-[#00a3ff] shrink-0" />
              <span>{actionBanner.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setActionBanner(null)}
              className="text-xs font-semibold text-slate-300 hover:text-white shrink-0"
            >
              Cerrar
            </button>
          </div>
        )}
      </section>

      {/* Section Navigation Strip (Mobile & Desktop) */}
      <nav
        aria-label="Secciones de configuración"
        className="flex items-center gap-1.5 overflow-x-auto pb-1"
      >
        {SECTION_NAV.map((item) => {
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleJumpSection(item.id)}
              className={`min-h-[40px] px-3.5 py-2 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? 'bg-[#0066ff] border-[#00a3ff] text-white'
                  : 'bg-white dark:bg-[#0a1222] border-slate-200 dark:border-[#1d2c4a] text-slate-700 dark:text-slate-300 hover:border-[#00a3ff] hover:text-[#0066ff] dark:hover:text-white'
              }`}
              aria-pressed={active}
            >
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* Main Layout: 8-col Settings Sections + 4-col Live Preview Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 space-y-5">
          {/* 1. IDIOMA Y REGIÓN */}
          {shouldShowSection('idioma-region') && (
            <section id="idioma-region" className={surfaceClass}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base sm:text-lg font-display font-bold flex items-center gap-2">
                    <Languages className="w-5 h-5 text-[#00a3ff] shrink-0" />
                    <span>1. Idioma y región</span>
                  </h2>
                  <p className={`text-xs mt-1 ${mutedTextClass}`}>
                    Traduce menús, estados de partido, fechas y secciones en 8 idiomas y selecciona tu país.
                  </p>
                </div>
                <span className="font-mono text-xs font-semibold text-[#00a3ff] uppercase shrink-0">
                  {lang}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {SUPPORTED_LANGUAGES.map((item) => {
                  const selected = item.code === lang;
                  return (
                    <button
                      key={item.code}
                      type="button"
                      onClick={() => setLang(item.code)}
                      className={`min-h-[56px] px-3 py-2.5 rounded-lg border text-left flex items-center justify-between gap-2 transition-colors ${
                        selected
                          ? 'bg-[#0066ff] border-[#00a3ff] text-white'
                          : 'bg-slate-50 dark:bg-[#05080f] border-slate-200 dark:border-[#1d2c4a] text-slate-800 dark:text-slate-200 hover:border-[#00a3ff]'
                      }`}
                      aria-pressed={selected}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-sm font-bold truncate">
                          <span aria-hidden="true">{item.flag}</span>
                          <span className="truncate">{item.nativeLabel}</span>
                        </div>
                        <div className={`text-[11px] truncate ${selected ? 'text-white/85' : mutedTextClass}`}>
                          {item.label} · {item.code.toUpperCase()}
                        </div>
                      </div>
                      {selected && <Check className="w-4 h-4 shrink-0" />}
                    </button>
                  );
                })}
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-[#1d2c4a] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold">Selección de país y región automática</span>
                  <button
                    type="button"
                    onClick={() => {
                      setZoneId('auto');
                      updateSetting('customTimeZone', '');
                    }}
                    className="min-h-[36px] px-3 py-1 rounded-lg border border-[#00a3ff]/50 text-xs font-semibold text-[#0066ff] dark:text-[#00a3ff] hover:bg-[#0066ff]/10 whitespace-nowrap"
                  >
                    Detectar automáticamente ({detectDeviceTimeZone()})
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                  {COUNTRY_TIMEZONE_GROUPS.map((group) => {
                    const isActive =
                      !zoneId.startsWith('custom:') && group.groupId === activeCountryGroup.groupId;
                    return (
                      <button
                        key={group.groupId}
                        type="button"
                        onClick={() => {
                          setZoneId(group.defaultZoneId);
                          updateSetting('customTimeZone', '');
                        }}
                        className={`min-h-[44px] px-3 py-2 rounded-lg border text-xs font-semibold flex items-center justify-between gap-1.5 transition-colors ${
                          isActive
                            ? 'bg-[#0066ff] border-[#00a3ff] text-white'
                            : 'bg-slate-50 dark:bg-[#05080f] border-slate-200 dark:border-[#1d2c4a] text-slate-800 dark:text-slate-200 hover:border-[#00a3ff]'
                        }`}
                        aria-pressed={isActive}
                      >
                        <span className="inline-flex items-center gap-2 min-w-0">
                          <span aria-hidden="true" className="shrink-0">
                            {group.flag}
                          </span>
                          <span className="truncate">{group.name}</span>
                        </span>
                        {group.regions.length > 1 && (
                          <span className={`font-mono text-[10px] shrink-0 ${isActive ? 'text-white/90' : 'text-[#00a3ff]'}`}>
                            {group.regions.length}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {activeCountryGroup.regions.length > 1 && !zoneId.startsWith('custom:') && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    {activeCountryGroup.regions.map((reg) => {
                      const selected = reg.id === zoneId;
                      return (
                        <button
                          key={reg.id}
                          type="button"
                          onClick={() => {
                            setZoneId(reg.id);
                            updateSetting('customTimeZone', '');
                          }}
                          className={`min-h-[44px] px-3 py-2 rounded-lg border text-left flex items-center justify-between gap-2 text-xs transition-colors ${
                            selected
                              ? 'bg-[#0066ff] border-[#00a3ff] text-white font-semibold'
                              : 'bg-slate-50 dark:bg-[#05080f] border-slate-200 dark:border-[#1d2c4a] text-slate-800 dark:text-slate-200 hover:border-[#00a3ff]'
                          }`}
                          aria-pressed={selected}
                        >
                          <span className="truncate">{reg.regionLabel}</span>
                          {selected && <Check className="w-3.5 h-3.5 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>
          )}

          {/* 2. FECHA Y HORARIO */}
          {shouldShowSection('fecha-horario') && (
            <section id="fecha-horario" className={surfaceClass}>
              <div>
                <h2 className="text-base sm:text-lg font-display font-bold flex items-center gap-2">
                  <Clock className="w-5 h-5 text-[#00a3ff] shrink-0" />
                  <span>2. Fecha y horario</span>
                </h2>
                <p className={`text-xs mt-1 ${mutedTextClass}`}>
                  Elige formato de 12 o 24 horas, patrón de fecha, horario local del país y zona horaria IANA personalizada con ajuste automático de horario de verano.
                </p>
              </div>

              {/* 24h / 12h */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(
                  [
                    {
                      mode: '24h' as TimeFormatMode,
                      label: t('settingsFormat24Label'),
                      desc: t('settingsFormat24Desc'),
                    },
                    {
                      mode: '12h' as TimeFormatMode,
                      label: t('settingsFormat12Label'),
                      desc: t('settingsFormat12Desc'),
                    },
                  ]
                ).map((opt) => {
                  const selected = timeFormat === opt.mode;
                  return (
                    <button
                      key={opt.mode}
                      type="button"
                      onClick={() => setTimeFormat(opt.mode)}
                      className={`min-h-[58px] px-4 py-3 rounded-lg border text-left flex items-center justify-between gap-3 transition-colors ${
                        selected
                          ? 'bg-[#0066ff] border-[#00a3ff] text-white'
                          : 'bg-slate-50 dark:bg-[#05080f] border-slate-200 dark:border-[#1d2c4a] hover:border-[#00a3ff]'
                      }`}
                      aria-pressed={selected}
                    >
                      <div>
                        <div className="text-sm font-bold">{opt.label}</div>
                        <div className={`text-xs font-mono tabular-nums mt-0.5 ${selected ? 'text-white/90' : mutedTextClass}`}>
                          {opt.desc}
                        </div>
                      </div>
                      {selected && <Check className="w-4 h-4 shrink-0" />}
                    </button>
                  );
                })}
              </div>

              {/* Formato de fecha */}
              <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-[#1d2c4a]">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold">Formato de fecha</span>
                  <span className="font-mono text-[#00a3ff]">
                    Muestra actual: {formatMatchDate(now)}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(
                    [
                      { id: 'auto' as DateFormatMode, label: 'Automático (idioma)' },
                      { id: 'dd/mm/yyyy' as DateFormatMode, label: 'DD/MM/AAAA' },
                      { id: 'mm/dd/yyyy' as DateFormatMode, label: 'MM/DD/AAAA' },
                      { id: 'yyyy-mm-dd' as DateFormatMode, label: 'AAAA-MM-DD' },
                    ]
                  ).map((fmt) => {
                    const selected = dateFormat === fmt.id;
                    return (
                      <button
                        key={fmt.id}
                        type="button"
                        onClick={() => setDateFormat(fmt.id)}
                        className={`min-h-[44px] px-3 py-2 rounded-lg border text-xs font-semibold transition-colors ${
                          selected
                            ? 'bg-[#0066ff] border-[#00a3ff] text-white'
                            : 'bg-slate-50 dark:bg-[#05080f] border-slate-200 dark:border-[#1d2c4a] hover:border-[#00a3ff]'
                        }`}
                        aria-pressed={selected}
                      >
                        {fmt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Zona horaria personalizada IANA */}
              <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-[#1d2c4a]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="custom-iana-select" className="text-xs font-semibold">
                    Zona horaria personalizada (cualquier ciudad IANA del mundo)
                  </label>
                  <span className="text-xs font-mono text-[#00a3ff]">
                    Activa: {resolvedTimeZone} ({inspection.offsetLabel})
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div className="relative">
                    <Search className="w-4 h-4 text-[#00a3ff] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={tzFilter}
                      onChange={(e) => setTzFilter(e.target.value)}
                      placeholder="Filtrar ciudad o continente (ej. Tokyo, Bogota, Riyadh)..."
                      aria-label="Filtrar zona horaria IANA"
                      className="w-full min-h-[44px] pl-9 pr-3 rounded-lg bg-slate-50 dark:bg-[#05080f] border border-slate-200 dark:border-[#1d2c4a] text-xs focus:outline-none focus:border-[#00a3ff]"
                    />
                  </div>
                  <select
                    id="custom-iana-select"
                    value={zoneId.startsWith('custom:') ? zoneId.slice(7) : ''}
                    onChange={(e) => {
                      const tz = e.target.value;
                      if (!tz) {
                        setZoneId('auto');
                        updateSetting('customTimeZone', '');
                        return;
                      }
                      if (isValidIanaTimeZone(tz)) {
                        setZoneId(`custom:${tz}`);
                        updateSetting('customTimeZone', tz);
                      }
                    }}
                    className="w-full min-h-[44px] px-3 rounded-lg bg-slate-50 dark:bg-[#05080f] border border-slate-200 dark:border-[#1d2c4a] text-xs focus:outline-none focus:border-[#00a3ff]"
                  >
                    <option value="">Usar zona de país seleccionado ({resolvedTimeZone})</option>
                    {filteredIanaZones.map((tz) => (
                      <option key={tz} value={tz}>
                        {tz}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </section>
          )}

          {/* 3. APARIENCIA */}
          {shouldShowSection('apariencia') && (
            <section id="apariencia" className={surfaceClass}>
              <div>
                <h2 className="text-base sm:text-lg font-display font-bold flex items-center gap-2">
                  <Palette className="w-5 h-5 text-[#00a3ff] shrink-0" />
                  <span>3. Apariencia y diseño</span>
                </h2>
                <p className={`text-xs mt-1 ${mutedTextClass}`}>
                  Cambia entre modo oscuro o claro, estilo de contraste azul eléctrico/negro/blanco, tamaño del texto, densidad y animaciones.
                </p>
              </div>

              {/* Tema Oscuro / Claro */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setTheme('dark')}
                  className={`min-h-[56px] px-4 py-3 rounded-lg border flex items-center justify-between gap-3 transition-colors ${
                    theme === 'dark'
                      ? 'bg-[#0066ff] border-[#00a3ff] text-white'
                      : 'bg-slate-50 dark:bg-[#05080f] border-slate-200 dark:border-[#1d2c4a] hover:border-[#00a3ff]'
                  }`}
                  aria-pressed={theme === 'dark'}
                >
                  <span className="inline-flex items-center gap-2.5 text-sm font-bold">
                    <Moon className="w-4 h-4 shrink-0" />
                    <span>Modo oscuro (Negro y Azul Eléctrico)</span>
                  </span>
                  {theme === 'dark' && <Check className="w-4 h-4 shrink-0" />}
                </button>
                <button
                  type="button"
                  onClick={() => setTheme('light')}
                  className={`min-h-[56px] px-4 py-3 rounded-lg border flex items-center justify-between gap-3 transition-colors ${
                    theme === 'light'
                      ? 'bg-[#0066ff] border-[#00a3ff] text-white'
                      : 'bg-slate-50 dark:bg-[#05080f] border-slate-200 dark:border-[#1d2c4a] hover:border-[#00a3ff]'
                  }`}
                  aria-pressed={theme === 'light'}
                >
                  <span className="inline-flex items-center gap-2.5 text-sm font-bold">
                    <Sun className="w-4 h-4 shrink-0" />
                    <span>Modo claro (Blanco y Azul Eléctrico)</span>
                  </span>
                  {theme === 'light' && <Check className="w-4 h-4 shrink-0" />}
                </button>
              </div>

              {/* Estilo de color & Tamaño de texto */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200 dark:border-[#1d2c4a]">
                <div className="space-y-2">
                  <div className="text-xs font-semibold">Paleta visual HYMKOORA</div>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'electric-blue' as AccentPreset, label: 'Azul Eléctrico' },
                        { id: 'black-contrast' as AccentPreset, label: 'Negro Puro' },
                        { id: 'ice-white' as AccentPreset, label: 'Blanco Ártico' },
                      ]
                    ).map((preset) => {
                      const active = settings.accentPreset === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => updateSetting('accentPreset', preset.id)}
                          className={`min-h-[44px] px-2.5 py-2 rounded-lg border text-xs font-semibold transition-colors ${
                            active
                              ? 'bg-[#0066ff] border-[#00a3ff] text-white'
                              : 'bg-slate-50 dark:bg-[#05080f] border-slate-200 dark:border-[#1d2c4a] hover:border-[#00a3ff]'
                          }`}
                          aria-pressed={active}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-semibold">Tamaño del texto global</div>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'small' as TextSizeMode, label: 'Pequeño (14px)' },
                        { id: 'normal' as TextSizeMode, label: 'Normal (16px)' },
                        { id: 'large' as TextSizeMode, label: 'Grande (18px)' },
                      ]
                    ).map((sz) => {
                      const active = settings.textSize === sz.id;
                      return (
                        <button
                          key={sz.id}
                          type="button"
                          onClick={() => updateSetting('textSize', sz.id)}
                          className={`min-h-[44px] px-2.5 py-2 rounded-lg border text-xs font-semibold transition-colors ${
                            active
                              ? 'bg-[#0066ff] border-[#00a3ff] text-white'
                              : 'bg-slate-50 dark:bg-[#05080f] border-slate-200 dark:border-[#1d2c4a] hover:border-[#00a3ff]'
                          }`}
                          aria-pressed={active}
                        >
                          {sz.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Densidad y Animaciones */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200 dark:border-[#1d2c4a]">
                <div className="space-y-2">
                  <div className="text-xs font-semibold">Personalización de diseño (densidad)</div>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { id: 'comfortable' as LayoutDensityMode, label: 'Cómoda' },
                        { id: 'compact' as LayoutDensityMode, label: 'Compacta (más datos)' },
                      ]
                    ).map((d) => {
                      const active = settings.layoutDensity === d.id;
                      return (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => updateSetting('layoutDensity', d.id)}
                          className={`min-h-[44px] px-3 py-2 rounded-lg border text-xs font-semibold transition-colors ${
                            active
                              ? 'bg-[#0066ff] border-[#00a3ff] text-white'
                              : 'bg-slate-50 dark:bg-[#05080f] border-slate-200 dark:border-[#1d2c4a] hover:border-[#00a3ff]'
                          }`}
                          aria-pressed={active}
                        >
                          {d.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-semibold">Animaciones y transiciones</div>
                  <button
                    type="button"
                    onClick={() => updateSetting('animationsEnabled', !settings.animationsEnabled)}
                    className={`w-full min-h-[44px] px-4 py-2 rounded-lg border flex items-center justify-between text-xs font-semibold transition-colors ${
                      settings.animationsEnabled
                        ? 'bg-[#0066ff]/15 border-[#00a3ff] text-[#0066ff] dark:text-white'
                        : 'bg-slate-50 dark:bg-[#05080f] border-slate-200 dark:border-[#1d2c4a]'
                    }`}
                    aria-pressed={settings.animationsEnabled}
                  >
                    <span>
                      {settings.animationsEnabled ? 'Animaciones activadas' : 'Animaciones desactivadas'}
                    </span>
                    <span className="font-mono">{settings.animationsEnabled ? 'ON' : 'OFF'}</span>
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* 4. NOTIFICACIONES */}
          {shouldShowSection('notificaciones') && (
            <section id="notificaciones" className={surfaceClass}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-base sm:text-lg font-display font-bold flex items-center gap-2">
                    <Bell className="w-5 h-5 text-[#00a3ff] shrink-0" />
                    <span>4. Notificaciones de fútbol en directo</span>
                  </h2>
                  <p className={`text-xs mt-1 ${mutedTextClass}`}>
                    Activa alertas en tiempo real para goles, inicios, finales, tarjetas rojas, alineaciones confirmadas y noticias de tus equipos favoritos.
                  </p>
                </div>
                <Link
                  to="/notificaciones"
                  className="text-xs font-semibold text-[#00a3ff] hover:underline whitespace-nowrap"
                >
                  Abrir historial de alertas
                </Link>
              </div>

              {/* Push & Sound Bar */}
              <div className={`${subSurfaceClass} p-3.5 flex flex-wrap items-center justify-between gap-3`}>
                <div className="space-y-0.5 text-xs">
                  <div className="font-bold">
                    Push en navegador:{' '}
                    <span className="text-[#00a3ff]">
                      {!pushSupported
                        ? 'No compatible'
                        : pushPermission === 'denied'
                          ? 'Bloqueado en navegador'
                          : pushEnabled
                            ? 'Activo'
                            : 'Desactivado'}
                    </span>
                  </div>
                  {pushStatusMessage && <p className={mutedTextClass}>{pushStatusMessage}</p>}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={toggleSound}
                    className={`min-h-[40px] px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                      soundEnabled
                        ? 'bg-[#0066ff] border-[#00a3ff] text-white'
                        : 'bg-white dark:bg-[#0a1222] border-slate-200 dark:border-[#1d2c4a]'
                    }`}
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>Sonido: {soundEnabled ? 'Sí' : 'No'}</span>
                  </button>

                  {pushSupported && (
                    <button
                      type="button"
                      disabled={pushBusy}
                      onClick={() =>
                        void (pushPermission === 'default' ? requestPushPermission() : togglePushNotifications())
                      }
                      className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] text-white text-xs font-bold disabled:opacity-60 transition-colors"
                    >
                      {pushBusy
                        ? 'Conectando...'
                        : pushEnabled
                          ? 'Desactivar Push'
                          : 'Activar Push'}
                    </button>
                  )}
                </div>
              </div>

              {/* Granular Event Toggles */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {[
                  {
                    key: 'kickoff' as const,
                    label: 'Inicio de los partidos',
                    active: prefs.kickoff,
                    onToggle: () => updatePref('kickoff', !prefs.kickoff),
                  },
                  {
                    key: 'goals' as const,
                    label: 'Goles en directo',
                    active: prefs.goals,
                    onToggle: () => updatePref('goals', !prefs.goals),
                  },
                  {
                    key: 'fulltime' as const,
                    label: 'Final de los partidos',
                    active: prefs.fulltime,
                    onToggle: () => updatePref('fulltime', !prefs.fulltime),
                  },
                  {
                    key: 'redCards' as const,
                    label: 'Tarjetas rojas',
                    active: prefs.redCards,
                    onToggle: () => updatePref('redCards', !prefs.redCards),
                  },
                  {
                    key: 'lineups' as const,
                    label: 'Alineaciones confirmadas',
                    active: prefs.lineups ?? true,
                    onToggle: () => updatePref('lineups', !(prefs.lineups ?? true)),
                  },
                  {
                    key: 'important' as const,
                    label: 'Resultados finales y destacados',
                    active: prefs.important,
                    onToggle: () => updatePref('important', !prefs.important),
                  },
                  {
                    key: 'newsAlerts' as const,
                    label: 'Noticias importantes y fichajes',
                    active: prefs.newsAlerts ?? true,
                    onToggle: () => updatePref('newsAlerts', !(prefs.newsAlerts ?? true)),
                  },
                  {
                    key: 'leagueAlerts' as const,
                    label: 'Alertas de equipos y ligas favoritas',
                    active: leagueAlertsEnabled,
                    onToggle: toggleLeagueAlerts,
                  },
                ].map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={item.onToggle}
                    className={`min-h-[46px] px-3.5 py-2 rounded-lg border flex items-center justify-between gap-2 text-xs font-semibold transition-colors ${
                      item.active
                        ? 'bg-[#0066ff]/15 border-[#00a3ff] text-slate-900 dark:text-white'
                        : 'bg-slate-50 dark:bg-[#05080f] border-slate-200 dark:border-[#1d2c4a] text-slate-600 dark:text-slate-400'
                    }`}
                    aria-pressed={item.active}
                  >
                    <span className="truncate">{item.label}</span>
                    <span className={`font-mono text-[11px] shrink-0 ${item.active ? 'text-[#00a3ff]' : ''}`}>
                      {item.active ? 'ACTIVO' : 'INACTIVO'}
                    </span>
                  </button>
                ))}
              </div>

              {/* Instant Notification Test Strip */}
              <div className="pt-2 border-t border-slate-200 dark:border-[#1d2c4a] flex flex-wrap items-center gap-2 text-xs">
                <span className={mutedTextClass}>Probar alerta ahora:</span>
                <button
                  type="button"
                  onClick={() => triggerTestAlert('goal')}
                  className="min-h-[36px] px-3 py-1 rounded-lg border border-slate-200 dark:border-[#1d2c4a] hover:border-[#00a3ff] font-semibold"
                >
                  Gol
                </button>
                <button
                  type="button"
                  onClick={() => triggerTestAlert('red_card')}
                  className="min-h-[36px] px-3 py-1 rounded-lg border border-slate-200 dark:border-[#1d2c4a] hover:border-[#00a3ff] font-semibold"
                >
                  Tarjeta roja
                </button>
                <button
                  type="button"
                  onClick={() => triggerTestAlert('lineup')}
                  className="min-h-[36px] px-3 py-1 rounded-lg border border-slate-200 dark:border-[#1d2c4a] hover:border-[#00a3ff] font-semibold"
                >
                  Alineación
                </button>
                <button
                  type="button"
                  onClick={() => triggerTestAlert('news')}
                  className="min-h-[36px] px-3 py-1 rounded-lg border border-slate-200 dark:border-[#1d2c4a] hover:border-[#00a3ff] font-semibold"
                >
                  Noticia
                </button>
              </div>
            </section>
          )}

          {/* 5. PREFERENCIAS DE FÚTBOL */}
          {shouldShowSection('preferencias-futbol') && (
            <section id="preferencias-futbol" className={surfaceClass}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-base sm:text-lg font-display font-bold flex items-center gap-2">
                    <Star className="w-5 h-5 text-[#f5c451] shrink-0" />
                    <span>5. Preferencias de fútbol</span>
                  </h2>
                  <p className={`text-xs mt-1 ${mutedTextClass}`}>
                    Elige ligas, equipos, jugadores, competiciones y selecciones favoritas, además de filtrar fútbol masculino o femenino en la portada.
                  </p>
                </div>
                <Link
                  to="/favoritos"
                  className="text-xs font-semibold text-[#00a3ff] hover:underline whitespace-nowrap"
                >
                  Gestionar en Favoritos
                </Link>
              </div>

              {/* Masculino / Femenino / Ambos */}
              <div className="space-y-2">
                <div className="text-xs font-semibold">Cobertura de fútbol en portada</div>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'all' as FootballScopeMode, label: 'Masculino y Femenino' },
                      { id: 'men' as FootballScopeMode, label: 'Solo Masculino' },
                      { id: 'women' as FootballScopeMode, label: 'Solo Femenino' },
                    ]
                  ).map((scope) => {
                    const active = settings.footballScope === scope.id;
                    return (
                      <button
                        key={scope.id}
                        type="button"
                        onClick={() => updateSetting('footballScope', scope.id)}
                        className={`min-h-[44px] px-3 py-2 rounded-lg border text-xs font-semibold transition-colors ${
                          active
                            ? 'bg-[#0066ff] border-[#00a3ff] text-white'
                            : 'bg-slate-50 dark:bg-[#05080f] border-slate-200 dark:border-[#1d2c4a] hover:border-[#00a3ff]'
                        }`}
                        aria-pressed={active}
                      >
                        {scope.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Counters Summary */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div className={`${subSurfaceClass} p-3`}>
                  <div className={mutedTextClass}>Ligas / Competiciones</div>
                  <div className="text-lg font-mono font-bold tabular-nums text-[#00a3ff]">
                    {favoriteLeagueIds.length}
                  </div>
                </div>
                <div className={`${subSurfaceClass} p-3`}>
                  <div className={mutedTextClass}>Equipos favoritos</div>
                  <div className="text-lg font-mono font-bold tabular-nums text-[#00a3ff]">
                    {favoriteTeamIds.length}
                  </div>
                </div>
                <div className={`${subSurfaceClass} p-3`}>
                  <div className={mutedTextClass}>Jugadores favoritos</div>
                  <div className="text-lg font-mono font-bold tabular-nums text-[#00a3ff]">
                    {favoritePlayers.length}
                  </div>
                </div>
                <div className={`${subSurfaceClass} p-3`}>
                  <div className={mutedTextClass}>Selecciones</div>
                  <div className="text-lg font-mono font-bold tabular-nums text-[#00a3ff]">
                    {settings.favoriteNationalTeamIds.length}
                  </div>
                </div>
              </div>

              {/* Searchable Picker Tabs */}
              <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-[#1d2c4a]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 overflow-x-auto max-w-full">
                    {(
                      [
                        { id: 'leagues', label: 'Ligas y Competiciones' },
                        { id: 'teams', label: 'Equipos' },
                        { id: 'players', label: 'Jugadores' },
                        { id: 'national', label: 'Selecciones' },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => {
                          setFootballPickerTab(tab.id);
                          setFootballSearch('');
                        }}
                        className={`min-h-[38px] px-3 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap transition-colors ${
                          footballPickerTab === tab.id
                            ? 'bg-[#0066ff] border-[#00a3ff] text-white'
                            : 'bg-slate-50 dark:bg-[#05080f] border-slate-200 dark:border-[#1d2c4a]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="relative">
                  <Search className="w-4 h-4 text-[#00a3ff] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={footballSearch}
                    onChange={(e) => setFootballSearch(e.target.value)}
                    placeholder="Buscar para añadir o quitar favoritos..."
                    aria-label="Buscar en catálogo de fútbol favorito"
                    className="w-full min-h-[42px] pl-9 pr-3 rounded-lg bg-slate-50 dark:bg-[#05080f] border border-slate-200 dark:border-[#1d2c4a] text-xs focus:outline-none focus:border-[#00a3ff]"
                  />
                </div>

                {catalogLoading ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {[1, 2, 3, 4].map((n) => (
                      <div
                        key={n}
                        className="h-12 rounded-lg bg-slate-100 dark:bg-[#05080f] border border-slate-200 dark:border-[#1d2c4a] animate-pulse"
                      />
                    ))}
                  </div>
                ) : filteredFootballCatalog.length === 0 ? (
                  <div className={`${subSurfaceClass} p-4 text-xs ${mutedTextClass}`}>
                    No hay resultados disponibles con ese filtro. Prueba otro término o abre Favoritos.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-1">
                    {footballPickerTab === 'leagues' &&
                      (filteredFootballCatalog as League[]).map((league) => {
                        const selected = favoriteLeagueIds.includes(league.id);
                        return (
                          <button
                            key={league.id}
                            type="button"
                            onClick={() => toggleFavoriteLeague(league.id)}
                            className={`min-h-[44px] px-3 py-2 rounded-lg border flex items-center justify-between gap-2 text-left text-xs transition-colors ${
                              selected
                                ? 'bg-[#0066ff]/15 border-[#00a3ff] font-semibold'
                                : 'bg-slate-50 dark:bg-[#05080f] border-slate-200 dark:border-[#1d2c4a] hover:border-[#00a3ff]'
                            }`}
                          >
                            <span className="truncate">
                              {league.name} · <span className={mutedTextClass}>{league.country}</span>
                            </span>
                            <Star className={`w-4 h-4 shrink-0 ${selected ? 'fill-[#f5c451] text-[#f5c451]' : 'text-slate-400'}`} />
                          </button>
                        );
                      })}

                    {footballPickerTab === 'teams' &&
                      (filteredFootballCatalog as TeamSummary[]).map((team) => {
                        const selected = favoriteTeamIds.includes(team.id);
                        return (
                          <button
                            key={team.id}
                            type="button"
                            onClick={() => toggleFavoriteTeam(team.id)}
                            className={`min-h-[44px] px-3 py-2 rounded-lg border flex items-center justify-between gap-2 text-left text-xs transition-colors ${
                              selected
                                ? 'bg-[#0066ff]/15 border-[#00a3ff] font-semibold'
                                : 'bg-slate-50 dark:bg-[#05080f] border-slate-200 dark:border-[#1d2c4a] hover:border-[#00a3ff]'
                            }`}
                          >
                            <span className="truncate">
                              {team.name} · <span className={mutedTextClass}>{team.leagueName}</span>
                            </span>
                            <Star className={`w-4 h-4 shrink-0 ${selected ? 'fill-[#f5c451] text-[#f5c451]' : 'text-slate-400'}`} />
                          </button>
                        );
                      })}

                    {footballPickerTab === 'players' &&
                      (filteredFootballCatalog as WorldPlayerItem[]).map((player) => {
                        const selected = favoritePlayers.some((fp) => fp.id === player.playerId);
                        return (
                          <button
                            key={player.id}
                            type="button"
                            onClick={() =>
                              toggleFavoritePlayer({
                                id: player.playerId,
                                name: player.name,
                                teamName: player.teamName,
                                photo: player.photo,
                              })
                            }
                            className={`min-h-[44px] px-3 py-2 rounded-lg border flex items-center justify-between gap-2 text-left text-xs transition-colors ${
                              selected
                                ? 'bg-[#0066ff]/15 border-[#00a3ff] font-semibold'
                                : 'bg-slate-50 dark:bg-[#05080f] border-slate-200 dark:border-[#1d2c4a] hover:border-[#00a3ff]'
                            }`}
                          >
                            <span className="truncate">
                              {player.name} · <span className={mutedTextClass}>{player.teamName}</span>
                            </span>
                            <Star className={`w-4 h-4 shrink-0 ${selected ? 'fill-[#f5c451] text-[#f5c451]' : 'text-slate-400'}`} />
                          </button>
                        );
                      })}

                    {footballPickerTab === 'national' &&
                      (filteredFootballCatalog as WorldCountry[]).map((country) => {
                        const code = country.shortCode.toUpperCase();
                        const selected = settings.favoriteNationalTeamIds.includes(code);
                        return (
                          <button
                            key={country.id}
                            type="button"
                            onClick={() => toggleFavoriteNationalTeam(code)}
                            className={`min-h-[44px] px-3 py-2 rounded-lg border flex items-center justify-between gap-2 text-left text-xs transition-colors ${
                              selected
                                ? 'bg-[#0066ff]/15 border-[#00a3ff] font-semibold'
                                : 'bg-slate-50 dark:bg-[#05080f] border-slate-200 dark:border-[#1d2c4a] hover:border-[#00a3ff]'
                            }`}
                          >
                            <span className="truncate">
                              {country.name} · <span className={mutedTextClass}>{country.confederation}</span>
                            </span>
                            <Star className={`w-4 h-4 shrink-0 ${selected ? 'fill-[#f5c451] text-[#f5c451]' : 'text-slate-400'}`} />
                          </button>
                        );
                      })}
                  </div>
                )}
              </div>
            </section>
          )}

          {/* 6. HYMKOORA TV */}
          {shouldShowSection('hymkoora-tv') && (
            <section id="hymkoora-tv" className={surfaceClass}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-base sm:text-lg font-display font-bold flex items-center gap-2">
                    <Tv className="w-5 h-5 text-[#00a3ff] shrink-0" />
                    <span>6. HYMKOORA TV · Guía de retransmisiones</span>
                  </h2>
                  <p className={`text-xs mt-1 ${mutedTextClass}`}>
                    Configura tu país de emisión, canales favoritos, plataformas oficiales y consulta la agenda televisiva adaptada.
                  </p>
                </div>
                <Link
                  to="/hymkoora-tv"
                  className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Tv className="w-3.5 h-3.5" />
                  <span>Abrir HYMKOORA TV</span>
                </Link>
              </div>

              {/* País de retransmisión */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                <div className="space-y-1.5">
                  <label htmlFor="tv-country-select" className="block text-xs font-semibold">
                    País predeterminado de retransmisión
                  </label>
                  <select
                    id="tv-country-select"
                    value={settings.tvCountryCode}
                    onChange={(e) => updateSetting('tvCountryCode', e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-lg bg-slate-50 dark:bg-[#05080f] border border-slate-200 dark:border-[#1d2c4a] text-xs focus:outline-none focus:border-[#00a3ff]"
                  >
                    <option value="">Seguir zona horaria general ({broadcastCountryCode})</option>
                    {TV_GUIDE_COUNTRIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.flag} {c.name} ({c.timeZone})
                      </option>
                    ))}
                  </select>
                </div>
                <div className={`${subSurfaceClass} min-h-[44px] px-3 py-2 flex items-center justify-between text-xs`}>
                  <span className={mutedTextClass}>País TV activo:</span>
                  <span className="font-mono font-bold text-[#00a3ff]">{effectiveTvCountry}</span>
                </div>
              </div>

              {/* Canales favoritos */}
              <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-[#1d2c4a]">
                <div className="text-xs font-semibold">Canales favoritos en la agenda</div>
                <div className="flex flex-wrap gap-2">
                  {CURATED_TV_CHANNELS.map((ch) => {
                    const active = settings.favoriteTvChannels.includes(ch);
                    return (
                      <button
                        key={ch}
                        type="button"
                        onClick={() => toggleFavoriteTvChannel(ch)}
                        className={`min-h-[38px] px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                          active
                            ? 'bg-[#0066ff] border-[#00a3ff] text-white'
                            : 'bg-slate-50 dark:bg-[#05080f] border-slate-200 dark:border-[#1d2c4a] hover:border-[#00a3ff]'
                        }`}
                        aria-pressed={active}
                      >
                        <Star className={`w-3.5 h-3.5 ${active ? 'fill-[#f5c451] text-[#f5c451]' : 'text-slate-400'}`} />
                        <span>{ch}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Plataformas oficiales */}
              <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-[#1d2c4a]">
                <div className="text-xs font-semibold">Plataformas oficiales habilitadas</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {OFFICIAL_PLATFORMS.map((plat) => {
                    const active = settings.favoriteTvPlatforms.includes(plat.id);
                    return (
                      <div
                        key={plat.id}
                        className={`${subSurfaceClass} p-3 flex items-center justify-between gap-2`}
                      >
                        <button
                          type="button"
                          onClick={() => toggleFavoriteTvPlatform(plat.id)}
                          className="text-left min-w-0 flex-1"
                        >
                          <div className="text-xs font-bold flex items-center gap-1.5 truncate">
                            <Check className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-[#00a3ff]' : 'opacity-25'}`} />
                            <span className="truncate">{plat.name}</span>
                          </div>
                          <div className={`text-[11px] truncate ${mutedTextClass}`}>{plat.country}</div>
                        </button>
                        <a
                          href={plat.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs font-semibold text-[#00a3ff] hover:underline shrink-0 inline-flex items-center gap-1"
                        >
                          <span>Web</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Agenda rápida de retransmisiones */}
              {tvPreviewMatches.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-[#1d2c4a]">
                  <div className="text-xs font-semibold">
                    Próximos horarios TV ({effectiveTvCountry} · {resolvedTimeZone})
                  </div>
                  <div className="divide-y divide-slate-200 dark:divide-[#1d2c4a] rounded-lg border border-slate-200 dark:border-[#1d2c4a] overflow-hidden">
                    {tvPreviewMatches.map((m) => {
                      const chs = getCountryBroadcastChannels(m, effectiveTvCountry);
                      const localTime = formatMatchTimeForZone(
                        m.kickoffIso,
                        m.kickoffTime,
                        resolvedTimeZone,
                        intlLocale,
                        timeFormat,
                      );
                      return (
                        <div
                          key={m.id}
                          className="px-3.5 py-2.5 bg-slate-50 dark:bg-[#05080f] flex flex-wrap items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <span className="font-bold">
                              {m.homeTeam.name} vs {m.awayTeam.name}
                            </span>
                            <span className={`ml-2 ${mutedTextClass}`}>{m.leagueName}</span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-mono font-bold text-[#00a3ff] tabular-nums">{localTime}</span>
                            {chs[0] && (
                              <a
                                href={chs[0].url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[#00a3ff] hover:underline font-semibold"
                              >
                                {chs[0].name}
                              </a>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>
          )}

          {/* 7. CUENTA Y PERFIL */}
          {shouldShowSection('cuenta-perfil') && (
            <section id="cuenta-perfil" className={surfaceClass}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-base sm:text-lg font-display font-bold flex items-center gap-2">
                    <User className="w-5 h-5 text-[#00a3ff] shrink-0" />
                    <span>7. Cuenta y perfil</span>
                  </h2>
                  <p className={`text-xs mt-1 ${mutedTextClass}`}>
                    Inicia sesión o crea tu cuenta para guardar tu nombre, foto de perfil, favoritos y preferencias en la nube.
                  </p>
                </div>
                <Link
                  to="/cuenta"
                  className="text-xs font-semibold text-[#00a3ff] hover:underline whitespace-nowrap"
                >
                  Ir a Mi Cuenta ({pinEnabled ? 'PIN activo' : 'PIN'})
                </Link>
              </div>

              {!user ? (
                <div className={`${subSurfaceClass} p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3`}>
                  <div className="space-y-1 text-xs">
                    <div className="font-bold text-sm">Aún no has iniciado sesión en HYMKOORA</div>
                    <p className={mutedTextClass}>
                      Tus ajustes locales ya están guardados, pero con una cuenta los sincronizas en todos tus dispositivos.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openAuthModal('login')}
                      className="min-h-[42px] px-4 py-2 rounded-lg border border-slate-200 dark:border-[#1d2c4a] hover:border-[#00a3ff] text-xs font-bold"
                    >
                      Iniciar sesión
                    </button>
                    <button
                      type="button"
                      onClick={() => openAuthModal('register')}
                      className="min-h-[42px] px-4 py-2 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] text-white text-xs font-bold"
                    >
                      Crear cuenta
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSaveProfile} className="space-y-4">
                  <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                    <div className="w-16 h-16 rounded-xl bg-[#05080f] border border-[#00a3ff]/60 flex items-center justify-center overflow-hidden shrink-0">
                      {profilePhotoUrl && !avatarLoadError ? (
                        <img
                          src={profilePhotoUrl}
                          alt={profileName || 'Avatar HYMKOORA'}
                          referrerPolicy="no-referrer"
                          onError={() => setAvatarLoadError(true)}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="font-display font-extrabold text-lg text-[#00a3ff]">
                          {(profileName || user.email || 'HY').slice(0, 2).toUpperCase()}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="text-sm font-bold truncate">
                        {user.displayName || 'Aficionado HYMKOORA'}
                      </div>
                      <div className={`text-xs truncate ${mutedTextClass}`}>
                        {user.email || 'Cuenta conectada'} · {syncLabel}
                      </div>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {AVATAR_PRESETS.map((av) => (
                          <button
                            key={av.id}
                            type="button"
                            onClick={() => {
                              setProfilePhotoUrl(av.url);
                              setAvatarLoadError(false);
                            }}
                            className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-[#1d2c4a] hover:border-[#00a3ff] text-[11px] font-semibold"
                          >
                            {av.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label htmlFor="profile-display-name" className="block text-xs font-semibold">
                        Nombre de usuario
                      </label>
                      <input
                        id="profile-display-name"
                        type="text"
                        value={profileName}
                        onChange={(e) => setProfileName(e.target.value)}
                        placeholder="Tu nombre en HYMKOORA"
                        maxLength={80}
                        className="w-full min-h-[44px] px-3 rounded-lg bg-slate-50 dark:bg-[#05080f] border border-slate-200 dark:border-[#1d2c4a] text-xs sm:text-sm focus:outline-none focus:border-[#00a3ff]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label htmlFor="profile-photo-url" className="block text-xs font-semibold">
                        Foto de perfil (URL)
                      </label>
                      <input
                        id="profile-photo-url"
                        type="url"
                        value={profilePhotoUrl}
                        onChange={(e) => {
                          setProfilePhotoUrl(e.target.value);
                          setAvatarLoadError(false);
                        }}
                        placeholder="https://..."
                        maxLength={480}
                        className="w-full min-h-[44px] px-3 rounded-lg bg-slate-50 dark:bg-[#05080f] border border-slate-200 dark:border-[#1d2c4a] text-xs sm:text-sm focus:outline-none focus:border-[#00a3ff]"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-[#1d2c4a]">
                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={() => void signOutUser()}
                      className="min-h-[42px] px-4 py-2 rounded-lg border border-slate-200 dark:border-[#1d2c4a] hover:border-red-500/60 text-xs font-semibold text-red-500 dark:text-red-400"
                    >
                      Cerrar sesión
                    </button>

                    <button
                      type="submit"
                      disabled={profileSaving}
                      className="min-h-[42px] px-5 py-2 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] text-white text-xs font-bold disabled:opacity-60"
                    >
                      {profileSaving ? 'Guardando...' : 'Guardar perfil'}
                    </button>
                  </div>
                </form>
              )}
            </section>
          )}

          {/* 8. PRIVACIDAD Y SEGURIDAD */}
          {shouldShowSection('privacidad-seguridad') && (
            <section id="privacidad-seguridad" className={surfaceClass}>
              <div>
                <h2 className="text-base sm:text-lg font-display font-bold flex items-center gap-2">
                  <Lock className="w-5 h-5 text-[#00a3ff] shrink-0" />
                  <span>8. Privacidad y seguridad</span>
                </h2>
                <p className={`text-xs mt-1 ${mutedTextClass}`}>
                  Gestiona tu consentimiento de cookies, permisos de notificación, protección de datos, caché local y eliminación de cuenta.
                </p>
              </div>

              {/* Cookies */}
              <div className="space-y-2">
                <div className="text-xs font-semibold">Gestión de cookies y almacenamiento</div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'all' as CookieConsentMode, label: 'Aceptar todas' },
                      { id: 'essential' as CookieConsentMode, label: 'Solo esenciales' },
                      { id: 'custom' as CookieConsentMode, label: 'Personalizada' },
                    ]
                  ).map((mode) => {
                    const active = settings.cookieConsent === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => {
                          updateSetting('cookieConsent', mode.id);
                          if (mode.id === 'essential') updateSetting('analyticsConsent', false);
                          if (mode.id === 'all') updateSetting('analyticsConsent', true);
                        }}
                        className={`min-h-[44px] px-3 py-2 rounded-lg border text-xs font-semibold transition-colors ${
                          active
                            ? 'bg-[#0066ff] border-[#00a3ff] text-white'
                            : 'bg-slate-50 dark:bg-[#05080f] border-slate-200 dark:border-[#1d2c4a] hover:border-[#00a3ff]'
                        }`}
                        aria-pressed={active}
                      >
                        {mode.label}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const next = !settings.analyticsConsent;
                    updateSetting('analyticsConsent', next);
                    updateSetting('cookieConsent', 'custom');
                  }}
                  className={`w-full min-h-[44px] px-3.5 py-2 rounded-lg border flex items-center justify-between text-xs font-semibold ${
                    settings.analyticsConsent
                      ? 'bg-[#0066ff]/15 border-[#00a3ff]'
                      : 'bg-slate-50 dark:bg-[#05080f] border-slate-200 dark:border-[#1d2c4a]'
                  }`}
                >
                  <span>Permitir analítica de uso y rendimiento para mejorar HYMKOORA</span>
                  <span className="font-mono text-[#00a3ff]">
                    {settings.analyticsConsent ? 'ACTIVA' : 'DESACTIVADA'}
                  </span>
                </button>
              </div>

              {/* Protección de datos & acciones de seguridad */}
              <div className={`${subSurfaceClass} p-4 space-y-3 text-xs`}>
                <div className="flex items-start gap-2.5">
                  <Shield className="w-4 h-4 text-[#00a3ff] shrink-0 mt-0.5" />
                  <p className={mutedTextClass}>
                    HYMKOORA protege tus datos bajo reglas estrictas de Firebase Security Rules: únicamente tu cuenta autenticada puede leer, modificar o eliminar tus favoritos y ajustes personales.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={cacheClearing}
                    onClick={() => void handleClearCache()}
                    className="min-h-[40px] px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#1d2c4a] hover:border-[#00a3ff] text-xs font-semibold"
                  >
                    {cacheClearing ? 'Limpiando...' : `Limpiar caché local (${cachedCount})`}
                  </button>

                  {user && (
                    <>
                      <button
                        type="button"
                        onClick={() => void signOutAllSessions()}
                        className="min-h-[40px] px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#1d2c4a] hover:border-[#00a3ff] text-xs font-semibold"
                      >
                        Cerrar sesión en este dispositivo
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setConfirmDeleteOpen((v) => !v);
                          setDeleteError(null);
                        }}
                        className="min-h-[40px] px-3.5 py-1.5 rounded-lg border border-red-500/50 hover:bg-red-500/15 text-xs font-semibold text-red-500 dark:text-red-400 inline-flex items-center gap-1.5"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Eliminar cuenta</span>
                      </button>
                    </>
                  )}
                </div>

                {confirmDeleteOpen && user && (
                  <div className="p-3.5 rounded-lg bg-red-950/30 border border-red-500/50 space-y-2.5">
                    <div className="font-bold text-red-400">
                      Confirmar eliminación definitiva de la cuenta
                    </div>
                    <p className="text-slate-300">
                      Esta acción borrará tu perfil, favoritos guardados, tablas y preferencias sincronizadas en HYMKOORA de forma permanente.
                    </p>
                    {deleteError && <p className="text-red-300 font-semibold">{deleteError}</p>}
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteOpen(false)}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-[#1d2c4a] text-xs font-semibold text-white"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        disabled={deleteBusy}
                        onClick={() => void handleDeleteAccount()}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold disabled:opacity-60"
                      >
                        {deleteBusy ? 'Eliminando...' : 'Sí, eliminar mi cuenta'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* 9. APLICACIÓN */}
          {shouldShowSection('aplicacion') && (
            <section id="aplicacion" className={surfaceClass}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-base sm:text-lg font-display font-bold flex items-center gap-2">
                    <Smartphone className="w-5 h-5 text-[#00a3ff] shrink-0" />
                    <span>9. Aplicación, PWA y rendimiento</span>
                  </h2>
                  <p className={`text-xs mt-1 ${mutedTextClass}`}>
                    Instala la app en móvil, tablet o PC, gestiona el modo sin conexión, ahorro de datos y velocidad de actualización en directo.
                  </p>
                </div>
                <Link
                  to="/descargar-app"
                  className="text-xs font-semibold text-[#00a3ff] hover:underline whitespace-nowrap"
                >
                  Centro de descarga PWA
                </Link>
              </div>

              {/* Dispositivos y PWA */}
              <div className={`${subSurfaceClass} p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3`}>
                <div className="space-y-1 text-xs">
                  <div className="font-bold flex items-center gap-2">
                    <Monitor className="w-4 h-4 text-[#00a3ff]" />
                    <span>
                      {isInstalled
                        ? 'Aplicación instalada en modo nativo (PWA)'
                        : 'Compatible con Móvil, Tablet y PC'}
                    </span>
                  </div>
                  <p className={mutedTextClass}>
                    Diseño adaptable automático, acceso desde pantalla de inicio y caché inteligente offline.
                  </p>
                </div>

                {!isInstalled && (
                  <button
                    type="button"
                    onClick={() => void handlePwaInstall()}
                    className="min-h-[42px] px-4 py-2 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] text-white text-xs font-bold inline-flex items-center gap-2 shrink-0"
                  >
                    <Download className="w-4 h-4" />
                    <span>{isInstallable ? 'Instalar aplicación' : 'Cómo instalar App'}</span>
                  </button>
                )}
              </div>

              {iosGuideOpen && (
                <div className={`${subSurfaceClass} p-3.5 text-xs space-y-1.5 border-[#00a3ff]/60`}>
                  <div className="font-bold text-[#00a3ff]">Instalación manual en móvil o escritorio</div>
                  <p className={mutedTextClass}>
                    En iPhone/iPad (Safari), pulsa el botón <strong>Compartir</strong> y elige{' '}
                    <strong>Añadir a pantalla de inicio</strong>. En Chrome/Edge de escritorio o Android, abre el menú del navegador y selecciona{' '}
                    <strong>Instalar HYMKOORA</strong>.
                  </p>
                </div>
              )}

              {/* Offline + Ahorro de datos */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setManualOffline(!manualOffline)}
                  className={`min-h-[58px] px-4 py-3 rounded-lg border text-left flex items-center justify-between gap-3 transition-colors ${
                    manualOffline
                      ? 'bg-[#0066ff] border-[#00a3ff] text-white'
                      : 'bg-slate-50 dark:bg-[#05080f] border-slate-200 dark:border-[#1d2c4a] hover:border-[#00a3ff]'
                  }`}
                  aria-pressed={manualOffline}
                >
                  <div>
                    <div className="text-xs font-bold flex items-center gap-1.5">
                      {manualOffline || !isNetworkOnline ? (
                        <WifiOff className="w-4 h-4" />
                      ) : (
                        <Wifi className="w-4 h-4 text-[#00a3ff]" />
                      )}
                      <span>Modo sin conexión</span>
                    </div>
                    <div className={`text-[11px] mt-0.5 ${manualOffline ? 'text-white/90' : mutedTextClass}`}>
                      {cachedCount} vistas guardadas en dispositivo
                    </div>
                  </div>
                  <span className="font-mono text-xs">{manualOffline ? 'ON' : 'AUTO'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => updateSetting('dataSaver', !settings.dataSaver)}
                  className={`min-h-[58px] px-4 py-3 rounded-lg border text-left flex items-center justify-between gap-3 transition-colors ${
                    settings.dataSaver
                      ? 'bg-[#0066ff] border-[#00a3ff] text-white'
                      : 'bg-slate-50 dark:bg-[#05080f] border-slate-200 dark:border-[#1d2c4a] hover:border-[#00a3ff]'
                  }`}
                  aria-pressed={settings.dataSaver}
                >
                  <div>
                    <div className="text-xs font-bold">Ahorro de datos</div>
                    <div className={`text-[11px] mt-0.5 ${settings.dataSaver ? 'text-white/90' : mutedTextClass}`}>
                      Reduce frecuencia de recarga a cada 45s
                    </div>
                  </div>
                  <span className="font-mono text-xs">{settings.dataSaver ? 'ON' : 'OFF'}</span>
                </button>
              </div>

              {/* Rendimiento y velocidad */}
              <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-[#1d2c4a]">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold inline-flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5 text-[#00a3ff]" />
                    <span>Rendimiento y velocidad en directo</span>
                  </span>
                  <span className="font-mono text-[#00a3ff] tabular-nums">
                    Actualización actual: {pollingIntervalMs / 1000}s
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'turbo' as PerformanceMode, label: 'Máxima velocidad (10s)' },
                      { id: 'balanced' as PerformanceMode, label: 'Equilibrado (15s)' },
                      { id: 'eco' as PerformanceMode, label: 'Ahorro batería (45s)' },
                    ]
                  ).map((mode) => {
                    const active = settings.performanceMode === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => updateSetting('performanceMode', mode.id)}
                        className={`min-h-[44px] px-3 py-2 rounded-lg border text-xs font-semibold transition-colors ${
                          active
                            ? 'bg-[#0066ff] border-[#00a3ff] text-white'
                            : 'bg-slate-50 dark:bg-[#05080f] border-slate-200 dark:border-[#1d2c4a] hover:border-[#00a3ff]'
                        }`}
                        aria-pressed={active}
                      >
                        {mode.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>
          )}

          {/* 10. INFORMACIÓN */}
          {shouldShowSection('informacion') && (
            <section id="informacion" className={surfaceClass}>
              <div>
                <h2 className="text-base sm:text-lg font-display font-bold flex items-center gap-2">
                  <Info className="w-5 h-5 text-[#00a3ff] shrink-0" />
                  <span>10. Información sobre HYMKOORA</span>
                </h2>
                <p className={`text-xs mt-1 ${mutedTextClass}`}>
                  Sobre HYMKOORA – La Casa del Fútbol Mundial, soporte oficial, política de privacidad, términos y versión de la plataforma.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className={`${subSurfaceClass} p-4 space-y-2`}>
                  <div className="font-bold text-sm">HYMKOORA · Todo el fútbol mundial</div>
                  <p className={mutedTextClass}>
                    Plataforma deportiva oficial de HYM_YT con marcadores en directo, calendarios, clasificaciones, plantillas, estadísticas, estadios, fútbol femenino y guía legal HYMKOORA TV.
                  </p>
                  <div className="pt-1 font-mono text-[#00a3ff]">
                    Versión de la plataforma: HYMKOORA 2.0
                  </div>
                </div>

                <div className={`${subSurfaceClass} p-4 space-y-2.5`}>
                  <div className="font-bold text-sm flex items-center gap-2">
                    <Mail className="w-4 h-4 text-[#00a3ff]" />
                    <span>Contacto y canales oficiales HYM_YT</span>
                  </div>
                  <a
                    href="mailto:hymkoora@gmail.com"
                    className="block font-semibold text-[#00a3ff] hover:underline"
                  >
                    hymkoora@gmail.com
                  </a>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {OFFICIAL_SOCIAL_LINKS.map((link) => (
                      <a
                        key={link.url}
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-[#1d2c4a] hover:border-[#00a3ff] text-[11px] font-semibold inline-flex items-center gap-1"
                      >
                        <span>{link.label}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ))}
                  </div>
                </div>
              </div>

              {/* Legal Viewers */}
              <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-slate-200 dark:border-[#1d2c4a]">
                <button
                  type="button"
                  onClick={() => setLegalModal(legalModal === 'privacy' ? null : 'privacy')}
                  className="min-h-[40px] px-4 py-2 rounded-lg border border-slate-200 dark:border-[#1d2c4a] hover:border-[#00a3ff] text-xs font-semibold"
                >
                  Política de privacidad
                </button>
                <button
                  type="button"
                  onClick={() => setLegalModal(legalModal === 'terms' ? null : 'terms')}
                  className="min-h-[40px] px-4 py-2 rounded-lg border border-slate-200 dark:border-[#1d2c4a] hover:border-[#00a3ff] text-xs font-semibold"
                >
                  Términos y condiciones
                </button>
              </div>

              {legalModal && (
                <div className={`${subSurfaceClass} p-4 space-y-2 text-xs leading-relaxed`}>
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-sm text-[#00a3ff]">
                      {legalModal === 'privacy' ? 'Política de privacidad de HYMKOORA' : 'Términos y condiciones de uso'}
                    </strong>
                    <button
                      type="button"
                      onClick={() => setLegalModal(null)}
                      className="text-xs font-semibold hover:underline"
                    >
                      Cerrar
                    </button>
                  </div>
                  {legalModal === 'privacy' ? (
                    <p className={mutedTextClass}>
                      HYMKOORA almacena tus preferencias de idioma, zona horaria, apariencia, canales favoritos y equipos seguidos de forma local en tu navegador y, cuando inicias sesión, en tu documento privado de Firebase protegido mediante autenticación. No vendemos datos personales a terceros. Puedes limpiar la caché local o eliminar tu cuenta en cualquier momento desde la sección Privacidad y seguridad.
                    </p>
                  ) : (
                    <p className={mutedTextClass}>
                      HYMKOORA es una plataforma informativa de seguimiento futbolístico. Los horarios se muestran en la zona horaria elegida con conversión automática de horario de verano. La guía HYMKOORA TV enlaza exclusivamente a operadores y televisiones con derechos oficiales en cada país, sin alojar ni retransmitir señales no autorizadas.
                    </p>
                  )}
                </div>
              )}
            </section>
          )}
        </div>

        {/* Right Live Preview & Status Column */}
        <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-20">
          <section className={surfaceClass}>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-display font-bold">{langDict.settingsPreviewTitle}</h2>
              <span className="font-mono text-xs text-[#00a3ff] uppercase">
                {currentLangMeta.flag} {lang}
              </span>
            </div>

            {/* Live Clock & Date */}
            <div className={`${subSurfaceClass} p-4 space-y-1.5`}>
              <div className={`text-xs ${mutedTextClass}`}>{langDict.settingsPreviewClock}</div>
              <div className="text-3xl font-mono font-extrabold tabular-nums tracking-tight">
                {inspection.currentTime}
              </div>
              <div className={`text-xs capitalize ${mutedTextClass}`}>{inspection.currentDate}</div>
              <div className="text-xs font-mono text-[#00a3ff]">
                Fecha configurada: {formatMatchDate(now)}
              </div>
              <div className="pt-2 border-t border-slate-200 dark:border-[#1d2c4a] flex flex-wrap items-center gap-2 text-xs">
                <span className="font-mono text-[#00a3ff]">{resolvedTimeZone}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{inspection.offsetLabel}</span>
              </div>
            </div>

            {/* DST Notice */}
            <div className={`${subSurfaceClass} p-3.5 space-y-1`}>
              <div className="flex items-center gap-2 text-xs font-semibold">
                <Globe2 className="w-4 h-4 text-[#00a3ff] shrink-0" />
                <span>
                  {inspection.observesDst
                    ? inspection.isDstActive
                      ? langDict.settingsDstActive
                      : langDict.settingsDstStandard
                    : langDict.settingsDstNone}
                </span>
              </div>
              <p className={`text-xs leading-relaxed ${mutedTextClass}`}>{langDict.settingsDstNote}</p>
            </div>

            {/* Sample Match Kickoffs */}
            <div className="space-y-2">
              <div className="text-xs font-semibold">{langDict.settingsPreviewMatches}</div>
              <div className="divide-y divide-slate-200 dark:divide-[#1d2c4a] rounded-lg border border-slate-200 dark:border-[#1d2c4a] overflow-hidden">
                {sampleConvertedMatches.map((slot) => (
                  <div
                    key={slot.id}
                    className="px-3.5 py-2.5 bg-slate-50 dark:bg-[#05080f] flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="truncate">{slot.label}</span>
                    <span className="font-mono font-bold text-[#00a3ff] tabular-nums shrink-0">
                      {slot.formatted}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Summary of Active App & Football Config */}
            <div className="pt-2 border-t border-slate-200 dark:border-[#1d2c4a] space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className={mutedTextClass}>Tema y estilo</span>
                <span className="font-semibold">
                  {theme === 'dark' ? 'Oscuro' : 'Claro'} · {settings.textSize}
                </span>
              </div>
              <div className="flex justify-between">
                <span className={mutedTextClass}>Fútbol portada</span>
                <span className="font-semibold">
                  {settings.footballScope === 'all'
                    ? 'Masculino + Femenino'
                    : settings.footballScope === 'women'
                      ? 'Solo Femenino'
                      : 'Solo Masculino'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className={mutedTextClass}>HYMKOORA TV</span>
                <span className="font-mono font-semibold text-[#00a3ff]">
                  {effectiveTvCountry} ({settings.favoriteTvChannels.length} canales)
                </span>
              </div>
              <div className="flex justify-between">
                <span className={mutedTextClass}>Actualización en vivo</span>
                <span className="font-mono font-semibold tabular-nums">
                  Cada {pollingIntervalMs / 1000}s
                </span>
              </div>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
