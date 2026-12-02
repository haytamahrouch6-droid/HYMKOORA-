import type { Match } from '../types/football';

export interface BroadcastInfo {
  channel: string;
  ctaLabel: string;
  url: string;
  isFreeToAir?: boolean;
  countryScope?: string;
  note?: string;
}

export interface OfficialPlatformCard {
  id: string;
  name: string;
  country: string;
  description: string;
  ctaLabel: string;
  url: string;
  badgeText: string;
}

export interface CountryBroadcastOption {
  id: string;
  label: string;
  flag: string;
  timeZone: string;
  primaryChannels: string;
}

export const COUNTRY_BROADCAST_ZONES: CountryBroadcastOption[] = [
  {
    id: 'ES',
    label: 'España',
    flag: '🇪🇸',
    timeZone: 'Europe/Madrid',
    primaryChannels: 'Movistar Plus+ · DAZN · RTVE Play',
  },
  {
    id: 'MA',
    label: 'Marruecos',
    flag: '🇲🇦',
    timeZone: 'Africa/Casablanca',
    primaryChannels: 'Arryadia (SNRT) · beIN Sports MENA',
  },
  {
    id: 'GB',
    label: 'Reino Unido',
    flag: '🇬🇧',
    timeZone: 'Europe/London',
    primaryChannels: 'Sky Sports · TNT Sports · BBC iPlayer',
  },
  {
    id: 'FR',
    label: 'Francia',
    flag: '🇫🇷',
    timeZone: 'Europe/Paris',
    primaryChannels: 'DAZN FR · beIN Sports · Canal+',
  },
  {
    id: 'IT',
    label: 'Italia',
    flag: '🇮🇹',
    timeZone: 'Europe/Rome',
    primaryChannels: 'DAZN IT · Sky Sport Italia',
  },
  {
    id: 'DE',
    label: 'Alemania',
    flag: '🇩🇪',
    timeZone: 'Europe/Berlin',
    primaryChannels: 'Sky Sport DE · DAZN DE · ARD/ZDF',
  },
  {
    id: 'AR',
    label: 'Argentina / Sudamérica',
    flag: '🇦🇷',
    timeZone: 'America/Argentina/Buenos_Aires',
    primaryChannels: 'ESPN / Disney+ · TyC Sports · TNT',
  },
  {
    id: 'MX',
    label: 'México',
    flag: '🇲🇽',
    timeZone: 'America/Mexico_City',
    primaryChannels: 'TUDN / ViX · ESPN · FOX Sports MX',
  },
  {
    id: 'US',
    label: 'Estados Unidos',
    flag: '🇺🇸',
    timeZone: 'America/New_York',
    primaryChannels: 'Apple TV MLS · Peacock · ESPN+ · Paramount+',
  },
];

export const OFFICIAL_PLATFORMS: OfficialPlatformCard[] = [
  {
    id: 'movistar',
    name: 'Movistar Plus+',
    country: '🇪🇸 España',
    description: 'LaLiga EA Sports, UEFA Champions League, Europa League y grandes competiciones.',
    ctaLabel: 'Ir a Movistar Plus+',
    url: 'https://ver.movistarplus.es/',
    badgeText: 'Oficial España',
  },
  {
    id: 'rtve',
    name: 'RTVE Play / Teledeporte',
    country: '🇪🇸 España',
    description: 'Selección Española, Copa del Rey y partidos seleccionados legales en abierto.',
    ctaLabel: 'Ver RTVE Play',
    url: 'https://www.rtve.es/play/',
    badgeText: 'Gratis legal',
  },
  {
    id: 'dazn',
    name: 'DAZN España',
    country: '🇪🇸 / 🌍 Europa',
    description: 'Premier League, partidos de LaLiga, Bundesliga, Serie A y Liga F en directo.',
    ctaLabel: 'Ir a DAZN',
    url: 'https://www.dazn.com/es-ES/',
    badgeText: 'Streaming oficial',
  },
  {
    id: 'arryadia',
    name: 'Arryadia SNRT Live',
    country: '🇲🇦 Marruecos',
    description: 'Retransmisión oficial pública de Botola Pro, Botola 2 y Copa del Trono.',
    ctaLabel: 'Ver Arryadia SNRT',
    url: 'https://snrtlive.ma/arryadia',
    badgeText: 'Oficial Marruecos',
  },
  {
    id: 'fifaplus',
    name: 'FIFA+ Oficial',
    country: '🌍 Mundial',
    description: 'Partidos autorizados de selecciones, ligas emergentes y archivo mundial gratis.',
    ctaLabel: 'Abrir FIFA+',
    url: 'https://www.plus.fifa.com/',
    badgeText: 'Gratis oficial',
  },
  {
    id: 'uefatv',
    name: 'UEFA.tv Oficial',
    country: '🇪🇺 Europa',
    description: 'Resúmenes oficiales, fútbol juvenil, futsal y emisiones legales UEFA.',
    ctaLabel: 'Abrir UEFA.tv',
    url: 'https://www.uefa.tv/',
    badgeText: 'Oficial UEFA',
  },
];

export function formatMatchTimeForZone(
  kickoffIso: string,
  fallbackKickoff: string,
  timeZone: string,
  intlLocale = 'es-ES',
  timeFormat: '24h' | '12h' = '24h',
): string {
  const parsed = new Date(kickoffIso);
  if (Number.isNaN(parsed.getTime())) return fallbackKickoff;
  const hour12 = timeFormat === '12h';
  try {
    return new Intl.DateTimeFormat(intlLocale, {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      hour12,
      hourCycle: hour12 ? 'h12' : 'h23',
    }).format(parsed);
  } catch {
    return fallbackKickoff;
  }
}

export function getMatchBroadcast(match: Match, countryCode = 'ES'): BroadcastInfo {
  const leagueId = match.leagueId;
  const leagueLower = match.leagueName.toLowerCase();

  // Marruecos (Botola Pro, Botola 2, Copa del Trono) -> Arryadia SNRT oficial
  if (leagueId === 200 || leagueId === 201 || leagueId === 202 || /botola|marruecos|maroc/i.test(leagueLower)) {
    return {
      channel: 'Arryadia SNRT / Al Aoula',
      ctaLabel: 'Ver Arryadia oficial',
      url: 'https://snrtlive.ma/arryadia',
      isFreeToAir: true,
      countryScope: 'Marruecos / Internacional',
      note: 'Señal oficial pública marroquí SNRT.',
    };
  }

  // Selecciones y Copa del Rey -> RTVE Play / FIFA+
  if (leagueId === 1 || leagueId === 5 || leagueId === 143 || /mundial|nations|copa del rey|selecci/i.test(leagueLower)) {
    return {
      channel: leagueId === 143 ? 'RTVE Play / Movistar+' : 'RTVE Play / Teledeporte / FIFA+',
      ctaLabel: 'Ver señal oficial',
      url: leagueId === 1 ? 'https://www.plus.fifa.com/' : 'https://www.rtve.es/play/',
      isFreeToAir: true,
      countryScope: 'España / Mundial',
      note: 'Emisión oficial en abierto autorizada.',
    };
  }

  // Competiciones UEFA de clubes -> Movistar Liga de Campeones / UEFA.tv
  if (leagueId === 2 || leagueId === 3 || leagueId === 848 || /champions|europa league|conference/i.test(leagueLower)) {
    if (countryCode === 'GB') {
      return {
        channel: 'TNT Sports / Prime Video UK',
        ctaLabel: 'Ver guía UEFA',
        url: 'https://www.uefa.tv/',
        countryScope: 'Reino Unido',
      };
    }
    return {
      channel: 'Movistar Plus+ (Liga de Campeones)',
      ctaLabel: 'Ir a Movistar Plus+',
      url: 'https://ver.movistarplus.es/',
      countryScope: 'España / Europa',
    };
  }

  // LaLiga EA Sports / Segunda
  if (leagueId === 140 || leagueId === 141 || /laliga/i.test(leagueLower)) {
    if (countryCode === 'US') {
      return {
        channel: 'ESPN+ / ESPN Deportes',
        ctaLabel: 'Ir a ESPN+',
        url: 'https://www.espn.com/watch/',
        countryScope: 'EE. UU.',
      };
    }
    return {
      channel: 'Movistar Plus+ / DAZN LaLiga',
      ctaLabel: 'Ir a Movistar Plus+',
      url: 'https://ver.movistarplus.es/',
      countryScope: 'España',
    };
  }

  // Premier League -> DAZN España / Sky Sports UK
  if (leagueId === 39 || leagueId === 40 || /premier league|championship/i.test(leagueLower)) {
    if (countryCode === 'GB') {
      return {
        channel: 'Sky Sports / TNT Sports UK',
        ctaLabel: 'Ver guía oficial',
        url: 'https://www.premierleague.com/',
        countryScope: 'Reino Unido',
      };
    }
    return {
      channel: 'DAZN / Movistar Plus+',
      ctaLabel: 'Ir a DAZN',
      url: 'https://www.dazn.com/es-ES/',
      countryScope: 'España',
    };
  }

  // Serie A, Bundesliga, Ligue 1 -> DAZN / Movistar+
  if (
    leagueId === 135 ||
    leagueId === 78 ||
    leagueId === 61 ||
    /serie a|bundesliga|ligue 1/i.test(leagueLower)
  ) {
    return {
      channel: 'DAZN / Movistar Plus+',
      ctaLabel: 'Ir a DAZN',
      url: 'https://www.dazn.com/es-ES/',
      countryScope: 'España / Europa',
    };
  }

  // MLS -> Apple TV
  if (leagueId === 253 || /mls/i.test(leagueLower)) {
    return {
      channel: 'Apple TV (MLS Season Pass)',
      ctaLabel: 'Abrir Apple TV',
      url: 'https://tv.apple.com/',
      countryScope: 'Mundial',
    };
  }

  // América / Asia / África / Otras competiciones
  return {
    channel: 'FIFA+ / Plataforma oficial de la liga',
    ctaLabel: 'Consultar guía legal',
    url: 'https://www.plus.fifa.com/',
    countryScope: 'Internacional',
  };
}

export interface FreeLegalPlatform {
  id: string;
  name: string;
  country: string;
  countryCodes: string[];
  coverage: string;
  url: string;
  ctaLabel: string;
}

export const FREE_LEGAL_PLATFORMS: FreeLegalPlatform[] = [
  {
    id: 'rtve-play',
    name: 'RTVE Play / Teledeporte',
    country: '🇪🇸 España',
    countryCodes: ['ES'],
    coverage: 'Selección Española, Selección Femenina, Copa del Rey (en abierto) y Eurocopa/Mundial.',
    url: 'https://www.rtve.es/play/',
    ctaLabel: 'Abrir RTVE Play gratis',
  },
  {
    id: 'gol-play',
    name: 'GOL Play',
    country: '🇪🇸 España',
    countryCodes: ['ES'],
    coverage: 'Partido semanal autorizado en abierto de Primera/Segunda División y fútbol femenino.',
    url: 'https://www.golplay.com/',
    ctaLabel: 'Abrir GOL Play gratis',
  },
  {
    id: 'arryadia-snrt',
    name: 'Arryadia SNRT / Al Aoula',
    country: '🇲🇦 Marruecos',
    countryCodes: ['MA'],
    coverage: 'Botola Pro, Botola 2, Copa del Trono y selecciones marroquíes en señal pública.',
    url: 'https://snrtlive.ma/arryadia',
    ctaLabel: 'Abrir Arryadia gratis',
  },
  {
    id: 'bbc-itvx',
    name: 'BBC iPlayer / ITVX',
    country: '🇬🇧 Reino Unido',
    countryCodes: ['GB'],
    coverage: 'FA Cup, Selección Inglesa, WSL Femenina y grandes torneos FIFA/UEFA en abierto.',
    url: 'https://www.bbc.co.uk/iplayer',
    ctaLabel: 'Abrir BBC iPlayer',
  },
  {
    id: 'lequipe-francetv',
    name: 'France TV / L’Équipe Live',
    country: '🇫🇷 Francia',
    countryCodes: ['FR'],
    coverage: 'Coupe de France, selecciones francesas y competiciones internacionales en abierto.',
    url: 'https://www.france.tv/sport/',
    ctaLabel: 'Abrir France TV Sport',
  },
  {
    id: 'ard-zdf',
    name: 'ARD / ZDF Sportstudio',
    country: '🇩🇪 Alemania',
    countryCodes: ['DE'],
    coverage: 'DFB-Pokal seleccionada, selección alemana masculina y femenina y Euro/Mundial.',
    url: 'https://www.zdf.de/sport',
    ctaLabel: 'Abrir ZDF Sport',
  },
  {
    id: 'raiplay',
    name: 'RaiPlay Sport / Mediaset Infinity',
    country: '🇮🇹 Italia',
    countryCodes: ['IT'],
    coverage: 'Coppa Italia, selección italiana (Azzurri) y grandes torneos internacionales en abierto.',
    url: 'https://www.raiplay.it/',
    ctaLabel: 'Abrir RaiPlay gratis',
  },
  {
    id: 'azteca-vix-free',
    name: 'Azteca Deportes / ViX Gratis',
    country: '🇲🇽 México',
    countryCodes: ['MX'],
    coverage: 'Partidos en señal abierta de Liga MX, Selección Mexicana y torneos internacionales.',
    url: 'https://www.tvazteca.com/aztecadeportes',
    ctaLabel: 'Abrir Azteca Deportes',
  },
  {
    id: 'tv-publica-ar',
    name: 'TV Pública Argentina / Telefe',
    country: '🇦🇷 Argentina',
    countryCodes: ['AR'],
    coverage: 'Selección Argentina, Copa América, Mundial y partidos seleccionados en abierto.',
    url: 'https://www.tvpublica.com.ar/',
    ctaLabel: 'Abrir TV Pública',
  },
  {
    id: 'tubi-us',
    name: 'Tubi / ViX Gratis (EE. UU.)',
    country: '🇺🇸 Estados Unidos',
    countryCodes: ['US'],
    coverage: 'CONCACAF Champions Cup y señales gratuitas con registro abierto legal en EE. UU.',
    url: 'https://tubitv.com/live',
    ctaLabel: 'Abrir Tubi Live',
  },
  {
    id: 'fifaplus-free',
    name: 'FIFA+ Oficial',
    country: '🌍 Mundial',
    countryCodes: ['ALL'],
    coverage: 'Torneos juveniles FIFA Sub-20/Sub-17, fútbol femenino y ligas internacionales gratis.',
    url: 'https://www.plus.fifa.com/',
    ctaLabel: 'Abrir FIFA+ gratis',
  },
  {
    id: 'uefatv-free',
    name: 'UEFA.tv Oficial',
    country: '🇪🇺 Europa / Mundial',
    countryCodes: ['ALL'],
    coverage: 'Fútbol juvenil UEFA, fútbol femenino seleccionado y emisiones oficiales gratuitas.',
    url: 'https://www.uefa.tv/',
    ctaLabel: 'Abrir UEFA.tv gratis',
  },
];

/**
 * Resolves ONLY verified authorized free-to-air broadcasts for the given country.
 * Returns null if the match does not have confirmed free-to-air coverage in that country.
 */
export function getFreeOnlyMatchBroadcast(match: Match, countryCode = 'ES'): BroadcastInfo | null {
  const leagueId = match.leagueId;
  const leagueLower = match.leagueName.toLowerCase();
  const zone = countryCode.toUpperCase();

  // Marruecos (Botola Pro, Botola 2, Copa del Trono) -> Arryadia SNRT oficial público
  if (leagueId === 200 || leagueId === 201 || leagueId === 202 || /botola|marruecos|maroc/i.test(leagueLower)) {
    return {
      channel: 'Arryadia SNRT / Al Aoula',
      ctaLabel: 'Ver gratis en Arryadia',
      url: 'https://snrtlive.ma/arryadia',
      isFreeToAir: true,
      countryScope: zone === 'MA' ? 'Marruecos (Abierto)' : 'Señal pública Marruecos',
      note: 'Emisión oficial en abierto de la televisión pública marroquí SNRT.',
    };
  }

  // Torneos Juveniles FIFA (Sub-20 / Sub-17) y Fútbol Femenino global -> FIFA+ / UEFA.tv / RTVE
  if (
    leagueId === 903 ||
    leagueId === 904 ||
    /sub-20|sub-17|u20|u17|youth|juvenil/i.test(leagueLower)
  ) {
    return {
      channel: 'FIFA+ Oficial (Gratis mundial)',
      ctaLabel: 'Ver gratis en FIFA+',
      url: 'https://www.plus.fifa.com/',
      isFreeToAir: true,
      countryScope: 'Global en abierto',
      note: 'Emisión oficial gratuita autorizada por FIFA+.',
    };
  }

  if (
    leagueId === 525 ||
    leagueId === 905 ||
    leagueId === 702 ||
    leagueId === 704 ||
    leagueId === 64 ||
    /femenin|women|liga f|uwcl|weuro/i.test(leagueLower)
  ) {
    if (zone === 'ES' && (leagueId === 702 || leagueId === 905 || /liga f|femenin/i.test(leagueLower))) {
      return {
        channel: 'RTVE Play / GOL Play (Abierto)',
        ctaLabel: 'Ver señal gratuita',
        url: 'https://www.rtve.es/play/',
        isFreeToAir: true,
        countryScope: 'España (Abierto)',
        note: 'Fútbol femenino en emisión gratuita autorizada.',
      };
    }
    return {
      channel: 'UEFA.tv / FIFA+ (Gratis oficial)',
      ctaLabel: 'Ver gratis oficial',
      url: 'https://www.uefa.tv/',
      isFreeToAir: true,
      countryScope: 'Internacional en abierto',
      note: 'Señal oficial gratuita de competición femenina.',
    };
  }

  // Selecciones absolutas (Mundial, Eurocopa, Copa América, AFCON, Copa Asia, Nations League)
  if (
    leagueId === 1 ||
    leagueId === 4 ||
    leagueId === 5 ||
    leagueId === 6 ||
    leagueId === 7 ||
    leagueId === 9 ||
    leagueId === 22 ||
    /mundial|eurocopa|nations|copa américa|afcon|copa asiática|copa oro|selecci/i.test(leagueLower)
  ) {
    if (zone === 'ES') {
      return {
        channel: 'RTVE Play / Teledeporte',
        ctaLabel: 'Ver gratis en RTVE Play',
        url: 'https://www.rtve.es/play/',
        isFreeToAir: true,
        countryScope: 'España (Abierto)',
        note: 'Televisión pública española autorizada en abierto.',
      };
    }
    if (zone === 'MA') {
      return {
        channel: 'Arryadia SNRT / Al Aoula',
        ctaLabel: 'Ver gratis en SNRT',
        url: 'https://snrtlive.ma/arryadia',
        isFreeToAir: true,
        countryScope: 'Marruecos (Abierto)',
        note: 'Señal pública marroquí autorizada.',
      };
    }
    if (zone === 'GB') {
      return {
        channel: 'BBC iPlayer / ITVX',
        ctaLabel: 'Ver gratis BBC/ITV',
        url: 'https://www.bbc.co.uk/iplayer',
        isFreeToAir: true,
        countryScope: 'Reino Unido (Abierto)',
        note: 'Emisión oficial en abierto en Reino Unido.',
      };
    }
    if (zone === 'FR') {
      return {
        channel: 'France TV / TF1+',
        ctaLabel: 'Ver gratis France TV',
        url: 'https://www.france.tv/sport/',
        isFreeToAir: true,
        countryScope: 'Francia (Abierto)',
        note: 'Emisión oficial en abierto en Francia.',
      };
    }
    if (zone === 'DE') {
      return {
        channel: 'ARD / ZDF Sportstudio',
        ctaLabel: 'Ver gratis ZDF',
        url: 'https://www.zdf.de/sport',
        isFreeToAir: true,
        countryScope: 'Alemania (Abierto)',
        note: 'Televisión pública alemana autorizada.',
      };
    }
    if (zone === 'IT') {
      return {
        channel: 'RaiPlay Sport',
        ctaLabel: 'Ver gratis RaiPlay',
        url: 'https://www.raiplay.it/',
        isFreeToAir: true,
        countryScope: 'Italia (Abierto)',
        note: 'Televisión pública italiana autorizada.',
      };
    }
    if (zone === 'AR') {
      return {
        channel: 'TV Pública / Telefe',
        ctaLabel: 'Ver gratis TV Pública',
        url: 'https://www.tvpublica.com.ar/',
        isFreeToAir: true,
        countryScope: 'Argentina (Abierto)',
        note: 'Señal abierta oficial en Argentina.',
      };
    }
    if (zone === 'MX') {
      return {
        channel: 'Azteca Deportes / ViX Gratis',
        ctaLabel: 'Ver gratis Azteca',
        url: 'https://www.tvazteca.com/aztecadeportes',
        isFreeToAir: true,
        countryScope: 'México (Abierto)',
        note: 'Emisión abierta autorizada en México.',
      };
    }
    return {
      channel: 'FIFA+ Oficial',
      ctaLabel: 'Ver gratis en FIFA+',
      url: 'https://www.plus.fifa.com/',
      isFreeToAir: true,
      countryScope: 'Internacional',
      note: 'Señal oficial gratuita FIFA+ según territorio.',
    };
  }

  // Copas nacionales con partidos en abierto por país
  if (zone === 'ES' && leagueId === 143) {
    return {
      channel: 'RTVE Play / Teledeporte (Abierto)',
      ctaLabel: 'Ver gratis RTVE Play',
      url: 'https://www.rtve.es/play/',
      isFreeToAir: true,
      countryScope: 'España (Abierto)',
      note: 'Partidos seleccionados de Copa del Rey en abierto en España.',
    };
  }
  if (zone === 'GB' && leagueId === 45) {
    return {
      channel: 'BBC iPlayer / ITVX (FA Cup)',
      ctaLabel: 'Ver gratis BBC/ITV',
      url: 'https://www.bbc.co.uk/iplayer',
      isFreeToAir: true,
      countryScope: 'Reino Unido (Abierto)',
      note: 'Cobertura gratuita oficial de la FA Cup en Reino Unido.',
    };
  }
  if (zone === 'FR' && leagueId === 66) {
    return {
      channel: 'France TV Sport (Coupe de France)',
      ctaLabel: 'Ver gratis France TV',
      url: 'https://www.france.tv/sport/',
      isFreeToAir: true,
      countryScope: 'Francia (Abierto)',
      note: 'Cobertura oficial en abierto de Coupe de France.',
    };
  }
  if (zone === 'DE' && leagueId === 81) {
    return {
      channel: 'ARD / ZDF Sportstudio (DFB-Pokal)',
      ctaLabel: 'Ver gratis ARD/ZDF',
      url: 'https://www.zdf.de/sport',
      isFreeToAir: true,
      countryScope: 'Alemania (Abierto)',
      note: 'Eliminatorias seleccionadas en abierto en Alemania.',
    };
  }
  if (zone === 'IT' && leagueId === 137) {
    return {
      channel: 'Mediaset Infinity / Canale 5',
      ctaLabel: 'Ver gratis Mediaset',
      url: 'https://mediasetinfinity.mediaset.it/',
      isFreeToAir: true,
      countryScope: 'Italia (Abierto)',
      note: 'Coppa Italia en señal gratuita oficial italiana.',
    };
  }
  if (zone === 'US' && leagueId === 16) {
    return {
      channel: 'Tubi / ViX Gratis',
      ctaLabel: 'Ver gratis en Tubi',
      url: 'https://tubitv.com/live',
      isFreeToAir: true,
      countryScope: 'EE. UU. (Abierto)',
      note: 'Señal oficial gratuita autorizada en EE. UU.',
    };
  }
  if (zone === 'ES' && (leagueId === 140 || leagueId === 141)) {
    return {
      channel: 'GOL Play (1 partido en abierto por jornada)',
      ctaLabel: 'Consultar GOL Play',
      url: 'https://www.golplay.com/',
      isFreeToAir: true,
      countryScope: 'España (Abierto)',
      note: 'Emisión oficial TDT/online únicamente para el encuentro designado en abierto.',
    };
  }

  return null;
}

export interface TvGuideCountryMeta {
  name: string;
  code: string;
  flag: string;
  timeZone: string;
}

export const TV_GUIDE_COUNTRIES: TvGuideCountryMeta[] = [
  { name: 'España', code: 'ES', flag: '🇪🇸', timeZone: 'Europe/Madrid' },
  { name: 'Reino Unido', code: 'GB', flag: '🇬🇧', timeZone: 'Europe/London' },
  { name: 'Francia', code: 'FR', flag: '🇫🇷', timeZone: 'Europe/Paris' },
  { name: 'Alemania', code: 'DE', flag: '🇩🇪', timeZone: 'Europe/Berlin' },
  { name: 'Italia', code: 'IT', flag: '🇮🇹', timeZone: 'Europe/Rome' },
  { name: 'Portugal', code: 'PT', flag: '🇵🇹', timeZone: 'Europe/Lisbon' },
  { name: 'Marruecos', code: 'MA', flag: '🇲🇦', timeZone: 'Africa/Casablanca' },
  { name: 'Estados Unidos', code: 'US', flag: '🇺🇸', timeZone: 'America/New_York' },
  { name: 'México', code: 'MX', flag: '🇲🇽', timeZone: 'America/Mexico_City' },
  { name: 'Argentina', code: 'AR', flag: '🇦🇷', timeZone: 'America/Argentina/Buenos_Aires' },
  { name: 'Brasil', code: 'BR', flag: '🇧🇷', timeZone: 'America/Sao_Paulo' },
];

export interface AuthorizedBroadcastChannel {
  name: string;
  url: string;
  type: 'TV' | 'Streaming' | 'Abierto' | 'Oficial';
}

export interface AuthorizedBroadcastFeedItem {
  matchId: number;
  countryCode: string;
  channels: AuthorizedBroadcastChannel[];
  providerName: string;
}

/**
 * Conector preparado para integrar una fuente externa autorizada de EPG y derechos audiovisuales
 * (ej. Gracenote, Sportradar Broadcast Rights u operador oficial) configurando VITE_BROADCAST_GUIDE_URL.
 */
export async function fetchAuthorizedBroadcastFeed(
  countryCode: string,
  dateIso?: string,
): Promise<{ available: boolean; items: AuthorizedBroadcastFeedItem[]; provider: string }> {
  const endpoint = import.meta.env.VITE_BROADCAST_GUIDE_URL as string | undefined;
  if (!endpoint) {
    return { available: false, items: [], provider: 'Reglas oficiales por territorio (HYMKOORA)' };
  }
  try {
    const qs = new URLSearchParams({ country: countryCode });
    if (dateIso) qs.set('date', dateIso);
    const res = await fetch(`${endpoint}?${qs.toString()}`);
    if (!res.ok) {
      return { available: false, items: [], provider: 'Reglas oficiales por territorio (HYMKOORA)' };
    }
    const payload = (await res.json()) as { items?: AuthorizedBroadcastFeedItem[]; provider?: string };
    return {
      available: Array.isArray(payload.items) && payload.items.length > 0,
      items: Array.isArray(payload.items) ? payload.items : [],
      provider: payload.provider || 'Fuente oficial de programación',
    };
  } catch {
    return { available: false, items: [], provider: 'Reglas oficiales por territorio (HYMKOORA)' };
  }
}

export function getCountryBroadcastChannels(
  match: Pick<Match, 'leagueId' | 'leagueName' | 'leagueCountry'>,
  countryCode: string,
): AuthorizedBroadcastChannel[] {
  const code = countryCode.toUpperCase();
  const lid = match.leagueId;
  const lname = match.leagueName.toLowerCase();

  const isUefa = lid === 2 || lid === 3 || lid === 848 || /champions|europa league|conference/i.test(lname);
  const isLaLiga = lid === 140 || lid === 141 || /laliga/i.test(lname);
  const isPremier = lid === 39 || lid === 40 || /premier league|championship/i.test(lname);
  const isBundesliga = lid === 78 || lid === 79 || /bundesliga/i.test(lname);
  const isSerieA = lid === 135 || lid === 136 || /serie a|serie b/i.test(lname);
  const isLigue1 = lid === 61 || lid === 62 || /ligue 1|ligue 2/i.test(lname);
  const isPortugal = lid === 94 || /liga portugal|primeira liga/i.test(lname);
  const isMorocco = lid === 200 || lid === 201 || lid === 202 || /botola|marruecos|maroc/i.test(lname);
  const isMls = lid === 253 || /mls/i.test(lname);
  const isLigaMx = lid === 262 || /liga mx/i.test(lname);
  const isBrazil = lid === 71 || /brasileir|brasil/i.test(lname);
  const isArgentina = lid === 128 || /argentina|liga profesional/i.test(lname);
  const isNational = lid === 1 || lid === 4 || lid === 5 || lid === 6 || lid === 9 || /mundial|nations|eurocopa|copa américa|selecci/i.test(lname);

  if (code === 'ES') {
    if (isMorocco) return [{ name: 'Arryadia SNRT Live', url: 'https://snrtlive.ma/arryadia', type: 'Abierto' }];
    if (isNational || lid === 143) {
      return [
        { name: 'RTVE Play / Teledeporte', url: 'https://www.rtve.es/play/', type: 'Abierto' },
        { name: 'Movistar Plus+', url: 'https://ver.movistarplus.es/', type: 'TV' },
      ];
    }
    if (isUefa) return [{ name: 'Movistar Plus+ (Liga de Campeones)', url: 'https://ver.movistarplus.es/', type: 'TV' }];
    if (isLaLiga) {
      return [
        { name: 'Movistar Plus+ LaLiga', url: 'https://ver.movistarplus.es/', type: 'TV' },
        { name: 'DAZN LaLiga', url: 'https://www.dazn.com/es-ES/', type: 'Streaming' },
      ];
    }
    if (isPremier || isBundesliga || isSerieA || isLigue1) {
      return [
        { name: 'DAZN España', url: 'https://www.dazn.com/es-ES/', type: 'Streaming' },
        { name: 'Movistar Plus+', url: 'https://ver.movistarplus.es/', type: 'TV' },
      ];
    }
    if (isMls) return [{ name: 'Apple TV (MLS Season Pass)', url: 'https://tv.apple.com/', type: 'Streaming' }];
    return [{ name: 'Consultar plataforma oficial (FIFA+)', url: 'https://www.plus.fifa.com/', type: 'Oficial' }];
  }

  if (code === 'GB') {
    if (isUefa) return [{ name: 'TNT Sports / Discovery+ UK', url: 'https://www.tntsports.co.uk/', type: 'TV' }];
    if (isPremier) {
      return [
        { name: 'Sky Sports UK', url: 'https://www.skysports.com/football', type: 'TV' },
        { name: 'TNT Sports UK', url: 'https://www.tntsports.co.uk/', type: 'TV' },
      ];
    }
    if (isLaLiga) return [{ name: 'Premier Sports / ITV', url: 'https://www.premiersports.com/', type: 'Streaming' }];
    if (isBundesliga) return [{ name: 'Sky Sports Football UK', url: 'https://www.skysports.com/football', type: 'TV' }];
    if (isNational || lid === 45) {
      return [
        { name: 'BBC iPlayer', url: 'https://www.bbc.co.uk/iplayer', type: 'Abierto' },
        { name: 'ITVX', url: 'https://www.itv.com/', type: 'Abierto' },
      ];
    }
    return [{ name: 'Consultar guía oficial UK', url: 'https://www.plus.fifa.com/', type: 'Oficial' }];
  }

  if (code === 'FR') {
    if (isUefa) return [{ name: 'Canal+ France', url: 'https://www.canalplus.com/sport/', type: 'TV' }];
    if (isLigue1) {
      return [
        { name: 'DAZN France', url: 'https://www.dazn.com/fr-FR/', type: 'Streaming' },
        { name: 'beIN Sports France', url: 'https://www.beinsports.com/fr-fr', type: 'TV' },
      ];
    }
    if (isLaLiga || isBundesliga || isSerieA) return [{ name: 'beIN Sports France', url: 'https://www.beinsports.com/fr-fr', type: 'TV' }];
    if (isPremier) return [{ name: 'Canal+ Foot', url: 'https://www.canalplus.com/sport/', type: 'TV' }];
    if (isNational || lid === 66) return [{ name: 'France TV Sport / TF1+', url: 'https://www.france.tv/sport/', type: 'Abierto' }];
    return [{ name: 'Consultar guía oficial Francia', url: 'https://www.plus.fifa.com/', type: 'Oficial' }];
  }

  if (code === 'DE') {
    if (isUefa) return [{ name: 'DAZN DE / Prime Video DE', url: 'https://www.dazn.com/de-DE/', type: 'Streaming' }];
    if (isBundesliga) {
      return [
        { name: 'Sky Sport Bundesliga', url: 'https://sport.sky.de/', type: 'TV' },
        { name: 'DAZN Deutschland', url: 'https://www.dazn.com/de-DE/', type: 'Streaming' },
      ];
    }
    if (isLaLiga || isSerieA || isLigue1) return [{ name: 'DAZN Deutschland', url: 'https://www.dazn.com/de-DE/', type: 'Streaming' }];
    if (isPremier) return [{ name: 'Sky Sport DE', url: 'https://sport.sky.de/', type: 'TV' }];
    if (isNational || lid === 81) return [{ name: 'ARD / ZDF Sportstudio', url: 'https://www.zdf.de/sport', type: 'Abierto' }];
    return [{ name: 'Consultar guía oficial Alemania', url: 'https://www.bundesliga.com/', type: 'Oficial' }];
  }

  if (code === 'IT') {
    if (isUefa) return [{ name: 'Sky Sport Italia / Prime Video', url: 'https://sport.sky.it/', type: 'TV' }];
    if (isSerieA || isLaLiga) {
      return [
        { name: 'DAZN Italia', url: 'https://www.dazn.com/it-IT/', type: 'Streaming' },
        { name: 'Sky Sport Italia', url: 'https://sport.sky.it/', type: 'TV' },
      ];
    }
    if (isPremier || isBundesliga) return [{ name: 'Sky Sport Italia', url: 'https://sport.sky.it/', type: 'TV' }];
    if (isNational || lid === 137) return [{ name: 'RaiPlay Sport / Mediaset', url: 'https://www.raiplay.it/', type: 'Abierto' }];
    return [{ name: 'Consultar guía oficial Italia', url: 'https://www.legaseriea.it/', type: 'Oficial' }];
  }

  if (code === 'PT') {
    if (isPortugal || isPremier || isSerieA || isLigue1) {
      return [
        { name: 'Sport TV Portugal', url: 'https://www.sporttv.pt/', type: 'TV' },
        { name: 'DAZN Portugal', url: 'https://www.dazn.com/pt-PT/', type: 'Streaming' },
      ];
    }
    if (isUefa || isLaLiga || isBundesliga) return [{ name: 'DAZN Portugal', url: 'https://www.dazn.com/pt-PT/', type: 'Streaming' }];
    if (isNational) return [{ name: 'RTP Play / SIC / TVI', url: 'https://www.rtp.pt/play/', type: 'Abierto' }];
    return [{ name: 'Consultar Sport TV / DAZN PT', url: 'https://www.sporttv.pt/', type: 'Oficial' }];
  }

  if (code === 'MA') {
    if (isMorocco) return [{ name: 'Arryadia SNRT / Al Aoula', url: 'https://snrtlive.ma/arryadia', type: 'Abierto' }];
    if (isUefa || isLaLiga || isPremier || isSerieA || isBundesliga || isLigue1 || isNational) {
      return [
        { name: 'beIN Sports MENA / TOD', url: 'https://www.beinsports.com/ar-mena', type: 'TV' },
        { name: 'Arryadia SNRT (selecciones)', url: 'https://snrtlive.ma/arryadia', type: 'Abierto' },
      ];
    }
    return [{ name: 'beIN Sports MENA / FIFA+', url: 'https://www.plus.fifa.com/', type: 'Oficial' }];
  }

  if (code === 'US') {
    if (isUefa) return [{ name: 'Paramount+ / TUDN USA', url: 'https://www.paramountplus.com/', type: 'Streaming' }];
    if (isLaLiga || isBundesliga) return [{ name: 'ESPN+ / ESPN Deportes', url: 'https://www.espn.com/watch/', type: 'Streaming' }];
    if (isPremier) return [{ name: 'Peacock / NBC Sports', url: 'https://www.peacocktv.com/', type: 'Streaming' }];
    if (isSerieA) return [{ name: 'Paramount+ USA', url: 'https://www.paramountplus.com/', type: 'Streaming' }];
    if (isLigue1) return [{ name: 'beIN Sports USA / Fanatiz', url: 'https://www.beinsports.com/en-us', type: 'TV' }];
    if (isMls) return [{ name: 'Apple TV (MLS Season Pass)', url: 'https://tv.apple.com/', type: 'Streaming' }];
    if (isLigaMx) return [{ name: 'ViX / TUDN USA', url: 'https://vix.com/', type: 'Streaming' }];
    return [{ name: 'Consultar ESPN+ / FIFA+', url: 'https://www.espn.com/watch/', type: 'Oficial' }];
  }

  if (code === 'MX') {
    if (isLigaMx) {
      return [
        { name: 'TUDN / ViX', url: 'https://vix.com/', type: 'Streaming' },
        { name: 'Azteca Deportes', url: 'https://www.tvazteca.com/aztecadeportes', type: 'Abierto' },
      ];
    }
    if (isLaLiga) return [{ name: 'SKY Sports México', url: 'https://www.sky.com.mx/', type: 'TV' }];
    if (isPremier) return [{ name: 'FOX Sports MX / TNT Sports', url: 'https://www.foxsports.com.mx/', type: 'TV' }];
    if (isUefa) return [{ name: 'Max / TNT Sports MX', url: 'https://www.max.com/', type: 'Streaming' }];
    if (isSerieA || isLigue1 || isBundesliga) return [{ name: 'ESPN / Disney+ México', url: 'https://www.disneyplus.com/', type: 'Streaming' }];
    return [{ name: 'Consultar guía oficial México', url: 'https://www.plus.fifa.com/', type: 'Oficial' }];
  }

  if (code === 'AR') {
    if (isArgentina) {
      return [
        { name: 'ESPN / Disney+ Argentina', url: 'https://www.disneyplus.com/', type: 'Streaming' },
        { name: 'TNT Sports Argentina', url: 'https://tntsports.com.ar/', type: 'TV' },
      ];
    }
    if (isUefa || isLaLiga || isPremier || isSerieA || isBundesliga || isLigue1) {
      return [
        { name: 'ESPN / Disney+ Sudamérica', url: 'https://www.disneyplus.com/', type: 'Streaming' },
        { name: 'DSports (DirecTV)', url: 'https://www.directvla.com/', type: 'TV' },
      ];
    }
    if (isNational) return [{ name: 'TV Pública / TyC Sports', url: 'https://www.tvpublica.com.ar/', type: 'Abierto' }];
    return [{ name: 'Consultar ESPN / Disney+', url: 'https://www.disneyplus.com/', type: 'Oficial' }];
  }

  if (code === 'BR') {
    if (isBrazil) {
      return [
        { name: 'TV Globo / SporTV / Premiere', url: 'https://ge.globo.com/', type: 'TV' },
        { name: 'CazéTV (YouTube oficial)', url: 'https://www.youtube.com/@CazeTV', type: 'Abierto' },
      ];
    }
    if (isUefa) return [{ name: 'Max / TNT Sports Brasil', url: 'https://www.max.com/', type: 'Streaming' }];
    if (isLaLiga || isPremier || isSerieA) return [{ name: 'ESPN Brasil / Disney+', url: 'https://www.disneyplus.com/', type: 'Streaming' }];
    if (isBundesliga || isLigue1) return [{ name: 'CazéTV / OneFootball', url: 'https://www.youtube.com/@CazeTV', type: 'Abierto' }];
    return [{ name: 'Consultar Globo / ESPN Brasil', url: 'https://ge.globo.com/', type: 'Oficial' }];
  }

  return [{ name: 'Consultar plataforma oficial (FIFA+)', url: 'https://www.plus.fifa.com/', type: 'Oficial' }];
}

