const FLAG_BY_KEY: Record<string, string> = {
  // Priority countries
  MA: '🇲🇦',
  MAR: '🇲🇦',
  MARRUECOS: '🇲🇦',
  MOROCCO: '🇲🇦',

  ES: '🇪🇸',
  ESP: '🇪🇸',
  ESPANA: '🇪🇸',
  SPAIN: '🇪🇸',

  GB: '🇬🇧',
  ENG: '🇬🇧',
  SCO: '🏴󠁧󠁢󠁳󠁣󠁴󠁿',
  INGLATERRA: '🇬🇧',
  ENGLAND: '🇬🇧',
  ESCOCIA: '🇬🇧',
  SCOTLAND: '🇬🇧',

  FR: '🇫🇷',
  FRA: '🇫🇷',
  FRANCIA: '🇫🇷',
  FRANCE: '🇫🇷',

  IT: '🇮🇹',
  ITA: '🇮🇹',
  ITALIA: '🇮🇹',
  ITALY: '🇮🇹',

  DE: '🇩🇪',
  GER: '🇩🇪',
  ALEMANIA: '🇩🇪',
  GERMANY: '🇩🇪',

  PT: '🇵🇹',
  POR: '🇵🇹',
  PORTUGAL: '🇵🇹',

  NL: '🇳🇱',
  NED: '🇳🇱',
  'PAISES BAJOS': '🇳🇱',
  NETHERLANDS: '🇳🇱',
  HOLANDA: '🇳🇱',

  US: '🇺🇸',
  USA: '🇺🇸',
  'EE. UU.': '🇺🇸',
  'EE UU': '🇺🇸',
  'ESTADOS UNIDOS': '🇺🇸',

  MX: '🇲🇽',
  MEX: '🇲🇽',
  MEXICO: '🇲🇽',

  BR: '🇧🇷',
  BRA: '🇧🇷',
  BRASIL: '🇧🇷',
  BRAZIL: '🇧🇷',

  AR: '🇦🇷',
  ARG: '🇦🇷',
  ARGENTINA: '🇦🇷',

  CL: '🇨🇱',
  CHI: '🇨🇱',
  CHILE: '🇨🇱',

  CO: '🇨🇴',
  COL: '🇨🇴',
  COLOMBIA: '🇨🇴',

  PE: '🇵🇪',
  PER: '🇵🇪',
  PERU: '🇵🇪',

  EC: '🇪🇨',
  ECU: '🇪🇨',
  ECUADOR: '🇪🇨',

  UY: '🇺🇾',
  URU: '🇺🇾',
  URUGUAY: '🇺🇾',

  PY: '🇵🇾',
  PAR: '🇵🇾',
  PARAGUAY: '🇵🇾',

  VE: '🇻🇪',
  VEN: '🇻🇪',
  VENEZUELA: '🇻🇪',

  BO: '🇧🇴',
  BOL: '🇧🇴',
  BOLIVIA: '🇧🇴',

  // Arabian Peninsula vs South America code disambiguation:
  // 'SA' is Saudi Arabia in ISO 3166-1 alpha-2, while server uses country='Sudamérica'
  'ARABIA SAUDI': '🇸🇦',
  'SAUDI ARABIA': '🇸🇦',
  SUDAMERICA: '🌎',
  'SOUTH AMERICA': '🌎',
  NORTEAMERICA: '🌎',
  NA: '🌎',

  TR: '🇹🇷',
  TUR: '🇹🇷',
  TURQUIA: '🇹🇷',
  TURKEY: '🇹🇷',

  BE: '🇧🇪',
  BEL: '🇧🇪',
  BELGICA: '🇧🇪',
  BELGIUM: '🇧🇪',

  JP: '🇯🇵',
  JPN: '🇯🇵',
  JAPON: '🇯🇵',
  JAPAN: '🇯🇵',

  AU: '🇦🇺',
  AUS: '🇦🇺',
  AUSTRALIA: '🇦🇺',

  NO: '🇳🇴',
  NOR: '🇳🇴',
  NORUEGA: '🇳🇴',
  NORWAY: '🇳🇴',

  RU: '🇷🇺',
  RUS: '🇷🇺',
  RUSIA: '🇷🇺',
  RUSSIA: '🇷🇺',

  GR: '🇬🇷',
  GRE: '🇬🇷',
  GRECIA: '🇬🇷',
  GREECE: '🇬🇷',

  CH: '🇨🇭',
  SUI: '🇨🇭',
  SUIZA: '🇨🇭',
  SWITZERLAND: '🇨🇭',

  AT: '🇦🇹',
  AUT: '🇦🇹',
  AUSTRIA: '🇦🇹',

  DK: '🇩🇰',
  DEN: '🇩🇰',
  DINAMARCA: '🇩🇰',
  DENMARK: '🇩🇰',

  SE: '🇸🇪',
  SWE: '🇸🇪',
  SUECIA: '🇸🇪',
  SWEDEN: '🇸🇪',

  PL: '🇵🇱',
  POL: '🇵🇱',
  POLONIA: '🇵🇱',
  POLAND: '🇵🇱',

  CN: '🇨🇳',
  CHN: '🇨🇳',
  CHINA: '🇨🇳',

  IN: '🇮🇳',
  IND: '🇮🇳',
  INDIA: '🇮🇳',

  ZA: '🇿🇦',
  RSA: '🇿🇦',
  SUDAFRICA: '🇿🇦',
  'SOUTH AFRICA': '🇿🇦',

  CR: '🇨🇷',
  CRC: '🇨🇷',
  'COSTA RICA': '🇨🇷',

  HN: '🇭🇳',
  HON: '🇭🇳',
  HONDURAS: '🇭🇳',

  EU: '🌍',
  EUROPA: '🌍',
  EUROPE: '🌍',
  'SELECCIONES EUROPA': '🌍',
  AF: '🌍',
  AFRICA: '🌍',
  AS: '🌏',
  ASIA: '🌏',
  INT: '🌍',
  SELECCIONES: '🌍',
  MUNDIAL: '🌍',
  INTERNACIONAL: '🌍',
};

function normalizeFlagKey(value: string): string {
  return value
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();
}

export function getCountryFlag(country?: string | null, countryCode?: string | null): string {
  if (country) {
    const k = normalizeFlagKey(country);
    if (FLAG_BY_KEY[k]) return FLAG_BY_KEY[k];
    // Handle composite strings like "África · CAF" or "Europa · UEFA"
    const firstPart = k.split('·')[0]?.trim();
    if (firstPart && FLAG_BY_KEY[firstPart]) return FLAG_BY_KEY[firstPart];
  }

  if (countryCode) {
    const code = normalizeFlagKey(countryCode);
    if (code === 'SA' && country && /sudam/i.test(country)) return '🌎';
    if (code === 'SA') return '🇸🇦';
    if (FLAG_BY_KEY[code]) return FLAG_BY_KEY[code];
  }

  return '⚽';
}
