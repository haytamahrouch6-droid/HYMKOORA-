export type SupportedLang = 'es' | 'en' | 'fr' | 'de' | 'it' | 'pt' | 'ca' | 'ar';
export type TimeFormatMode = '24h' | '12h';

export interface LanguageOption {
  code: SupportedLang;
  label: string;
  nativeLabel: string;
  flag: string;
  rtl?: boolean;
  intlLocale: string;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'es', label: 'Español', nativeLabel: 'Español', flag: '🇪🇸', intlLocale: 'es-ES' },
  { code: 'en', label: 'Inglés', nativeLabel: 'English', flag: '🇬🇧', intlLocale: 'en-GB' },
  { code: 'fr', label: 'Francés', nativeLabel: 'Français', flag: '🇫🇷', intlLocale: 'fr-FR' },
  { code: 'de', label: 'Alemán', nativeLabel: 'Deutsch', flag: '🇩🇪', intlLocale: 'de-DE' },
  { code: 'it', label: 'Italiano', nativeLabel: 'Italiano', flag: '🇮🇹', intlLocale: 'it-IT' },
  { code: 'pt', label: 'Portugués', nativeLabel: 'Português', flag: '🇵🇹', intlLocale: 'pt-PT' },
  { code: 'ca', label: 'Catalán', nativeLabel: 'Català', flag: '🌍', intlLocale: 'ca-ES' },
  { code: 'ar', label: 'Árabe', nativeLabel: 'العربية', flag: '🇲🇦', rtl: true, intlLocale: 'ar-MA' },
];

export interface TimeZonePreset {
  id: string;
  countryCode: string;
  countryGroup: string;
  regionLabel: string;
  label: string;
  flag: string;
  timeZone: string;
  shortLabel: string;
}

export const WORLD_TIMEZONE_PRESETS: TimeZonePreset[] = [
  {
    id: 'auto',
    countryCode: 'AUTO',
    countryGroup: 'AUTO',
    regionLabel: 'Automática (según dispositivo)',
    label: 'Hora local (Automática)',
    flag: '🌍',
    timeZone: 'auto',
    shortLabel: 'Local',
  },
  // España
  {
    id: 'ES',
    countryCode: 'ES',
    countryGroup: 'ES',
    regionLabel: 'Península y Baleares (Madrid)',
    label: 'España · Europe/Madrid',
    flag: '🇪🇸',
    timeZone: 'Europe/Madrid',
    shortLabel: 'ESP',
  },
  {
    id: 'ES_CANARY',
    countryCode: 'ES',
    countryGroup: 'ES',
    regionLabel: 'Islas Canarias (Atlantic/Canary)',
    label: 'España (Canarias) · Atlantic/Canary',
    flag: '🇪🇸',
    timeZone: 'Atlantic/Canary',
    shortLabel: 'ESP-CN',
  },
  // Reino Unido
  {
    id: 'GB',
    countryCode: 'GB',
    countryGroup: 'GB',
    regionLabel: 'Londres (Europe/London)',
    label: 'Reino Unido · Europe/London',
    flag: '🇬🇧',
    timeZone: 'Europe/London',
    shortLabel: 'UK',
  },
  // Francia
  {
    id: 'FR',
    countryCode: 'FR',
    countryGroup: 'FR',
    regionLabel: 'París (Europe/Paris)',
    label: 'Francia · Europe/Paris',
    flag: '🇫🇷',
    timeZone: 'Europe/Paris',
    shortLabel: 'FRA',
  },
  // Alemania
  {
    id: 'DE',
    countryCode: 'DE',
    countryGroup: 'DE',
    regionLabel: 'Berlín (Europe/Berlin)',
    label: 'Alemania · Europe/Berlin',
    flag: '🇩🇪',
    timeZone: 'Europe/Berlin',
    shortLabel: 'GER',
  },
  // Italia
  {
    id: 'IT',
    countryCode: 'IT',
    countryGroup: 'IT',
    regionLabel: 'Roma (Europe/Rome)',
    label: 'Italia · Europe/Rome',
    flag: '🇮🇹',
    timeZone: 'Europe/Rome',
    shortLabel: 'ITA',
  },
  // Portugal
  {
    id: 'PT',
    countryCode: 'PT',
    countryGroup: 'PT',
    regionLabel: 'Lisboa (Europe/Lisbon)',
    label: 'Portugal · Europe/Lisbon',
    flag: '🇵🇹',
    timeZone: 'Europe/Lisbon',
    shortLabel: 'POR',
  },
  // Marruecos
  {
    id: 'MA',
    countryCode: 'MA',
    countryGroup: 'MA',
    regionLabel: 'Casablanca (Africa/Casablanca)',
    label: 'Marruecos · Africa/Casablanca',
    flag: '🇲🇦',
    timeZone: 'Africa/Casablanca',
    shortLabel: 'MAR',
  },
  // Estados Unidos (regiones)
  {
    id: 'US',
    countryCode: 'US',
    countryGroup: 'US',
    regionLabel: 'Este · Nueva York (America/New_York)',
    label: 'Estados Unidos (Este) · America/New_York',
    flag: '🇺🇸',
    timeZone: 'America/New_York',
    shortLabel: 'US-ET',
  },
  {
    id: 'US_CST',
    countryCode: 'US',
    countryGroup: 'US',
    regionLabel: 'Centro · Chicago (America/Chicago)',
    label: 'Estados Unidos (Centro) · America/Chicago',
    flag: '🇺🇸',
    timeZone: 'America/Chicago',
    shortLabel: 'US-CT',
  },
  {
    id: 'US_MST',
    countryCode: 'US',
    countryGroup: 'US',
    regionLabel: 'Montaña · Denver (America/Denver)',
    label: 'Estados Unidos (Montaña) · America/Denver',
    flag: '🇺🇸',
    timeZone: 'America/Denver',
    shortLabel: 'US-MT',
  },
  {
    id: 'US_PST',
    countryCode: 'US',
    countryGroup: 'US',
    regionLabel: 'Pacífico · Los Ángeles (America/Los_Angeles)',
    label: 'Estados Unidos (Pacífico) · America/Los_Angeles',
    flag: '🇺🇸',
    timeZone: 'America/Los_Angeles',
    shortLabel: 'US-PT',
  },
  {
    id: 'US_AKST',
    countryCode: 'US',
    countryGroup: 'US',
    regionLabel: 'Alaska · Anchorage (America/Anchorage)',
    label: 'Estados Unidos (Alaska) · America/Anchorage',
    flag: '🇺🇸',
    timeZone: 'America/Anchorage',
    shortLabel: 'US-AK',
  },
  {
    id: 'US_HST',
    countryCode: 'US',
    countryGroup: 'US',
    regionLabel: 'Hawái · Honolulu (Pacific/Honolulu)',
    label: 'Estados Unidos (Hawái) · Pacific/Honolulu',
    flag: '🇺🇸',
    timeZone: 'Pacific/Honolulu',
    shortLabel: 'US-HI',
  },
  // México (regiones)
  {
    id: 'MX',
    countryCode: 'MX',
    countryGroup: 'MX',
    regionLabel: 'Centro · Ciudad de México (America/Mexico_City)',
    label: 'México (Centro) · America/Mexico_City',
    flag: '🇲🇽',
    timeZone: 'America/Mexico_City',
    shortLabel: 'MX-CDMX',
  },
  {
    id: 'MX_CANCUN',
    countryCode: 'MX',
    countryGroup: 'MX',
    regionLabel: 'Sureste · Cancún (America/Cancun)',
    label: 'México (Sureste) · America/Cancun',
    flag: '🇲🇽',
    timeZone: 'America/Cancun',
    shortLabel: 'MX-SE',
  },
  {
    id: 'MX_MAZATLAN',
    countryCode: 'MX',
    countryGroup: 'MX',
    regionLabel: 'Pacífico · Mazatlán (America/Mazatlan)',
    label: 'México (Pacífico) · America/Mazatlan',
    flag: '🇲🇽',
    timeZone: 'America/Mazatlan',
    shortLabel: 'MX-PAC',
  },
  {
    id: 'MX_TIJUANA',
    countryCode: 'MX',
    countryGroup: 'MX',
    regionLabel: 'Noroeste · Tijuana (America/Tijuana)',
    label: 'México (Noroeste) · America/Tijuana',
    flag: '🇲🇽',
    timeZone: 'America/Tijuana',
    shortLabel: 'MX-NO',
  },
  // Brasil (regiones)
  {
    id: 'BR',
    countryCode: 'BR',
    countryGroup: 'BR',
    regionLabel: 'Brasilia · São Paulo (America/Sao_Paulo)',
    label: 'Brasil (Brasilia) · America/Sao_Paulo',
    flag: '🇧🇷',
    timeZone: 'America/Sao_Paulo',
    shortLabel: 'BRA-SP',
  },
  {
    id: 'BR_MANAUS',
    countryCode: 'BR',
    countryGroup: 'BR',
    regionLabel: 'Amazonas · Manaos (America/Manaus)',
    label: 'Brasil (Amazonas) · America/Manaus',
    flag: '🇧🇷',
    timeZone: 'America/Manaus',
    shortLabel: 'BRA-AM',
  },
  {
    id: 'BR_FORTALEZA',
    countryCode: 'BR',
    countryGroup: 'BR',
    regionLabel: 'Nordeste · Fortaleza (America/Fortaleza)',
    label: 'Brasil (Nordeste) · America/Fortaleza',
    flag: '🇧🇷',
    timeZone: 'America/Fortaleza',
    shortLabel: 'BRA-NE',
  },
  {
    id: 'BR_ACRE',
    countryCode: 'BR',
    countryGroup: 'BR',
    regionLabel: 'Acre · Río Branco (America/Rio_Branco)',
    label: 'Brasil (Acre) · America/Rio_Branco',
    flag: '🇧🇷',
    timeZone: 'America/Rio_Branco',
    shortLabel: 'BRA-AC',
  },
  // Argentina
  {
    id: 'AR',
    countryCode: 'AR',
    countryGroup: 'AR',
    regionLabel: 'Buenos Aires (America/Argentina/Buenos_Aires)',
    label: 'Argentina · America/Argentina/Buenos_Aires',
    flag: '🇦🇷',
    timeZone: 'America/Argentina/Buenos_Aires',
    shortLabel: 'ARG',
  },
  // Arabia Saudí & Japón (preservados)
  {
    id: 'SA',
    countryCode: 'SA',
    countryGroup: 'SA',
    regionLabel: 'Riad (Asia/Riyadh)',
    label: 'Arabia Saudí · Asia/Riyadh',
    flag: '🇸🇦',
    timeZone: 'Asia/Riyadh',
    shortLabel: 'KSA',
  },
  {
    id: 'JP',
    countryCode: 'JP',
    countryGroup: 'JP',
    regionLabel: 'Tokio (Asia/Tokyo)',
    label: 'Japón · Asia/Tokyo',
    flag: '🇯🇵',
    timeZone: 'Asia/Tokyo',
    shortLabel: 'JPN',
  },
];

export interface CountryGroupOption {
  groupId: string;
  name: string;
  flag: string;
  defaultZoneId: string;
  regions: TimeZonePreset[];
}

const COUNTRY_GROUP_ORDER: Array<{ groupId: string; name: string; flag: string }> = [
  { groupId: 'AUTO', name: 'Automático (Dispositivo)', flag: '🌍' },
  { groupId: 'ES', name: 'España', flag: '🇪🇸' },
  { groupId: 'GB', name: 'Reino Unido', flag: '🇬🇧' },
  { groupId: 'FR', name: 'Francia', flag: '🇫🇷' },
  { groupId: 'DE', name: 'Alemania', flag: '🇩🇪' },
  { groupId: 'IT', name: 'Italia', flag: '🇮🇹' },
  { groupId: 'PT', name: 'Portugal', flag: '🇵🇹' },
  { groupId: 'MA', name: 'Marruecos', flag: '🇲🇦' },
  { groupId: 'US', name: 'Estados Unidos', flag: '🇺🇸' },
  { groupId: 'MX', name: 'México', flag: '🇲🇽' },
  { groupId: 'BR', name: 'Brasil', flag: '🇧🇷' },
  { groupId: 'AR', name: 'Argentina', flag: '🇦🇷' },
  { groupId: 'SA', name: 'Arabia Saudí', flag: '🇸🇦' },
  { groupId: 'JP', name: 'Japón', flag: '🇯🇵' },
];

export const COUNTRY_TIMEZONE_GROUPS: CountryGroupOption[] = COUNTRY_GROUP_ORDER.map((meta) => {
  const regions = WORLD_TIMEZONE_PRESETS.filter((p) => p.countryGroup === meta.groupId);
  return {
    groupId: meta.groupId,
    name: meta.name,
    flag: meta.flag,
    defaultZoneId: regions[0]?.id ?? 'auto',
    regions,
  };
});

export interface TimeZoneInspection {
  timeZone: string;
  currentTime: string;
  currentDate: string;
  offsetLabel: string;
  offsetMinutes: number;
  observesDst: boolean;
  isDstActive: boolean;
}

function parseOffsetMinutes(timeZone: string, date: Date): number {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      timeZoneName: 'shortOffset',
      hour: '2-digit',
      minute: '2-digit',
    }).formatToParts(date);
    const tzPart = parts.find((p) => p.type === 'timeZoneName')?.value ?? 'GMT';
    if (tzPart === 'GMT' || tzPart === 'UTC') return 0;
    const match = tzPart.match(/^GMT([+-])(\d{1,2})(?::(\d{2}))?$/);
    if (!match) return 0;
    const sign = match[1] === '-' ? -1 : 1;
    const hours = Number(match[2]);
    const mins = match[3] ? Number(match[3]) : 0;
    return sign * (hours * 60 + mins);
  } catch {
    return 0;
  }
}

export function formatOffsetLabel(offsetMinutes: number): string {
  if (offsetMinutes === 0) return 'UTC+0';
  const sign = offsetMinutes > 0 ? '+' : '-';
  const abs = Math.abs(offsetMinutes);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  return m === 0 ? `UTC${sign}${h}` : `UTC${sign}${h}:${String(m).padStart(2, '0')}`;
}

export function getTimeZoneInspection(
  timeZone: string,
  intlLocale: string,
  timeFormat: TimeFormatMode,
  now: Date = new Date(),
): TimeZoneInspection {
  const hour12 = timeFormat === '12h';
  const hourCycle = hour12 ? 'h12' : 'h23';

  let currentTime = '--:--';
  let currentDate = '';
  try {
    currentTime = new Intl.DateTimeFormat(intlLocale, {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12,
      hourCycle,
    }).format(now);
    currentDate = new Intl.DateTimeFormat(intlLocale, {
      timeZone,
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(now);
  } catch {
    // ignore invalid locale/zone fallback
  }

  const offsetMinutes = parseOffsetMinutes(timeZone, now);
  const year = now.getUTCFullYear();
  const janOffset = parseOffsetMinutes(timeZone, new Date(Date.UTC(year, 0, 1, 12, 0)));
  const julOffset = parseOffsetMinutes(timeZone, new Date(Date.UTC(year, 6, 1, 12, 0)));
  const observesDst = janOffset !== julOffset;
  const maxOffset = Math.max(janOffset, julOffset);
  const isDstActive = observesDst && offsetMinutes === maxOffset;

  return {
    timeZone,
    currentTime,
    currentDate,
    offsetLabel: formatOffsetLabel(offsetMinutes),
    offsetMinutes,
    observesDst,
    isDstActive,
  };
}

export function formatTimeForLocale(
  dateInput: string | Date,
  options: {
    timeZone: string;
    intlLocale: string;
    timeFormat: TimeFormatMode;
    fallback?: string;
    includeSeconds?: boolean;
  },
): string {
  const parsed = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(parsed.getTime())) {
    return options.fallback ?? '';
  }
  const hour12 = options.timeFormat === '12h';
  const hourCycle = hour12 ? 'h12' : 'h23';
  try {
    return new Intl.DateTimeFormat(options.intlLocale, {
      timeZone: options.timeZone,
      hour: '2-digit',
      minute: '2-digit',
      ...(options.includeSeconds ? { second: '2-digit' } : {}),
      hour12,
      hourCycle,
    }).format(parsed);
  } catch {
    return options.fallback ?? '';
  }
}

export type TranslationKey =
  | 'navHome'
  | 'navLive'
  | 'navMatches'
  | 'navTodayMatches'
  | 'navUpcoming'
  | 'navCalendar'
  | 'navResults'
  | 'navCompetitions'
  | 'navStandings'
  | 'navLineups'
  | 'navStats'
  | 'navTeams'
  | 'navLeagues'
  | 'navNews'
  | 'navTransfers'
  | 'navVideos'
  | 'navStadiums'
  | 'navWomensFootball'
  | 'navComparator'
  | 'navFavorites'
  | 'navFreeWatch'
  | 'navCommunity'
  | 'navRobot'
  | 'navLiveMonitor'
  | 'navCalculator'
  | 'navWorldOverview'
  | 'navTvLive'
  | 'navHymkooraTV'
  | 'navDownloadApp'
  | 'navSearch'
  | 'navPlayers'
  | 'navNotifications'
  | 'navSettings'
  | 'navSections'
  | 'moreTools'
  | 'login'
  | 'enter'
  | 'account'
  | 'navAccount'
  | 'language'
  | 'timezone'
  | 'timeFormat'
  | 'searchPlaceholder'
  | 'searchButton'
  | 'refreshButton'
  | 'viewAll'
  | 'viewList'
  | 'viewOverview'
  | 'viewCards'
  | 'pointsButton'
  | 'hidePointsButton'
  | 'standingsShort'
  | 'fullTable'
  | 'todayMatchesTitle'
  | 'liveNow'
  | 'finished'
  | 'finishedPlural'
  | 'upcomingPlural'
  | 'matchesWord'
  | 'allFilter'
  | 'myMatches'
  | 'todayLabel'
  | 'yesterdayLabel'
  | 'tomorrowLabel'
  | 'halftime'
  | 'extraTimeEnd'
  | 'penaltiesEnd'
  | 'postponedShort'
  | 'cancelledShort'
  | 'shareMatch'
  | 'shareResult'
  | 'sharedCopied'
  | 'freeWatchTitle'
  | 'freeWatchBadge'
  | 'freeWatchSubtitle'
  | 'freeWatchLegalGuarantee'
  | 'freeWatchNoMatches'
  | 'freeWatchCountryLabel'
  | 'communityTitle'
  | 'communitySubtitle'
  | 'communityShareSection'
  | 'communityFavoritesSection'
  | 'communityNewsSection'
  | 'communityAlertsAction'
  | 'footerSlogan'
  | 'scheduleAdaptedTo'
  | 'settingsBadge'
  | 'settingsTitle'
  | 'settingsSubtitle'
  | 'settingsLangTitle'
  | 'settingsLangDesc'
  | 'settingsCountryTitle'
  | 'settingsCountryDesc'
  | 'settingsCountryLabel'
  | 'settingsRegionLabel'
  | 'settingsIanaActive'
  | 'settingsTimeFormatTitle'
  | 'settingsTimeFormatDesc'
  | 'settingsFormat24Label'
  | 'settingsFormat24Desc'
  | 'settingsFormat12Label'
  | 'settingsFormat12Desc'
  | 'settingsPreviewTitle'
  | 'settingsPreviewClock'
  | 'settingsPreviewMatches'
  | 'settingsDstActive'
  | 'settingsDstStandard'
  | 'settingsDstNone'
  | 'settingsDstNote'
  | 'settingsSaveBtn'
  | 'settingsResetBtn'
  | 'settingsSavedNotice'
  | 'settingsResetNotice'
  | 'settingsUnsavedNotice';

const ES_DICT: Record<TranslationKey, string> = {
  navHome: 'Inicio',
  navLive: 'En directo',
  navMatches: 'Partidos',
  navTodayMatches: 'Partidos de hoy',
  navUpcoming: 'Próximos partidos',
  navCalendar: 'Calendario',
  navResults: 'Resultados',
  navCompetitions: 'Competiciones',
  navStandings: 'Clasificaciones',
  navLineups: 'Alineaciones',
  navStats: 'Estadísticas',
  navTeams: 'Equipos',
  navLeagues: 'Ligas',
  navNews: 'Noticias',
  navTransfers: 'Fichajes',
  navVideos: 'Vídeos',
  navStadiums: 'Estadios',
  navWomensFootball: 'Fútbol femenino',
  navComparator: 'Comparador de equipos',
  navFavorites: 'Favoritos',
  navFreeWatch: 'Ver Gratis',
  navCommunity: 'Comunidad',
  navRobot: 'HYMKOORA ROBOT',
  navLiveMonitor: 'Monitor en vivo',
  navCalculator: 'Calculadora de Tabla',
  navWorldOverview: 'Vista general · Puntos',
  navTvLive: 'TV En Directo',
  navHymkooraTV: 'HYMKOORA TV',
  navDownloadApp: 'App Android / iOS / APK',
  navSearch: 'Buscador',
  navPlayers: 'Jugadores',
  navNotifications: 'Notificaciones',
  navSettings: 'Configuración',
  navSections: 'Secciones',
  moreTools: 'Más herramientas',
  login: 'Iniciar sesión',
  enter: 'Entrar',
  account: 'Mi cuenta',
  navAccount: 'CUENTA',
  language: 'Idioma',
  timezone: 'Horario del país',
  timeFormat: 'Formato horario',
  searchPlaceholder: 'Buscar equipo, partido, país o liga...',
  searchButton: 'Buscar',
  refreshButton: 'Actualizar',
  viewAll: 'VER TODOS',
  viewList: 'Lista',
  viewOverview: 'Vista general',
  viewCards: 'Tarjetas',
  pointsButton: 'Puntos',
  hidePointsButton: 'Ocultar puntos',
  standingsShort: 'Clasificación',
  fullTable: 'Tabla completa',
  todayMatchesTitle: 'PARTIDOS DE HOY',
  liveNow: 'En directo',
  finished: 'Final',
  finishedPlural: 'finalizados',
  upcomingPlural: 'próximos',
  matchesWord: 'partidos',
  allFilter: 'Todos',
  myMatches: 'Mis Partidos',
  todayLabel: 'Hoy',
  yesterdayLabel: 'Ayer',
  tomorrowLabel: 'Mañana',
  halftime: 'Descanso',
  extraTimeEnd: 'Fin Prór.',
  penaltiesEnd: 'Fin Pen.',
  postponedShort: 'Aplaz.',
  cancelledShort: 'Canc.',
  shareMatch: 'Compartir partido',
  shareResult: 'Compartir resultado',
  sharedCopied: 'Enlace copiado',
  freeWatchTitle: 'VER EN DIRECTO GRATIS',
  freeWatchBadge: 'Señales gratuitas autorizadas por país',
  freeWatchSubtitle:
    'Retransmisiones legales en abierto disponibles en cada país con enlaces oficiales. Sin enlaces piratas y sin exigir pagos desde HYMKOORA.',
  freeWatchLegalGuarantee: 'Solo canales oficiales en abierto · Sin piratería ni cobros',
  freeWatchNoMatches:
    'No hay partidos programados con emisión gratuita confirmada en este país para el filtro actual.',
  freeWatchCountryLabel: 'País de emisión en abierto',
  communityTitle: 'COMUNIDAD HYMKOORA',
  communitySubtitle:
    'Sección para seguidores: comparte partidos y resultados, sigue a tus clubes y ligas favoritas, activa alertas en directo y sigue la actualidad del fútbol.',
  communityShareSection: 'Compartir partidos y resultados de hoy',
  communityFavoritesSection: 'Tus equipos y ligas seguidas',
  communityNewsSection: 'Actualidad futbolística para seguidores',
  communityAlertsAction: 'Configurar alertas móviles',
  footerSlogan: 'LA CASA DEL FÚTBOL MUNDIAL · TODO EL FÚTBOL MUNDIAL EN UN SOLO LUGAR.',
  scheduleAdaptedTo: 'Horarios adaptados a',
  settingsBadge: 'Preferencias globales de idioma y horario',
  settingsTitle: 'CONFIGURACIÓN HYMKOORA',
  settingsSubtitle:
    'Personaliza el idioma de toda la plataforma, la zona horaria IANA de tu país o región y el formato de reloj (24 h o 12 h AM/PM). Los horarios de los partidos se adaptan automáticamente con horario de verano incluido.',
  settingsLangTitle: 'Idioma de la plataforma',
  settingsLangDesc: 'Traduce menús, botones, estados de partidos y secciones de HYMKOORA.',
  settingsCountryTitle: 'Horario del país y zona IANA',
  settingsCountryDesc:
    'Selecciona tu país y región para ajustar automáticamente las horas de inicio de todos los partidos.',
  settingsCountryLabel: 'País',
  settingsRegionLabel: 'Región / Zona horaria IANA',
  settingsIanaActive: 'Zona IANA activa',
  settingsTimeFormatTitle: 'Formato horario',
  settingsTimeFormatDesc: 'Elige entre formato internacional de 24 horas o formato de 12 horas AM/PM.',
  settingsFormat24Label: '24 horas',
  settingsFormat24Desc: 'Ejemplo: 21:00 · 00:30',
  settingsFormat12Label: '12 horas AM/PM',
  settingsFormat12Desc: 'Ejemplo: 9:00 PM · 12:30 AM',
  settingsPreviewTitle: 'Vista previa en tiempo real',
  settingsPreviewClock: 'Hora actual en la zona seleccionada',
  settingsPreviewMatches: 'Ejemplo de horarios de partidos adaptados',
  settingsDstActive: 'Horario de verano activo (DST)',
  settingsDstStandard: 'Horario estándar (invierno)',
  settingsDstNone: 'Sin cambio estacional (todo el año)',
  settingsDstNote:
    'El ajuste de horario de verano e invierno se aplica automáticamente mediante estándares oficiales IANA.',
  settingsSaveBtn: 'Guardar configuración',
  settingsResetBtn: 'Restablecer',
  settingsSavedNotice: 'Configuración guardada correctamente. Tus preferencias se recordarán al volver a entrar.',
  settingsResetNotice: 'Configuración restablecida a los valores predeterminados (Español · Automático · 24h).',
  settingsUnsavedNotice: 'Tienes cambios pendientes. Pulsa «Guardar configuración» para aplicarlos en toda la web.',
};

const EN_DICT: Record<TranslationKey, string> = {
  navHome: 'Home',
  navLive: 'Live',
  navMatches: 'Matches',
  navTodayMatches: "Today's Matches",
  navUpcoming: 'Upcoming Matches',
  navCalendar: 'Calendar',
  navResults: 'Results',
  navCompetitions: 'Competitions',
  navStandings: 'Standings',
  navLineups: 'Lineups',
  navStats: 'Statistics',
  navTeams: 'Teams',
  navLeagues: 'Leagues',
  navNews: 'News',
  navTransfers: 'Transfers',
  navVideos: 'Videos',
  navStadiums: 'Stadiums',
  navWomensFootball: "Women's Football",
  navComparator: 'Team Comparator',
  navFavorites: 'Favorites',
  navFreeWatch: 'Watch Free',
  navCommunity: 'Community',
  navRobot: 'HYMKOORA ROBOT',
  navLiveMonitor: 'Live Monitor',
  navCalculator: 'Standings Calculator',
  navWorldOverview: 'Overview · Points',
  navTvLive: 'Live TV',
  navHymkooraTV: 'HYMKOORA TV',
  navDownloadApp: 'Android / iOS / APK App',
  navSearch: 'Search',
  navPlayers: 'Players',
  navNotifications: 'Notifications',
  navSettings: 'Settings',
  navSections: 'Sections',
  moreTools: 'More Tools',
  login: 'Sign in',
  enter: 'Sign in',
  account: 'My account',
  navAccount: 'ACCOUNT',
  language: 'Language',
  timezone: 'Country time',
  timeFormat: 'Time format',
  searchPlaceholder: 'Search team, match, country or league...',
  searchButton: 'Search',
  refreshButton: 'Refresh',
  viewAll: 'VIEW ALL',
  viewList: 'List',
  viewOverview: 'Overview',
  viewCards: 'Cards',
  pointsButton: 'Points',
  hidePointsButton: 'Hide points',
  standingsShort: 'Standings',
  fullTable: 'Full table',
  todayMatchesTitle: "TODAY'S MATCHES",
  liveNow: 'Live',
  finished: 'FT',
  finishedPlural: 'finished',
  upcomingPlural: 'upcoming',
  matchesWord: 'matches',
  allFilter: 'All',
  myMatches: 'My Matches',
  todayLabel: 'Today',
  yesterdayLabel: 'Yesterday',
  tomorrowLabel: 'Tomorrow',
  halftime: 'HT',
  extraTimeEnd: 'AET',
  penaltiesEnd: 'PEN',
  postponedShort: 'Postp.',
  cancelledShort: 'Canc.',
  shareMatch: 'Share match',
  shareResult: 'Share result',
  sharedCopied: 'Link copied',
  freeWatchTitle: 'WATCH LIVE FOR FREE',
  freeWatchBadge: 'Authorized free-to-air broadcasts by country',
  freeWatchSubtitle:
    'Official free-to-air legal football broadcasts available in each country. Zero pirate streams and zero fees charged by HYMKOORA.',
  freeWatchLegalGuarantee: 'Official free-to-air channels only · No piracy or paywalls',
  freeWatchNoMatches: 'No matches with confirmed free-to-air official coverage in this country for the current filter.',
  freeWatchCountryLabel: 'Broadcast country',
  communityTitle: 'HYMKOORA COMMUNITY',
  communitySubtitle:
    'Supporters hub: share fixtures and final scores, follow favorite clubs and leagues, and customize live mobile notifications.',
  communityShareSection: "Share today's matches and results",
  communityFavoritesSection: 'Your followed clubs and leagues',
  communityNewsSection: 'Latest football news for supporters',
  communityAlertsAction: 'Configure mobile alerts',
  footerSlogan: 'HOME OF WORLD FOOTBALL · ALL WORLD FOOTBALL IN ONE PLACE.',
  scheduleAdaptedTo: 'Kickoff times adapted to',
  settingsBadge: 'Global language & timezone preferences',
  settingsTitle: 'HYMKOORA SETTINGS',
  settingsSubtitle:
    'Customize the language across the entire platform, your country or regional IANA timezone, and the clock format (24h or 12h AM/PM). Kickoff times adjust automatically including Daylight Saving Time.',
  settingsLangTitle: 'Platform Language',
  settingsLangDesc: 'Translates menus, buttons, match statuses, and sections across HYMKOORA.',
  settingsCountryTitle: 'Country Time & IANA Zone',
  settingsCountryDesc: 'Select your country and region to automatically adapt kickoff times for every match.',
  settingsCountryLabel: 'Country',
  settingsRegionLabel: 'Region / IANA Timezone',
  settingsIanaActive: 'Active IANA zone',
  settingsTimeFormatTitle: 'Time Format',
  settingsTimeFormatDesc: 'Choose between 24-hour format or 12-hour AM/PM format.',
  settingsFormat24Label: '24-hour',
  settingsFormat24Desc: 'Example: 21:00 · 00:30',
  settingsFormat12Label: '12-hour AM/PM',
  settingsFormat12Desc: 'Example: 9:00 PM · 12:30 AM',
  settingsPreviewTitle: 'Live Preview',
  settingsPreviewClock: 'Current time in selected zone',
  settingsPreviewMatches: 'Sample adapted kickoff times',
  settingsDstActive: 'Daylight Saving Time active (DST)',
  settingsDstStandard: 'Standard time',
  settingsDstNone: 'No seasonal shift (year-round)',
  settingsDstNote: 'Daylight Saving Time changes are handled automatically using official IANA timezone rules.',
  settingsSaveBtn: 'Save settings',
  settingsResetBtn: 'Reset',
  settingsSavedNotice: 'Settings saved successfully. Your preferences will be remembered on your next visit.',
  settingsResetNotice: 'Settings reset to defaults (Spanish · Automatic · 24h).',
  settingsUnsavedNotice: 'You have unsaved changes. Click "Save settings" to apply them across the site.',
};

const FR_DICT: Record<TranslationKey, string> = {
  navHome: 'Accueil',
  navLive: 'En direct',
  navMatches: 'Matchs',
  navTodayMatches: 'Matchs du jour',
  navUpcoming: 'Prochains matchs',
  navCalendar: 'Calendrier',
  navResults: 'Résultats',
  navCompetitions: 'Compétitions',
  navStandings: 'Classements',
  navLineups: 'Compositions',
  navStats: 'Statistiques',
  navTeams: 'Équipes',
  navLeagues: 'Ligues',
  navNews: 'Actualités',
  navTransfers: 'Transferts',
  navVideos: 'Vidéos',
  navStadiums: 'Stades',
  navWomensFootball: 'Football féminin',
  navComparator: "Comparateur d'équipes",
  navFavorites: 'Favoris',
  navFreeWatch: 'Gratuit TV',
  navCommunity: 'Communauté',
  navRobot: 'HYMKOORA ROBOT',
  navLiveMonitor: 'Moniteur en direct',
  navCalculator: 'Calculateur de tableau',
  navWorldOverview: 'Vue générale · Points',
  navTvLive: 'TV en direct',
  navHymkooraTV: 'HYMKOORA TV',
  navDownloadApp: 'App Android / iOS / APK',
  navSearch: 'Recherche',
  navPlayers: 'Joueurs',
  navNotifications: 'Notifications',
  navSettings: 'Paramètres',
  navSections: 'Sections',
  moreTools: "Plus d'outils",
  login: 'Connexion',
  enter: 'Connexion',
  account: 'Mon compte',
  navAccount: 'COMPTE',
  language: 'Langue',
  timezone: 'Heure du pays',
  timeFormat: 'Format horaire',
  searchPlaceholder: 'Rechercher équipe, match, pays ou ligue...',
  searchButton: 'Rechercher',
  refreshButton: 'Actualiser',
  viewAll: 'TOUT VOIR',
  viewList: 'Liste',
  viewOverview: 'Vue générale',
  viewCards: 'Cartes',
  pointsButton: 'Points',
  hidePointsButton: 'Masquer points',
  standingsShort: 'Classement',
  fullTable: 'Tableau complet',
  todayMatchesTitle: 'MATCHS DU JOUR',
  liveNow: 'En direct',
  finished: 'Terminé',
  finishedPlural: 'terminés',
  upcomingPlural: 'à venir',
  matchesWord: 'matchs',
  allFilter: 'Tous',
  myMatches: 'Mes Matchs',
  todayLabel: "Aujourd'hui",
  yesterdayLabel: 'Hier',
  tomorrowLabel: 'Demain',
  halftime: 'Mi-temps',
  extraTimeEnd: 'Fin Prol.',
  penaltiesEnd: 'T.A.B.',
  postponedShort: 'Reporté',
  cancelledShort: 'Annulé',
  shareMatch: 'Partager le match',
  shareResult: 'Partager le score',
  sharedCopied: 'Lien copié',
  freeWatchTitle: 'REGARDER EN DIRECT GRATUITEMENT',
  freeWatchBadge: 'Diffusions gratuites officielles par pays',
  freeWatchSubtitle:
    'Retransmissions légales en clair disponibles dans chaque pays avec liens officiels. Aucun flux pirate ni paiement sur HYMKOORA.',
  freeWatchLegalGuarantee: 'Chaînes officielles en clair uniquement · Zéro piratage',
  freeWatchNoMatches: 'Aucun match gratuit officiel confirmé dans ce pays pour ce filtre.',
  freeWatchCountryLabel: 'Pays de diffusion',
  communityTitle: 'COMMUNAUTÉ HYMKOORA',
  communitySubtitle:
    'Espace supporters : partagez les matchs et résultats, suivez vos équipes favorites et activez vos alertes mobiles.',
  communityShareSection: 'Partager les matchs et résultats du jour',
  communityFavoritesSection: 'Vos équipes et ligues suivies',
  communityNewsSection: 'Actualités football pour les supporters',
  communityAlertsAction: 'Configurer les alertes mobiles',
  footerSlogan: 'LA MAISON DU FOOTBALL MONDIAL · TOUT LE FOOTBALL MONDIAL EN UN SEUL ENDROIT.',
  scheduleAdaptedTo: 'Horaires adaptés à',
  settingsBadge: 'Préférences globales de langue et fuseau horaire',
  settingsTitle: 'PARAMÈTRES HYMKOORA',
  settingsSubtitle:
    "Personnalisez la langue du site, le fuseau horaire IANA de votre pays ou région et le format de l'heure (24 h ou 12 h AM/PM). L'heure d'été est gérée automatiquement.",
  settingsLangTitle: 'Langue de la plateforme',
  settingsLangDesc: 'Traduit les menus, boutons, statuts des matchs et rubriques de HYMKOORA.',
  settingsCountryTitle: 'Heure du pays et fuseau IANA',
  settingsCountryDesc: 'Choisissez votre pays et région pour adapter automatiquement les horaires des matchs.',
  settingsCountryLabel: 'Pays',
  settingsRegionLabel: 'Région / Fuseau IANA',
  settingsIanaActive: 'Fuseau IANA actif',
  settingsTimeFormatTitle: 'Format horaire',
  settingsTimeFormatDesc: 'Choisissez entre le format 24 heures et le format 12 heures AM/PM.',
  settingsFormat24Label: '24 heures',
  settingsFormat24Desc: 'Exemple : 21:00 · 00:30',
  settingsFormat12Label: '12 heures AM/PM',
  settingsFormat12Desc: 'Exemple : 9:00 PM · 12:30 AM',
  settingsPreviewTitle: 'Aperçu en temps réel',
  settingsPreviewClock: 'Heure actuelle dans la zone choisie',
  settingsPreviewMatches: 'Exemple des horaires adaptés',
  settingsDstActive: "Heure d'été active (DST)",
  settingsDstStandard: 'Heure standard',
  settingsDstNone: "Pas de changement d'heure saisonnier",
  settingsDstNote: "Le passage à l'heure d'été s'effectue automatiquement selon les normes IANA.",
  settingsSaveBtn: 'Enregistrer les paramètres',
  settingsResetBtn: 'Réinitialiser',
  settingsSavedNotice: 'Paramètres enregistrés avec succès. Vos préférences seront conservées.',
  settingsResetNotice: 'Paramètres réinitialisés par défaut (Espagnol · Automatique · 24h).',
  settingsUnsavedNotice: 'Modifications en attente. Cliquez sur « Enregistrer les paramètres » pour les appliquer.',
};

const DE_DICT: Record<TranslationKey, string> = {
  navHome: 'Startseite',
  navLive: 'Live',
  navMatches: 'Spiele',
  navTodayMatches: 'Heutige Spiele',
  navUpcoming: 'Nächste Spiele',
  navCalendar: 'Kalender',
  navResults: 'Ergebnisse',
  navCompetitions: 'Wettbewerbe',
  navStandings: 'Tabellen',
  navLineups: 'Aufstellungen',
  navStats: 'Statistiken',
  navTeams: 'Teams',
  navLeagues: 'Ligen',
  navNews: 'Nachrichten',
  navTransfers: 'Transfers',
  navVideos: 'Videos',
  navStadiums: 'Stadien',
  navWomensFootball: 'Frauenfußball',
  navComparator: 'Team-Vergleich',
  navFavorites: 'Favoriten',
  navFreeWatch: 'Gratis TV',
  navCommunity: 'Community',
  navRobot: 'HYMKOORA ROBOT',
  navLiveMonitor: 'Live-Monitor',
  navCalculator: 'Tabellenrechner',
  navWorldOverview: 'Übersicht · Punkte',
  navTvLive: 'Live-TV',
  navHymkooraTV: 'HYMKOORA TV',
  navDownloadApp: 'Android / iOS / APK App',
  navSearch: 'Suche',
  navPlayers: 'Spieler',
  navNotifications: 'Benachrichtigungen',
  navSettings: 'Einstellungen',
  navSections: 'Bereiche',
  moreTools: 'Weitere Tools',
  login: 'Anmelden',
  enter: 'Anmelden',
  account: 'Mein Konto',
  navAccount: 'KONTO',
  language: 'Sprache',
  timezone: 'Ortszeit des Landes',
  timeFormat: 'Zeitformat',
  searchPlaceholder: 'Team, Spiel, Land oder Liga suchen...',
  searchButton: 'Suchen',
  refreshButton: 'Aktualisieren',
  viewAll: 'ALLE ANSEHEN',
  viewList: 'Liste',
  viewOverview: 'Übersicht',
  viewCards: 'Karten',
  pointsButton: 'Punkte',
  hidePointsButton: 'Punkte ausblenden',
  standingsShort: 'Tabelle',
  fullTable: 'Gesamttabelle',
  todayMatchesTitle: 'HEUTIGE SPIELE',
  liveNow: 'Live',
  finished: 'Beendet',
  finishedPlural: 'beendet',
  upcomingPlural: 'bevorstehend',
  matchesWord: 'Spiele',
  allFilter: 'Alle',
  myMatches: 'Meine Spiele',
  todayLabel: 'Heute',
  yesterdayLabel: 'Gestern',
  tomorrowLabel: 'Morgen',
  halftime: 'Halbzeit',
  extraTimeEnd: 'n. V.',
  penaltiesEnd: 'n. E.',
  postponedShort: 'Verl.',
  cancelledShort: 'Abg.',
  shareMatch: 'Spiel teilen',
  shareResult: 'Ergebnis teilen',
  sharedCopied: 'Link kopiert',
  freeWatchTitle: 'KOSTENLOS LIVE SEHEN',
  freeWatchBadge: 'Autorisierte Free-TV-Übertragungen nach Land',
  freeWatchSubtitle:
    'Legale Free-TV-Übertragungen mit offiziellen Links in jedem Land. Keine Raubkopien und keine Gebühren auf HYMKOORA.',
  freeWatchLegalGuarantee: 'Nur offizielle Free-TV-Sender · Keine Piraterie',
  freeWatchNoMatches: 'Derzeit sind keine bestätigten kostenlosen Spiele für dieses Land verfügbar.',
  freeWatchCountryLabel: 'Ausstrahlungsland',
  communityTitle: 'HYMKOORA COMMUNITY',
  communitySubtitle:
    'Fanbereich: Spiele und Ergebnisse teilen, Lieblingsteams verfolgen und mobile Live-Benachrichtigungen aktivieren.',
  communityShareSection: 'Heutige Spiele und Ergebnisse teilen',
  communityFavoritesSection: 'Deine verfolgten Teams und Ligen',
  communityNewsSection: 'Aktuelle Fußballnachrichten für Fans',
  communityAlertsAction: 'Mobile Benachrichtigungen einrichten',
  footerSlogan: 'HEIMAT DES WELTFUSSBALLS · ALLES ÜBER WELTFUSSBALL AN EINEM ORT.',
  scheduleAdaptedTo: 'Anstoßzeiten angepasst an',
  settingsBadge: 'Globale Sprach- & Zeitzoneneinstellungen',
  settingsTitle: 'HYMKOORA EINSTELLUNGEN',
  settingsSubtitle:
    'Passe die Sprache der gesamten Plattform, die IANA-Zeitzone deines Landes oder deiner Region sowie das Zeitformat (24h oder 12h AM/PM) an. Sommerzeit wird automatisch berücksichtigt.',
  settingsLangTitle: 'Plattformsprache',
  settingsLangDesc: 'Übersetzt Menüs, Schaltflächen, Spielstatus und Bereiche von HYMKOORA.',
  settingsCountryTitle: 'Ortszeit & IANA-Zeitzone',
  settingsCountryDesc: 'Wähle dein Land und deine Region, um alle Anstoßzeiten automatisch anzupassen.',
  settingsCountryLabel: 'Land',
  settingsRegionLabel: 'Region / IANA-Zeitzone',
  settingsIanaActive: 'Aktive IANA-Zone',
  settingsTimeFormatTitle: 'Zeitformat',
  settingsTimeFormatDesc: 'Wähle zwischen 24-Stunden-Format und 12-Stunden-Format AM/PM.',
  settingsFormat24Label: '24 Stunden',
  settingsFormat24Desc: 'Beispiel: 21:00 · 00:30',
  settingsFormat12Label: '12 Stunden AM/PM',
  settingsFormat12Desc: 'Beispiel: 9:00 PM · 12:30 AM',
  settingsPreviewTitle: 'Echtzeit-Vorschau',
  settingsPreviewClock: 'Aktuelle Uhrzeit in der gewählten Zone',
  settingsPreviewMatches: 'Beispiel angepasster Anstoßzeiten',
  settingsDstActive: 'Sommerzeit aktiv (DST)',
  settingsDstStandard: 'Normalzeit',
  settingsDstNone: 'Keine saisonale Zeitumstellung',
  settingsDstNote: 'Die Sommer-/Winterzeitumstellung erfolgt automatisch über offizielle IANA-Standards.',
  settingsSaveBtn: 'Einstellungen speichern',
  settingsResetBtn: 'Zurücksetzen',
  settingsSavedNotice: 'Einstellungen gespeichert. Deine Präferenzen bleiben beim nächsten Besuch erhalten.',
  settingsResetNotice: 'Einstellungen auf Standardwerte zurückgesetzt (Spanisch · Automatisch · 24h).',
  settingsUnsavedNotice: 'Ungespeicherte Änderungen. Klicke auf „Einstellungen speichern“, um sie anzuwenden.',
};

const IT_DICT: Record<TranslationKey, string> = {
  navHome: 'Home',
  navLive: 'In diretta',
  navMatches: 'Partite',
  navTodayMatches: 'Partite di oggi',
  navUpcoming: 'Prossime partite',
  navCalendar: 'Calendario',
  navResults: 'Risultati',
  navCompetitions: 'Competizioni',
  navStandings: 'Classifiche',
  navLineups: 'Formazioni',
  navStats: 'Statistiche',
  navTeams: 'Squadre',
  navLeagues: 'Leghe',
  navNews: 'Notizie',
  navTransfers: 'Calciomercato',
  navVideos: 'Video',
  navStadiums: 'Stadi',
  navWomensFootball: 'Calcio femminile',
  navComparator: 'Confronto squadre',
  navFavorites: 'Preferiti',
  navFreeWatch: 'Guarda Gratis',
  navCommunity: 'Comunità',
  navRobot: 'HYMKOORA ROBOT',
  navLiveMonitor: 'Monitor live',
  navCalculator: 'Calcolatore classifica',
  navWorldOverview: 'Panoramica · Punti',
  navTvLive: 'TV in diretta',
  navHymkooraTV: 'HYMKOORA TV',
  navDownloadApp: 'App Android / iOS / APK',
  navSearch: 'Cerca',
  navPlayers: 'Giocatori',
  navNotifications: 'Notifiche',
  navSettings: 'Impostazioni',
  navSections: 'Sezioni',
  moreTools: 'Altri strumenti',
  login: 'Accedi',
  enter: 'Accedi',
  account: 'Il mio account',
  navAccount: 'ACCOUNT',
  language: 'Lingua',
  timezone: 'Orario del paese',
  timeFormat: 'Formato orario',
  searchPlaceholder: 'Cerca squadra, partita, paese o lega...',
  searchButton: 'Cerca',
  refreshButton: 'Aggiorna',
  viewAll: 'VEDI TUTTE',
  viewList: 'Lista',
  viewOverview: 'Panoramica',
  viewCards: 'Schede',
  pointsButton: 'Punti',
  hidePointsButton: 'Nascondi punti',
  standingsShort: 'Classifica',
  fullTable: 'Classifica completa',
  todayMatchesTitle: 'PARTITE DI OGGI',
  liveNow: 'Live',
  finished: 'Finale',
  finishedPlural: 'terminate',
  upcomingPlural: 'in programma',
  matchesWord: 'partite',
  allFilter: 'Tutte',
  myMatches: 'Le mie partite',
  todayLabel: 'Oggi',
  yesterdayLabel: 'Ieri',
  tomorrowLabel: 'Domani',
  halftime: 'Intervallo',
  extraTimeEnd: 'DTS',
  penaltiesEnd: 'DCR',
  postponedShort: 'Rinv.',
  cancelledShort: 'Ann.',
  shareMatch: 'Condividi partita',
  shareResult: 'Condividi risultato',
  sharedCopied: 'Link copiato',
  freeWatchTitle: 'GUARDA IN DIRETTA GRATIS',
  freeWatchBadge: 'Trasmissioni gratuite autorizzate per paese',
  freeWatchSubtitle:
    'Trasmissioni legali in chiaro disponibili in ogni paese con link ufficiali. Nessun link pirata e nessun pagamento su HYMKOORA.',
  freeWatchLegalGuarantee: 'Solo canali ufficiali in chiaro · Zero pirateria',
  freeWatchNoMatches: 'Nessuna partita gratuita ufficiale confermata in questo paese per il filtro attuale.',
  freeWatchCountryLabel: 'Paese di trasmissione',
  communityTitle: 'COMUNITÀ HYMKOORA',
  communitySubtitle:
    'Area tifosi: condividi partite e risultati, segui le tue squadre preferite e attiva gli avvisi live sul cellulare.',
  communityShareSection: 'Condividi partite e risultati di oggi',
  communityFavoritesSection: 'Le tue squadre e leghe seguite',
  communityNewsSection: 'Ultime notizie di calcio per i tifosi',
  communityAlertsAction: 'Configura avvisi mobili',
  footerSlogan: 'LA CASA DEL CALCIO MONDIALE · TUTTO IL CALCIO MONDIALE IN UN SOLO POSTO.',
  scheduleAdaptedTo: 'Orari adattati a',
  settingsBadge: 'Preferenze globali di lingua e fuso orario',
  settingsTitle: 'IMPOSTAZIONI HYMKOORA',
  settingsSubtitle:
    "Personalizza la lingua dell'intera piattaforma, il fuso orario IANA del tuo paese o regione e il formato dell'ora (24h o 12h AM/PM). L'ora legale viene aggiornata automaticamente.",
  settingsLangTitle: 'Lingua della piattaforma',
  settingsLangDesc: 'Traduce menu, pulsanti, stati delle partite e sezioni di HYMKOORA.',
  settingsCountryTitle: 'Orario del paese e fuso IANA',
  settingsCountryDesc: 'Seleziona paese e regione per adattare automaticamente gli orari di tutte le partite.',
  settingsCountryLabel: 'Paese',
  settingsRegionLabel: 'Regione / Fuso orario IANA',
  settingsIanaActive: 'Fuso IANA attivo',
  settingsTimeFormatTitle: 'Formato orario',
  settingsTimeFormatDesc: 'Scegli tra formato 24 ore o formato 12 ore AM/PM.',
  settingsFormat24Label: '24 ore',
  settingsFormat24Desc: 'Esempio: 21:00 · 00:30',
  settingsFormat12Label: '12 ore AM/PM',
  settingsFormat12Desc: 'Esempio: 9:00 PM · 12:30 AM',
  settingsPreviewTitle: 'Anteprima in tempo reale',
  settingsPreviewClock: 'Ora attuale nella zona selezionata',
  settingsPreviewMatches: 'Esempio di orari delle partite adattati',
  settingsDstActive: 'Ora legale attiva (DST)',
  settingsDstStandard: 'Ora solare',
  settingsDstNone: 'Nessun cambio stagionale',
  settingsDstNote: "Il passaggio tra ora solare e ora legale avviene automaticamente tramite standard IANA.",
  settingsSaveBtn: 'Salva impostazioni',
  settingsResetBtn: 'Ripristina',
  settingsSavedNotice: 'Impostazioni salvate con successo. Le tue preferenze verranno ricordate.',
  settingsResetNotice: 'Impostazioni ripristinate ai valori predefiniti (Spagnolo · Automatico · 24h).',
  settingsUnsavedNotice: 'Modifiche in sospeso. Premi «Salva impostazioni» per applicarle su tutto il sito.',
};

const PT_DICT: Record<TranslationKey, string> = {
  navHome: 'Início',
  navLive: 'Ao vivo',
  navMatches: 'Jogos',
  navTodayMatches: 'Jogos de hoje',
  navUpcoming: 'Próximos jogos',
  navCalendar: 'Calendário',
  navResults: 'Resultados',
  navCompetitions: 'Competições',
  navStandings: 'Classificações',
  navLineups: 'Escalações',
  navStats: 'Estatísticas',
  navTeams: 'Equipas',
  navLeagues: 'Ligas',
  navNews: 'Notícias',
  navTransfers: 'Transferências',
  navVideos: 'Vídeos',
  navStadiums: 'Estádios',
  navWomensFootball: 'Futebol feminino',
  navComparator: 'Comparador de equipas',
  navFavorites: 'Favoritos',
  navFreeWatch: 'Ver Grátis',
  navCommunity: 'Comunidade',
  navRobot: 'HYMKOORA ROBOT',
  navLiveMonitor: 'Monitor ao vivo',
  navCalculator: 'Calculadora de tabela',
  navWorldOverview: 'Visão geral · Pontos',
  navTvLive: 'TV ao vivo',
  navHymkooraTV: 'HYMKOORA TV',
  navDownloadApp: 'App Android / iOS / APK',
  navSearch: 'Pesquisar',
  navPlayers: 'Jogadores',
  navNotifications: 'Notificações',
  navSettings: 'Configurações',
  navSections: 'Secções',
  moreTools: 'Mais ferramentas',
  login: 'Entrar',
  enter: 'Entrar',
  account: 'Minha conta',
  navAccount: 'CONTA',
  language: 'Idioma',
  timezone: 'Horário do país',
  timeFormat: 'Formato horário',
  searchPlaceholder: 'Pesquisar equipa, jogo, país ou liga...',
  searchButton: 'Pesquisar',
  refreshButton: 'Atualizar',
  viewAll: 'VER TODOS',
  viewList: 'Lista',
  viewOverview: 'Visão geral',
  viewCards: 'Cartões',
  pointsButton: 'Pontos',
  hidePointsButton: 'Ocultar pontos',
  standingsShort: 'Classificação',
  fullTable: 'Tabela completa',
  todayMatchesTitle: 'JOGOS DE HOJE',
  liveNow: 'Ao vivo',
  finished: 'Final',
  finishedPlural: 'terminados',
  upcomingPlural: 'próximos',
  matchesWord: 'jogos',
  allFilter: 'Todos',
  myMatches: 'Meus Jogos',
  todayLabel: 'Hoje',
  yesterdayLabel: 'Ontem',
  tomorrowLabel: 'Amanhã',
  halftime: 'Intervalo',
  extraTimeEnd: 'Prorr.',
  penaltiesEnd: 'Pen.',
  postponedShort: 'Adiado',
  cancelledShort: 'Canc.',
  shareMatch: 'Partilhar jogo',
  shareResult: 'Partilhar resultado',
  sharedCopied: 'Link copiado',
  freeWatchTitle: 'VER AO VIVO GRÁTIS',
  freeWatchBadge: 'Transmissões gratuitas autorizadas por país',
  freeWatchSubtitle:
    'Transmissões legais em sinal aberto disponíveis em cada país com links oficiais. Sem links piratas nem cobranças na HYMKOORA.',
  freeWatchLegalGuarantee: 'Apenas canais oficiais em sinal aberto · Sem pirataria',
  freeWatchNoMatches: 'Não há jogos confirmados em transmissão gratuita oficial neste país para o filtro atual.',
  freeWatchCountryLabel: 'País de transmissão',
  communityTitle: 'COMUNIDADE HYMKOORA',
  communitySubtitle:
    'Espaço para adeptos: partilhe jogos e resultados, siga os seus clubes e ligas favoritas e ative alertas móveis ao vivo.',
  communityShareSection: 'Partilhar jogos e resultados de hoje',
  communityFavoritesSection: 'As suas equipas e ligas seguidas',
  communityNewsSection: 'Atualidade do futebol para adeptos',
  communityAlertsAction: 'Configurar alertas móveis',
  footerSlogan: 'A CASA DO FUTEBOL MUNDIAL · TODO O FUTEBOL MUNDIAL NUM SÓ LUGAR.',
  scheduleAdaptedTo: 'Horários adaptados a',
  settingsBadge: 'Preferências globais de idioma e fuso horário',
  settingsTitle: 'CONFIGURAÇÕES HYMKOORA',
  settingsSubtitle:
    'Personalize o idioma de toda a plataforma, o fuso horário IANA do seu país ou região e o formato de relógio (24h ou 12h AM/PM). O horário de verão é ajustado automaticamente.',
  settingsLangTitle: 'Idioma da plataforma',
  settingsLangDesc: 'Traduz menus, botões, estados dos jogos e secções da HYMKOORA.',
  settingsCountryTitle: 'Horário do país e fuso IANA',
  settingsCountryDesc: 'Selecione o seu país e região para adaptar automaticamente os horários de todos os jogos.',
  settingsCountryLabel: 'País',
  settingsRegionLabel: 'Região / Fuso horário IANA',
  settingsIanaActive: 'Fuso IANA ativo',
  settingsTimeFormatTitle: 'Formato horário',
  settingsTimeFormatDesc: 'Escolha entre o formato de 24 horas e o formato de 12 horas AM/PM.',
  settingsFormat24Label: '24 horas',
  settingsFormat24Desc: 'Exemplo: 21:00 · 00:30',
  settingsFormat12Label: '12 horas AM/PM',
  settingsFormat12Desc: 'Exemplo: 9:00 PM · 12:30 AM',
  settingsPreviewTitle: 'Pré-visualização em tempo real',
  settingsPreviewClock: 'Hora atual na zona selecionada',
  settingsPreviewMatches: 'Exemplo de horários de jogos adaptados',
  settingsDstActive: 'Horário de verão ativo (DST)',
  settingsDstStandard: 'Horário padrão',
  settingsDstNone: 'Sem alteração sazonal',
  settingsDstNote: 'A mudança entre horário de verão e padrão é aplicada automaticamente via normas IANA.',
  settingsSaveBtn: 'Guardar configurações',
  settingsResetBtn: 'Repor',
  settingsSavedNotice: 'Configurações guardadas com sucesso. As suas preferências serão lembradas.',
  settingsResetNotice: 'Configurações repostas para os valores predefinidos (Espanhol · Automático · 24h).',
  settingsUnsavedNotice: 'Tem alterações pendentes. Clique em «Guardar configurações» para aplicar em todo o site.',
};

const CA_DICT: Record<TranslationKey, string> = {
  navHome: 'Inici',
  navLive: 'En directe',
  navMatches: 'Partits',
  navTodayMatches: "Partits d'avui",
  navUpcoming: 'Pròxims partits',
  navCalendar: 'Calendari',
  navResults: 'Resultats',
  navCompetitions: 'Competicions',
  navStandings: 'Classificacions',
  navLineups: 'Alineacions',
  navStats: 'Estadístiques',
  navTeams: 'Equips',
  navLeagues: 'Lligues',
  navNews: 'Notícies',
  navTransfers: 'Fitxatges',
  navVideos: 'Vídeos',
  navStadiums: 'Estadis',
  navWomensFootball: 'Futbol femení',
  navComparator: "Comparador d'equips",
  navFavorites: 'Preferits',
  navFreeWatch: 'Veure Gratis',
  navCommunity: 'Comunitat',
  navRobot: 'HYMKOORA ROBOT',
  navLiveMonitor: 'Monitor en directe',
  navCalculator: 'Calculadora de taula',
  navWorldOverview: 'Vista general · Punts',
  navTvLive: 'TV En Directe',
  navHymkooraTV: 'HYMKOORA TV',
  navDownloadApp: 'App Android / iOS / APK',
  navSearch: 'Cercador',
  navPlayers: 'Jugadors',
  navNotifications: 'Notificacions',
  navSettings: 'Configuració',
  navSections: 'Seccions',
  moreTools: 'Més eines',
  login: 'Inicia sessió',
  enter: 'Entra',
  account: 'El meu compte',
  navAccount: 'COMPTE',
  language: 'Idioma',
  timezone: 'Horari del país',
  timeFormat: 'Format horari',
  searchPlaceholder: 'Cercar equip, partit, país o lliga...',
  searchButton: 'Cercar',
  refreshButton: 'Actualitzar',
  viewAll: 'VEURE TOTS',
  viewList: 'Llista',
  viewOverview: 'Vista general',
  viewCards: 'Targetes',
  pointsButton: 'Punts',
  hidePointsButton: 'Ocultar punts',
  standingsShort: 'Classificació',
  fullTable: 'Taula completa',
  todayMatchesTitle: "PARTITS D'AVUI",
  liveNow: 'En directe',
  finished: 'Final',
  finishedPlural: 'finalitzats',
  upcomingPlural: 'pròxims',
  matchesWord: 'partits',
  allFilter: 'Tots',
  myMatches: 'Els meus partits',
  todayLabel: 'Avui',
  yesterdayLabel: 'Ahir',
  tomorrowLabel: 'Demà',
  halftime: 'Descans',
  extraTimeEnd: 'Fin Pròrr.',
  penaltiesEnd: 'Fin Pen.',
  postponedShort: 'Ajorn.',
  cancelledShort: 'Canc.',
  shareMatch: 'Compartir partit',
  shareResult: 'Compartir resultat',
  sharedCopied: 'Enllaç copiat',
  freeWatchTitle: 'VEURE EN DIRECTE GRATIS',
  freeWatchBadge: 'Emissions gratuïtes autoritzades per país',
  freeWatchSubtitle:
    'Retransmissions legals en obert disponibles a cada país amb enllaços oficials. Sense enllaços pirates ni pagaments des de HYMKOORA.',
  freeWatchLegalGuarantee: 'Només canals oficials en obert · Sense pirateria',
  freeWatchNoMatches: 'No hi ha partits amb emissió gratuïta confirmada en aquest país amb el filtre actual.',
  freeWatchCountryLabel: 'País d’emissió en obert',
  communityTitle: 'COMUNITAT HYMKOORA',
  communitySubtitle:
    'Secció per a seguidors: comparteix partits i resultats, segueix els teus clubs i lligues preferides i activa alertes en directe.',
  communityShareSection: 'Compartir partits i resultats d’avui',
  communityFavoritesSection: 'Els teus equips i lligues seguides',
  communityNewsSection: 'Actualitat del futbol per a seguidors',
  communityAlertsAction: 'Configurar alertes mòbils',
  footerSlogan: 'LA CASA DEL FUTBOL MUNDIAL · TOT EL FUTBOL MUNDIAL EN UN SOL LLOC.',
  scheduleAdaptedTo: 'Horaris adaptats a',
  settingsBadge: 'Preferències globals d’idioma i horari',
  settingsTitle: 'CONFIGURACIÓ HYMKOORA',
  settingsSubtitle:
    "Personalitza l'idioma de tota la plataforma, la zona horària IANA del teu país o regió i el format de rellotge (24 h o 12 h AM/PM). L'horari d'estiu s'adapta automàticament.",
  settingsLangTitle: 'Idioma de la plataforma',
  settingsLangDesc: 'Tradueix menús, botons, estats de partits i seccions de HYMKOORA.',
  settingsCountryTitle: 'Horari del país i zona IANA',
  settingsCountryDesc: 'Selecciona el teu país i regió per ajustar automàticament les hores de tots els partits.',
  settingsCountryLabel: 'País',
  settingsRegionLabel: 'Regió / Zona horària IANA',
  settingsIanaActive: 'Zona IANA activa',
  settingsTimeFormatTitle: 'Format horari',
  settingsTimeFormatDesc: 'Tria entre format internacional de 24 hores o format de 12 hores AM/PM.',
  settingsFormat24Label: '24 hores',
  settingsFormat24Desc: 'Exemple: 21:00 · 00:30',
  settingsFormat12Label: '12 hores AM/PM',
  settingsFormat12Desc: 'Exemple: 9:00 PM · 12:30 AM',
  settingsPreviewTitle: 'Vista prèvia en temps real',
  settingsPreviewClock: 'Hora actual a la zona seleccionada',
  settingsPreviewMatches: 'Exemple d’horaris de partits adaptats',
  settingsDstActive: "Horari d'estiu actiu (DST)",
  settingsDstStandard: 'Horari estàndard',
  settingsDstNone: 'Sense canvi estacional',
  settingsDstNote: "El canvi d'horari d'estiu s'aplica automàticament mitjançant estàndards oficials IANA.",
  settingsSaveBtn: 'Desar configuració',
  settingsResetBtn: 'Restablir',
  settingsSavedNotice: 'Configuració desada correctament. Les teves preferències es recordaran en tornar.',
  settingsResetNotice: 'Configuració restablerta als valors predeterminats (Espanyol · Automàtic · 24h).',
  settingsUnsavedNotice: 'Tens canvis pendents. Prem «Desar configuració» per aplicar-los a tota la web.',
};

const AR_DICT: Record<TranslationKey, string> = {
  navHome: 'الرئيسية',
  navLive: 'مباشر',
  navMatches: 'المباريات',
  navTodayMatches: 'مباريات اليوم',
  navUpcoming: 'المباريات القادمة',
  navCalendar: 'الجدول',
  navResults: 'النتائج',
  navCompetitions: 'البطولات',
  navStandings: 'الترتيب',
  navLineups: 'التشكيلات',
  navStats: 'الإحصائيات',
  navTeams: 'الفرق',
  navLeagues: 'الدوريات',
  navNews: 'الأخبار',
  navTransfers: 'الانتقالات',
  navVideos: 'الفيديوهات',
  navStadiums: 'الملاعب',
  navWomensFootball: 'كرة القدم النسائية',
  navComparator: 'مقارنة الفرق',
  navFavorites: 'المفضلة',
  navFreeWatch: 'بث مجاني',
  navCommunity: 'المجتمع',
  navRobot: 'HYMKOORA ROBOT',
  navLiveMonitor: 'المراقبة المباشرة',
  navCalculator: 'حاسبة الترتيب',
  navWorldOverview: 'نظرة عامة · النقاط',
  navTvLive: 'القنوات الناقلة',
  navHymkooraTV: 'HYMKOORA TV',
  navDownloadApp: 'تطبيق Android / iOS / APK',
  navSearch: 'بحث',
  navPlayers: 'اللاعبون',
  navNotifications: 'الإشعارات',
  navSettings: 'الإعدادات',
  navSections: 'الأقسام',
  moreTools: 'أدوات إضافية',
  login: 'تسجيل الدخول',
  enter: 'دخول',
  account: 'حسابي',
  navAccount: 'الحساب',
  language: 'اللغة',
  timezone: 'توقيت البلد',
  timeFormat: 'تنسيق الوقت',
  searchPlaceholder: 'ابحث عن فريق أو مباراة أو بلد أو دوري...',
  searchButton: 'بحث',
  refreshButton: 'تحديث',
  viewAll: 'عرض الكل',
  viewList: 'قائمة',
  viewOverview: 'نظرة عامة',
  viewCards: 'بطاقات',
  pointsButton: 'النقاط',
  hidePointsButton: 'إخفاء النقاط',
  standingsShort: 'الترتيب',
  fullTable: 'الجدول الكامل',
  todayMatchesTitle: 'مباريات اليوم',
  liveNow: 'مباشر',
  finished: 'انتهت',
  finishedPlural: 'منتهية',
  upcomingPlural: 'قادمة',
  matchesWord: 'مباريات',
  allFilter: 'الكل',
  myMatches: 'مبارياتي',
  todayLabel: 'اليوم',
  yesterdayLabel: 'أمس',
  tomorrowLabel: 'غداً',
  halftime: 'استراحة',
  extraTimeEnd: 'أشواط إضافية',
  penaltiesEnd: 'ركلات ترجيح',
  postponedShort: 'مؤجلة',
  cancelledShort: 'ملغاة',
  shareMatch: 'مشاركة المباراة',
  shareResult: 'مشاركة النتيجة',
  sharedCopied: 'تم نسخ الرابط',
  freeWatchTitle: 'مشاهدة مباشرة مجانية',
  freeWatchBadge: 'البث المجاني الرسمي المرخص حسب البلد',
  freeWatchSubtitle:
    'نقل رسمي ومجاني متاح قانونياً في كل بلد مع روابط القنوات الرسمية. بدون روابط مقرصنة أو رسوم داخل HYMKOORA.',
  freeWatchLegalGuarantee: 'قنوات رسمية مجانية فقط · بدون قرصنة أو اشتراكات',
  freeWatchNoMatches: 'لا توجد مباريات مؤكدة ببث مجاني رسمي في هذا البلد حالياً.',
  freeWatchCountryLabel: 'بلد البث المجاني',
  communityTitle: 'مجتمع HYMKOORA',
  communitySubtitle:
    'قسم الجماهير: شارك المباريات والنتائج، تابع فرقك ودورياتك المفضلة، وخصّص إشعارات الهاتف المباشرة.',
  communityShareSection: 'مشاركة مباريات ونتائج اليوم',
  communityFavoritesSection: 'فرقك ودورياتك المفضلة',
  communityNewsSection: 'أخبار كرة القدم للجماهير',
  communityAlertsAction: 'إعداد تنبيهات الهاتف',
  footerSlogan: 'بيت كرة القدم العالمية · كل كرة القدم العالمية في مكان واحد.',
  scheduleAdaptedTo: 'التوقيت حسب',
  settingsBadge: 'التفضيلات العالمية للغة والتوقيت',
  settingsTitle: 'إعدادات HYMKOORA',
  settingsSubtitle:
    'خصّص لغة الموقع بالكامل، والمنطقة الزمنية IANA الخاصة ببلدك أو منطقتك، وتنسيق الساعة (24 ساعة أو 12 ساعة AM/PM). يتم احتساب التوقيت الصيفي تلقائياً.',
  settingsLangTitle: 'لغة المنصة',
  settingsLangDesc: 'ترجمة القوائم والأزرار وحالات المباريات وجميع أقسام HYMKOORA.',
  settingsCountryTitle: 'توقيت البلد ومنطقة IANA',
  settingsCountryDesc: 'اختر بلدك ومنطقتك لضبط أوقات انطلاق جميع المباريات تلقائياً.',
  settingsCountryLabel: 'البلد',
  settingsRegionLabel: 'المنطقة / النطاق الزمني IANA',
  settingsIanaActive: 'نطاق IANA النشط',
  settingsTimeFormatTitle: 'تنسيق الوقت',
  settingsTimeFormatDesc: 'اختر بين نظام 24 ساعة أو نظام 12 ساعة صباحاً/مساءً.',
  settingsFormat24Label: '24 ساعة',
  settingsFormat24Desc: 'مثال: 21:00 · 00:30',
  settingsFormat12Label: '12 ساعة AM/PM',
  settingsFormat12Desc: 'مثال: 9:00 PM · 12:30 AM',
  settingsPreviewTitle: 'معاينة فورية',
  settingsPreviewClock: 'الوقت الحالي في المنطقة المحددة',
  settingsPreviewMatches: 'أمثلة لأوقات المباريات المعدلة',
  settingsDstActive: 'التوقيت الصيفي مفعل (DST)',
  settingsDstStandard: 'التوقيت القياسي',
  settingsDstNone: 'بدون تغيير موسمي',
  settingsDstNote: 'يتم تطبيق التوقيت الصيفي والشتوي تلقائياً وفق معايير IANA الرسمية.',
  settingsSaveBtn: 'حفظ الإعدادات',
  settingsResetBtn: 'إعادة ضبط',
  settingsSavedNotice: 'تم حفظ الإعدادات بنجاح. سيتم تذكر تفضيلاتك عند العودة.',
  settingsResetNotice: 'تمت إعادة الإعدادات إلى القيم الافتراضية (الإسبانية · تلقائي · 24 ساعة).',
  settingsUnsavedNotice: 'لديك تغييرات غير محفوظة. اضغط على «حفظ الإعدادات» لتطبيقها على كامل الموقع.',
};

export const TRANSLATIONS: Record<SupportedLang, Record<TranslationKey, string>> = {
  es: ES_DICT,
  en: EN_DICT,
  fr: FR_DICT,
  de: DE_DICT,
  it: IT_DICT,
  pt: PT_DICT,
  ca: CA_DICT,
  ar: AR_DICT,
};
