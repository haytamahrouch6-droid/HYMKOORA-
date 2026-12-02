import type {
  CoachSearchItem,
  GlobalStatsPayload,
  LeaderboardPlayerItem,
  League,
  LeagueCoverageStatus,
  LeagueDetailPayload,
  Match,
  MatchEvent,
  MatchStatItem,
  MatchStatusShort,
  NewsArticleItem,
  PlayerLineup,
  SearchResultsPayload,
  StadiumItem,
  StandingRow,
  TeamDetailPayload,
  TeamFormEntry,
  TeamLineup,
  TeamSummary,
  TransferItem,
  UnavailablePlayer,
  WorldCountry,
  WorldFootballStatsPayload,
  WorldStatPlayerEntry,
  WorldStatsLeagueOption,
} from '../src/types/football.ts';
import { getFlashscoreMoroccoLeagueDetail } from './flashscoreMoroccoService.ts';
import { getOfficialLeagueLogo } from '../src/lib/leagueLogos.ts';
import { WORLD_COUNTRY_META } from './worldCountriesMeta.ts';

const ESPN_SITE_BASE = 'https://site.api.espn.com/apis/site/v2/sports/soccer';
const ESPN_V2_BASE = 'https://site.api.espn.com/apis/v2/sports/soccer';

export interface EspnLeagueConfig {
  id: number;
  slug: string;
  name: string;
  shortName: string;
  country: string;
  countryCode: string;
  category: League['category'];
  standingsAvailable: boolean;
}

export const ESPN_LEAGUES: EspnLeagueConfig[] = [
  { id: 140, slug: 'esp.1', name: 'LaLiga EA Sports', shortName: 'LaLiga', country: 'España', countryCode: 'ES', category: 'top-leagues', standingsAvailable: true },
  { id: 39, slug: 'eng.1', name: 'Premier League', shortName: 'Premier', country: 'Inglaterra', countryCode: 'GB', category: 'top-leagues', standingsAvailable: true },
  { id: 2, slug: 'uefa.champions', name: 'UEFA Champions League', shortName: 'Champions League', country: 'Europa', countryCode: 'EU', category: 'european', standingsAvailable: true },
  { id: 135, slug: 'ita.1', name: 'Serie A', shortName: 'Serie A', country: 'Italia', countryCode: 'IT', category: 'top-leagues', standingsAvailable: true },
  { id: 78, slug: 'ger.1', name: 'Bundesliga', shortName: 'Bundesliga', country: 'Alemania', countryCode: 'DE', category: 'top-leagues', standingsAvailable: true },
  { id: 61, slug: 'fra.1', name: 'Ligue 1', shortName: 'Ligue 1', country: 'Francia', countryCode: 'FR', category: 'top-leagues', standingsAvailable: true },
  { id: 88, slug: 'ned.1', name: 'Eredivisie', shortName: 'Eredivisie', country: 'Países Bajos', countryCode: 'NL', category: 'cups', standingsAvailable: true },
  { id: 94, slug: 'por.1', name: 'Liga Portugal', shortName: 'Liga Portugal', country: 'Portugal', countryCode: 'PT', category: 'cups', standingsAvailable: true },
  { id: 253, slug: 'usa.1', name: 'MLS', shortName: 'MLS', country: 'EE. UU.', countryCode: 'US', category: 'cups', standingsAvailable: true },
  { id: 262, slug: 'mex.1', name: 'Liga MX', shortName: 'Liga MX', country: 'México', countryCode: 'MX', category: 'cups', standingsAvailable: true },
  { id: 71, slug: 'bra.1', name: 'Brasileirão', shortName: 'Brasileirão', country: 'Brasil', countryCode: 'BR', category: 'cups', standingsAvailable: true },
  { id: 128, slug: 'arg.1', name: 'Primera División de Argentina', shortName: 'Liga Argentina', country: 'Argentina', countryCode: 'AR', category: 'cups', standingsAvailable: true },
  { id: 3, slug: 'uefa.europa', name: 'UEFA Europa League', shortName: 'Europa League', country: 'Europa', countryCode: 'EU', category: 'european', standingsAvailable: true },
  { id: 848, slug: 'uefa.europa.conf', name: 'UEFA Conference League', shortName: 'Conference League', country: 'Europa', countryCode: 'EU', category: 'european', standingsAvailable: true },
  { id: 143, slug: 'esp.copa_del_rey', name: 'Copa del Rey', shortName: 'Copa del Rey', country: 'España', countryCode: 'ES', category: 'cups', standingsAvailable: false },
  { id: 1, slug: 'fifa.world', name: 'Copa Mundial FIFA', shortName: 'Mundial', country: 'Selecciones', countryCode: 'INT', category: 'national-teams', standingsAvailable: true },
  { id: 5, slug: 'uefa.nations', name: 'UEFA Nations League', shortName: 'Nations League', country: 'Selecciones Europa', countryCode: 'EU', category: 'national-teams', standingsAvailable: true },
  { id: 307, slug: 'ksa.1', name: 'Saudi Pro League', shortName: 'Saudi Pro', country: 'Arabia Saudí', countryCode: 'SA', category: 'cups', standingsAvailable: true },
  { id: 203, slug: 'tur.1', name: 'Süper Lig', shortName: 'Süper Lig', country: 'Turquía', countryCode: 'TR', category: 'cups', standingsAvailable: true },
  { id: 144, slug: 'bel.1', name: 'Jupiler Pro League', shortName: 'Pro League', country: 'Bélgica', countryCode: 'BE', category: 'cups', standingsAvailable: true },
  { id: 179, slug: 'sco.1', name: 'Scottish Premiership', shortName: 'Premiership', country: 'Escocia', countryCode: 'GB', category: 'cups', standingsAvailable: true },
  { id: 40, slug: 'eng.2', name: 'EFL Championship', shortName: 'Championship', country: 'Inglaterra', countryCode: 'GB', category: 'cups', standingsAvailable: true },
  { id: 141, slug: 'esp.2', name: 'LaLiga Hypermotion', shortName: 'LaLiga 2', country: 'España', countryCode: 'ES', category: 'cups', standingsAvailable: true },
  { id: 79, slug: 'ger.2', name: '2. Bundesliga', shortName: '2. Bundesliga', country: 'Alemania', countryCode: 'DE', category: 'cups', standingsAvailable: true },
  { id: 136, slug: 'ita.2', name: 'Serie B', shortName: 'Serie B', country: 'Italia', countryCode: 'IT', category: 'cups', standingsAvailable: true },
  { id: 62, slug: 'fra.2', name: 'Ligue 2', shortName: 'Ligue 2', country: 'Francia', countryCode: 'FR', category: 'cups', standingsAvailable: true },
  { id: 265, slug: 'chi.1', name: 'Primera División de Chile', shortName: 'Liga Chile', country: 'Chile', countryCode: 'CL', category: 'cups', standingsAvailable: true },
  { id: 239, slug: 'col.1', name: 'Liga BetPlay', shortName: 'Liga Colombia', country: 'Colombia', countryCode: 'CO', category: 'cups', standingsAvailable: true },
  { id: 281, slug: 'per.1', name: 'Liga 1 Perú', shortName: 'Liga 1 Perú', country: 'Perú', countryCode: 'PE', category: 'cups', standingsAvailable: true },
  { id: 98, slug: 'jpn.1', name: 'J1 League', shortName: 'J1 League', country: 'Japón', countryCode: 'JP', category: 'cups', standingsAvailable: true },
  { id: 188, slug: 'aus.1', name: 'A-League Men', shortName: 'A-League', country: 'Australia', countryCode: 'AU', category: 'cups', standingsAvailable: true },
  { id: 103, slug: 'nor.1', name: 'Eliteserien', shortName: 'Eliteserien', country: 'Noruega', countryCode: 'NO', category: 'cups', standingsAvailable: true },
  { id: 13, slug: 'conmebol.libertadores', name: 'Copa Libertadores', shortName: 'Libertadores', country: 'Sudamérica', countryCode: 'SA', category: 'european', standingsAvailable: true },
  { id: 11, slug: 'conmebol.sudamericana', name: 'Copa Sudamericana', shortName: 'Sudamericana', country: 'Sudamérica', countryCode: 'SA', category: 'european', standingsAvailable: true },
  { id: 235, slug: 'rus.1', name: 'Russian Premier League', shortName: 'Liga Rusia', country: 'Rusia', countryCode: 'RU', category: 'cups', standingsAvailable: true },
  { id: 197, slug: 'gre.1', name: 'Super League Grecia', shortName: 'Liga Grecia', country: 'Grecia', countryCode: 'GR', category: 'cups', standingsAvailable: true },
  { id: 207, slug: 'sui.1', name: 'Swiss Super League', shortName: 'Liga Suiza', country: 'Suiza', countryCode: 'CH', category: 'cups', standingsAvailable: true },
  { id: 218, slug: 'aut.1', name: 'Austrian Bundesliga', shortName: 'Liga Austria', country: 'Austria', countryCode: 'AT', category: 'cups', standingsAvailable: true },
  { id: 119, slug: 'den.1', name: 'Danish Superliga', shortName: 'Superliga DK', country: 'Dinamarca', countryCode: 'DK', category: 'cups', standingsAvailable: true },
  { id: 113, slug: 'swe.1', name: 'Allsvenskan', shortName: 'Allsvenskan', country: 'Suecia', countryCode: 'SE', category: 'cups', standingsAvailable: true },
  { id: 106, slug: 'pol.1', name: 'Ekstraklasa', shortName: 'Ekstraklasa', country: 'Polonia', countryCode: 'PL', category: 'cups', standingsAvailable: true },
  { id: 242, slug: 'ecu.1', name: 'LigaPro Ecuador', shortName: 'LigaPro ECU', country: 'Ecuador', countryCode: 'EC', category: 'cups', standingsAvailable: true },
  { id: 268, slug: 'uru.1', name: 'Primera División Uruguay', shortName: 'Liga Uruguay', country: 'Uruguay', countryCode: 'UY', category: 'cups', standingsAvailable: true },
  { id: 250, slug: 'par.1', name: 'División de Honor Paraguay', shortName: 'Liga Paraguay', country: 'Paraguay', countryCode: 'PY', category: 'cups', standingsAvailable: true },
  { id: 702, slug: 'esp.w.1', name: 'Liga F Femenina', shortName: 'Liga F', country: 'España', countryCode: 'ES', category: 'cups', standingsAvailable: true },
  { id: 704, slug: 'eng.w.1', name: "Women's Super League", shortName: 'WSL Inglaterra', country: 'Inglaterra', countryCode: 'GB', category: 'cups', standingsAvailable: true },
  { id: 41, slug: 'eng.3', name: 'EFL League One', shortName: 'League One', country: 'Inglaterra', countryCode: 'GB', category: 'cups', standingsAvailable: true },
  { id: 42, slug: 'eng.4', name: 'EFL League Two', shortName: 'League Two', country: 'Inglaterra', countryCode: 'GB', category: 'cups', standingsAvailable: true },
  { id: 45, slug: 'eng.fa', name: 'FA Cup', shortName: 'FA Cup', country: 'Inglaterra', countryCode: 'GB', category: 'cups', standingsAvailable: false },
  { id: 48, slug: 'eng.league_cup', name: 'EFL Carabao Cup', shortName: 'Carabao Cup', country: 'Inglaterra', countryCode: 'GB', category: 'cups', standingsAvailable: false },
  { id: 81, slug: 'ger.dfb_pokal', name: 'DFB-Pokal', shortName: 'DFB-Pokal', country: 'Alemania', countryCode: 'DE', category: 'cups', standingsAvailable: false },
  { id: 137, slug: 'ita.coppa_italia', name: 'Coppa Italia', shortName: 'Coppa Italia', country: 'Italia', countryCode: 'IT', category: 'cups', standingsAvailable: false },
  { id: 66, slug: 'fra.coupe_de_france', name: 'Coupe de France', shortName: 'Copa Francia', country: 'Francia', countryCode: 'FR', category: 'cups', standingsAvailable: false },
  { id: 89, slug: 'ned.2', name: 'Eerste Divisie', shortName: 'Eerste Divisie', country: 'Países Bajos', countryCode: 'NL', category: 'cups', standingsAvailable: true },
  { id: 180, slug: 'sco.2', name: 'Scottish Championship', shortName: 'Champ. Escocia', country: 'Escocia', countryCode: 'GB', category: 'cups', standingsAvailable: true },
  { id: 96, slug: 'por.taca.portugal', name: 'Taça de Portugal', shortName: 'Taça Portugal', country: 'Portugal', countryCode: 'PT', category: 'cups', standingsAvailable: false },
  { id: 72, slug: 'bra.2', name: 'Brasileirão Série B', shortName: 'Série B Brasil', country: 'Brasil', countryCode: 'BR', category: 'cups', standingsAvailable: true },
  { id: 129, slug: 'arg.2', name: 'Primera Nacional', shortName: 'Primera Nac. ARG', country: 'Argentina', countryCode: 'AR', category: 'cups', standingsAvailable: true },
  { id: 263, slug: 'mex.2', name: 'Liga de Expansión MX', shortName: 'Expansión MX', country: 'México', countryCode: 'MX', category: 'cups', standingsAvailable: true },
  { id: 255, slug: 'usa.usl.1', name: 'USL Championship', shortName: 'USL Champ.', country: 'EE. UU.', countryCode: 'US', category: 'cups', standingsAvailable: true },
  { id: 254, slug: 'usa.nwsl', name: 'NWSL Femenina', shortName: 'NWSL', country: 'EE. UU.', countryCode: 'US', category: 'cups', standingsAvailable: true },
  { id: 64, slug: 'fra.w.1', name: 'Arkema Première Ligue', shortName: 'D1 Femenina FRA', country: 'Francia', countryCode: 'FR', category: 'cups', standingsAvailable: true },
  { id: 525, slug: 'uefa.wchampions', name: 'UEFA Women\'s Champions League', shortName: 'UWCL', country: 'Europa', countryCode: 'EU', category: 'european', standingsAvailable: true },
  { id: 4, slug: 'uefa.euro', name: 'Eurocopa UEFA', shortName: 'Eurocopa', country: 'Selecciones Europa', countryCode: 'EU', category: 'national-teams', standingsAvailable: true },
  { id: 9, slug: 'conmebol.america', name: 'Copa América', shortName: 'Copa América', country: 'Sudamérica', countryCode: 'SA', category: 'national-teams', standingsAvailable: true },
  { id: 6, slug: 'caf.nations', name: 'Copa Africana de Naciones', shortName: 'AFCON', country: 'África', countryCode: 'AF', category: 'national-teams', standingsAvailable: true },
  { id: 12, slug: 'caf.champions', name: 'CAF Champions League', shortName: 'CAF Champions', country: 'África', countryCode: 'AF', category: 'european', standingsAvailable: true },
  { id: 17, slug: 'afc.champions', name: 'AFC Champions League Elite', shortName: 'AFC Champions', country: 'Asia', countryCode: 'AS', category: 'european', standingsAvailable: true },
  { id: 7, slug: 'afc.asian.cup', name: 'Copa Asiática AFC', shortName: 'Copa Asia', country: 'Asia', countryCode: 'AS', category: 'national-teams', standingsAvailable: true },
  { id: 16, slug: 'concacaf.champions', name: 'CONCACAF Champions Cup', shortName: 'Concachampions', country: 'Norteamérica', countryCode: 'NA', category: 'european', standingsAvailable: false },
  { id: 22, slug: 'concacaf.gold', name: 'Copa Oro CONCACAF', shortName: 'Copa Oro', country: 'Norteamérica', countryCode: 'NA', category: 'national-teams', standingsAvailable: true },
  { id: 299, slug: 'ven.1', name: 'Liga FUTVE', shortName: 'Liga Venezuela', country: 'Venezuela', countryCode: 'VE', category: 'cups', standingsAvailable: true },
  { id: 344, slug: 'bol.1', name: 'División Profesional Bolivia', shortName: 'Liga Bolivia', country: 'Bolivia', countryCode: 'BO', category: 'cups', standingsAvailable: true },
  { id: 169, slug: 'chn.1', name: 'Chinese Super League', shortName: 'Superliga China', country: 'China', countryCode: 'CN', category: 'cups', standingsAvailable: true },
  { id: 323, slug: 'ind.1', name: 'Indian Super League', shortName: 'ISL India', country: 'India', countryCode: 'IN', category: 'cups', standingsAvailable: true },
  { id: 288, slug: 'rsa.1', name: 'Betway Premiership', shortName: 'Liga Sudáfrica', country: 'Sudáfrica', countryCode: 'ZA', category: 'cups', standingsAvailable: true },
  { id: 162, slug: 'crc.1', name: 'Liga FPD Costa Rica', shortName: 'Liga Costa Rica', country: 'Costa Rica', countryCode: 'CR', category: 'cups', standingsAvailable: true },
  { id: 165, slug: 'hon.1', name: 'Liga Nacional Honduras', shortName: 'Liga Honduras', country: 'Honduras', countryCode: 'HN', category: 'cups', standingsAvailable: true },
  { id: 20, slug: 'caf.confed', name: 'CAF Confederation Cup', shortName: 'CAF Confed', country: 'África', countryCode: 'AF', category: 'european', standingsAvailable: true },
  { id: 399, slug: 'nga.1', name: 'Nigeria Premier Football League', shortName: 'Liga Nigeria', country: 'Nigeria', countryCode: 'NG', category: 'cups', standingsAvailable: true },
  { id: 570, slug: 'gha.1', name: 'Ghana Premier League', shortName: 'Liga Ghana', country: 'Ghana', countryCode: 'GH', category: 'cups', standingsAvailable: true },
  { id: 901, slug: 'eng.5', name: 'National League (Fútbol Regional)', shortName: 'National League', country: 'Inglaterra', countryCode: 'GB', category: 'cups', standingsAvailable: true },
  { id: 902, slug: 'ita.3', name: 'Serie C (Fútbol Regional)', shortName: 'Serie C', country: 'Italia', countryCode: 'IT', category: 'cups', standingsAvailable: true },
  { id: 903, slug: 'fifa.world.u20', name: 'Mundial Sub-20 FIFA (Juvenil)', shortName: 'Mundial Sub-20', country: 'Selecciones', countryCode: 'INT', category: 'national-teams', standingsAvailable: true },
  { id: 904, slug: 'fifa.world.u17', name: 'Mundial Sub-17 FIFA (Juvenil)', shortName: 'Mundial Sub-17', country: 'Selecciones', countryCode: 'INT', category: 'national-teams', standingsAvailable: true },
  { id: 905, slug: 'uefa.weuro', name: 'Eurocopa Femenina UEFA', shortName: 'Euro Femenina', country: 'Selecciones Europa', countryCode: 'EU', category: 'national-teams', standingsAvailable: true },
  { id: 906, slug: 'aus.w.1', name: 'A-League Women', shortName: 'A-League Fem.', country: 'Australia', countryCode: 'AU', category: 'cups', standingsAvailable: true },
  { id: 31, slug: 'fifa.wwc', name: 'Copa Mundial Femenina FIFA', shortName: 'Mundial Femenino', country: 'Selecciones', countryCode: 'INT', category: 'national-teams', standingsAvailable: true },
  { id: 705, slug: 'mex.w.1', name: 'Liga MX Femenil', shortName: 'Liga MX Fem.', country: 'México', countryCode: 'MX', category: 'cups', standingsAvailable: true },
  { id: 19, slug: 'concacaf.leagues.cup', name: 'Leagues Cup', shortName: 'Leagues Cup', country: 'Norteamérica', countryCode: 'NA', category: 'european', standingsAvailable: true },
  { id: 435, slug: 'none', name: 'Primera Federación', shortName: '1.ª RFEF', country: 'España', countryCode: 'ES', category: 'cups', standingsAvailable: false },
];

const WORLD_LEAGUE_METADATA: Record<string, { name: string; country: string; code: string; category?: League['category'] }> = {
  'rus.1': { name: 'Russian Premier League', country: 'Rusia', code: 'RU' },
  'ned.2': { name: 'Eerste Divisie', country: 'Países Bajos', code: 'NL' },
  'sco.2': { name: 'Scottish Championship', country: 'Escocia', code: 'GB' },
  'eng.3': { name: 'EFL League One', country: 'Inglaterra', code: 'GB' },
  'eng.4': { name: 'EFL League Two', country: 'Inglaterra', code: 'GB' },
  'eng.fa': { name: 'FA Cup', country: 'Inglaterra', code: 'GB' },
  'eng.league_cup': { name: 'EFL Carabao Cup', country: 'Inglaterra', code: 'GB' },
  'ger.dfb_pokal': { name: 'DFB-Pokal', country: 'Alemania', code: 'DE' },
  'ita.coppa_italia': { name: 'Coppa Italia', country: 'Italia', code: 'IT' },
  'fra.coupe_de_france': { name: 'Coupe de France', country: 'Francia', code: 'FR' },
  'gre.1': { name: 'Super League Grecia', country: 'Grecia', code: 'GR' },
  'sui.1': { name: 'Swiss Super League', country: 'Suiza', code: 'CH' },
  'aut.1': { name: 'Austrian Bundesliga', country: 'Austria', code: 'AT' },
  'den.1': { name: 'Danish Superliga', country: 'Dinamarca', code: 'DK' },
  'swe.1': { name: 'Allsvenskan', country: 'Suecia', code: 'SE' },
  'pol.1': { name: 'Ekstraklasa', country: 'Polonia', code: 'PL' },
  'ecu.1': { name: 'LigaPro Ecuador', country: 'Ecuador', code: 'EC' },
  'uru.1': { name: 'Primera División Uruguay', country: 'Uruguay', code: 'UY' },
  'par.1': { name: 'División de Honor Paraguay', country: 'Paraguay', code: 'PY' },
  'ven.1': { name: 'Liga FUTVE', country: 'Venezuela', code: 'VE' },
  'bol.1': { name: 'División Profesional Bolivia', country: 'Bolivia', code: 'BO' },
  'chn.1': { name: 'Chinese Super League', country: 'China', code: 'CN' },
  'ind.1': { name: 'Indian Super League', country: 'India', code: 'IN' },
  'concacaf.champions': { name: 'CONCACAF Champions Cup', country: 'Norteamérica', code: 'NA', category: 'european' },
  'afc.champions': { name: 'AFC Champions League', country: 'Asia', code: 'AS', category: 'european' },
  'caf.champions': { name: 'CAF Champions League', country: 'África', code: 'AF', category: 'european' },
  'caf.confed': { name: 'CAF Confederation Cup', country: 'África', code: 'AF', category: 'european' },
  'nga.1': { name: 'Nigeria Premier Football League', country: 'Nigeria', code: 'NG' },
  'gha.1': { name: 'Ghana Premier League', country: 'Ghana', code: 'GH' },
  'fifa.friendly': { name: 'Amistosos Internacionales', country: 'Selecciones', code: 'INT', category: 'national-teams' },
  'uefa.euro': { name: 'Eurocopa UEFA', country: 'Europa', code: 'EU', category: 'national-teams' },
  'conmebol.america': { name: 'Copa América', country: 'Sudamérica', code: 'SA', category: 'national-teams' },
};

// Remember which league slug each eventId / teamId belongs to for instant detail lookups
const eventLeagueSlugMap = new Map<number, string>();
const teamLeagueSlugMap = new Map<number, string>();

export function getEspnTeamLeagueSlug(teamId: number): string | undefined {
  return teamLeagueSlugMap.get(teamId);
}

export function setEspnTeamLeagueSlug(teamId: number, slug: string): void {
  if (Number.isInteger(teamId) && teamId > 0 && slug) {
    teamLeagueSlugMap.set(teamId, slug);
  }
}

const discoveredCoachesMap = new Map<number, CoachSearchItem>();
const GENERIC_COACH_LABELS = new Set([
  '',
  'cuerpo técnico',
  'cuerpo tecnico',
  'entrenador',
  'seleccionador nacional',
  'coach',
  'manager',
]);

export function recordDiscoveredCoach(item: CoachSearchItem): void {
  const cleanName = item.name.trim();
  if (!cleanName || GENERIC_COACH_LABELS.has(cleanName.toLowerCase())) return;
  if (!Number.isInteger(item.teamId) || item.teamId <= 0) return;
  discoveredCoachesMap.set(item.teamId, {
    ...item,
    name: cleanName,
  });
}

export function getDiscoveredCoaches(): CoachSearchItem[] {
  return Array.from(discoveredCoachesMap.values());
}
const discoveredLeagueConfigs = new Map<number, EspnLeagueConfig>();
const discoveredSlugToId = new Map<string, number>();
const lastRealFixturesCache = new Map<string, Match[]>();

function titleCaseWords(raw: string): string {
  return raw
    .replace(/^\d{4}(-\d{2,4})?-/, '')
    .replace(/[-_]+/g, ' ')
    .trim()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

const SEASON_SLUG_TO_ESPN: Array<[RegExp, string]> = [
  [/english-premier-league/i, 'eng.1'],
  [/english-womens-super-league/i, 'eng.w.1'],
  [/efl-championship|english-league-championship/i, 'eng.2'],
  [/english-league-one/i, 'eng.3'],
  [/english-league-two/i, 'eng.4'],
  [/laliga-hypermotion|spanish-segunda/i, 'esp.2'],
  [/spanish-liga-f/i, 'esp.w.1'],
  [/laliga/i, 'esp.1'],
  [/german-2-bundesliga/i, 'ger.2'],
  [/german-bundesliga/i, 'ger.1'],
  [/italian-serie-b/i, 'ita.2'],
  [/italian-serie-a/i, 'ita.1'],
  [/french-ligue-2/i, 'fra.2'],
  [/ligue-1/i, 'fra.1'],
  [/vrouwen-eredivisie/i, 'ned.w.1'],
  [/eredivisie/i, 'ned.1'],
  [/eerste-divisie|keuken-kampioen/i, 'ned.2'],
  [/turkish-super-lig/i, 'tur.1'],
  [/russian-premier-league/i, 'rus.1'],
  [/scottish-premiership/i, 'sco.1'],
  [/jupiler-pro-league|belgian-pro-league/i, 'bel.1'],
  [/primeira-liga|portuguese/i, 'por.1'],
  [/swiss-super-league/i, 'sui.1'],
  [/greek-super-league/i, 'gre.1'],
  [/austrian-bundesliga/i, 'aut.1'],
  [/danish-superliga/i, 'den.1'],
  [/allsvenskan/i, 'swe.1'],
  [/eliteserien/i, 'nor.1'],
  [/ekstraklasa/i, 'pol.1'],
  [/saudi-pro-league/i, 'ksa.1'],
  [/brasileirao/i, 'bra.1'],
  [/liga-profesional|argentina/i, 'arg.1'],
  [/ligapro/i, 'ecu.1'],
  [/australian-a-league-women/i, 'aus.w.1'],
];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function resolveWorldLeagueConfig(event: any): EspnLeagueConfig {
  const linkHref = Array.isArray(event.links)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ? event.links.find((l: any) => typeof l?.href === 'string' && l.href.includes('/soccer/league/'))?.href
    : undefined;
  const slugMatch = typeof linkHref === 'string' ? linkHref.match(/\/soccer\/league\/([^/?#]+)/i) : null;
  let extractedSlug = slugMatch?.[1]?.toLowerCase() || '';

  const seasonSlug = String(event.season?.slug ?? '').toLowerCase();
  if (!extractedSlug && seasonSlug) {
    const matched = SEASON_SLUG_TO_ESPN.find(([re]) => re.test(seasonSlug));
    if (matched) extractedSlug = matched[1];
  }

  if (extractedSlug) {
    const known = ESPN_LEAGUES.find((l) => l.slug === extractedSlug);
    if (known) return known;
  }

  const keySlug = extractedSlug || seasonSlug || 'world.soccer';

  const existingId = discoveredSlugToId.get(keySlug);
  if (existingId && discoveredLeagueConfigs.has(existingId)) {
    return discoveredLeagueConfigs.get(existingId)!;
  }

  const meta = WORLD_LEAGUE_METADATA[extractedSlug];
  const isGenericPhase = /^(regular-season|first-round|4th-round|league-phase|group-stage|playoffs)$/i.test(seasonSlug);
  const readableName =
    meta?.name ||
    (!isGenericPhase && seasonSlug ? titleCaseWords(seasonSlug) : '') ||
    (extractedSlug ? extractedSlug.toUpperCase() : 'Fútbol Internacional');

  let inferredCountry = meta?.country ?? 'Mundo';
  let inferredCode = meta?.code ?? 'INT';
  if (!meta) {
    if (/ligue-2|coupe-de-france/i.test(seasonSlug)) { inferredCountry = 'Francia'; inferredCode = 'FR'; }
    else if (/keuken-kampioen|eerste-divisie|vrouwen-eredivisie/i.test(seasonSlug)) { inferredCountry = 'Países Bajos'; inferredCode = 'NL'; }
    else if (/2-bundesliga|dfb/i.test(seasonSlug)) { inferredCountry = 'Alemania'; inferredCode = 'DE'; }
    else if (/saudi/i.test(seasonSlug)) { inferredCountry = 'Arabia Saudí'; inferredCode = 'SA'; }
    else if (/eliteserien/i.test(seasonSlug)) { inferredCountry = 'Noruega'; inferredCode = 'NO'; }
    else if (/scottish/i.test(seasonSlug)) { inferredCountry = 'Escocia'; inferredCode = 'GB'; }
    else if (/russian/i.test(seasonSlug)) { inferredCountry = 'Rusia'; inferredCode = 'RU'; }
    else if (/turkish/i.test(seasonSlug)) { inferredCountry = 'Turquía'; inferredCode = 'TR'; }
    else if (/spanish/i.test(seasonSlug)) { inferredCountry = 'España'; inferredCode = 'ES'; }
    else if (/english/i.test(seasonSlug)) { inferredCountry = 'Inglaterra'; inferredCode = 'GB'; }
    else if (/liga-pro|serie-b/i.test(seasonSlug)) { inferredCountry = 'Internacional'; inferredCode = 'INT'; }
    else if (/ncaa/i.test(seasonSlug)) { inferredCountry = 'EE. UU.'; inferredCode = 'US'; }
  }

  let syntheticId = 900000 + (Math.abs(hashString(keySlug)) % 95000);
  while (ESPN_LEAGUES.some((l) => l.id === syntheticId) || discoveredLeagueConfigs.has(syntheticId)) {
    syntheticId += 1;
  }

  const cfg: EspnLeagueConfig = {
    id: syntheticId,
    slug: extractedSlug || 'all',
    name: readableName,
    shortName: readableName.slice(0, 22),
    country: inferredCountry,
    countryCode: inferredCode,
    category: meta?.category ?? 'cups',
    standingsAvailable: Boolean(extractedSlug),
  };

  discoveredSlugToId.set(keySlug, syntheticId);
  discoveredLeagueConfigs.set(syntheticId, cfg);
  return cfg;
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 9000): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`ESPN HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

function formatMadridDateAndTime(isoDate: string): { date: string; time: string } {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) {
    return { date: new Date().toISOString().slice(0, 10), time: '00:00' };
  }
  const dateFormatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Madrid',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const timeFormatter = new Intl.DateTimeFormat('es-ES', {
    timeZone: 'Europe/Madrid',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  return {
    date: dateFormatter.format(d),
    time: timeFormatter.format(d),
  };
}

function parseSoccerClock(
  clockStr?: string,
  fallbackSeconds?: number,
): { minute: number | null; extraMinute: number | null } {
  const raw = String(clockStr ?? '').trim();
  if (raw) {
    const plusMatch = raw.match(/(\d+)\s*['’]?\s*\+\s*(\d+)/);
    if (plusMatch) {
      const base = Number.parseInt(plusMatch[1], 10);
      const extra = Number.parseInt(plusMatch[2], 10);
      return {
        minute: Number.isFinite(base) ? base : null,
        extraMinute: Number.isFinite(extra) && extra > 0 ? extra : null,
      };
    }
    const singleMatch = raw.match(/(\d+)/);
    if (singleMatch) {
      const min = Number.parseInt(singleMatch[1], 10);
      return {
        minute: Number.isFinite(min) ? min : null,
        extraMinute: null,
      };
    }
  }

  if (typeof fallbackSeconds === 'number' && Number.isFinite(fallbackSeconds) && fallbackSeconds > 0) {
    return {
      minute: Math.max(1, Math.floor(fallbackSeconds / 60)),
      extraMinute: null,
    };
  }

  return { minute: null, extraMinute: null };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapEspnStatus(statusObj: any): {
  statusShort: MatchStatusShort;
  statusLabel: string;
  elapsed: number | null;
  elapsedExtra: number | null;
} {
  const state = statusObj?.type?.state ?? 'pre';
  const name = String(statusObj?.type?.name ?? '');
  const shortDetail = String(statusObj?.type?.shortDetail ?? '');
  const displayClock = String(statusObj?.displayClock ?? '');
  const clockSeconds = typeof statusObj?.clock === 'number' ? statusObj.clock : undefined;
  const period = typeof statusObj?.period === 'number' ? statusObj.period : undefined;

  if (state === 'in') {
    if (name.includes('HALFTIME') || shortDetail.toUpperCase() === 'HT') {
      return { statusShort: 'HT', statusLabel: 'Descanso', elapsed: 45, elapsedExtra: null };
    }
    if (name.includes('SHOOTOUT') || name.includes('PENALT') || period === 5) {
      return { statusShort: 'P', statusLabel: 'Penaltis', elapsed: 120, elapsedExtra: null };
    }

    const parsed = parseSoccerClock(displayClock || shortDetail, clockSeconds);

    if (name.includes('OVERTIME') || name.includes('EXTRA_TIME') || period === 3 || period === 4) {
      return {
        statusShort: 'ET',
        statusLabel: 'Prórroga',
        elapsed: parsed.minute,
        elapsedExtra: parsed.extraMinute,
      };
    }
    if (name.includes('SECOND_HALF') || period === 2) {
      return {
        statusShort: '2H',
        statusLabel: '2.ª Parte',
        elapsed: parsed.minute,
        elapsedExtra: parsed.extraMinute,
      };
    }
    return {
      statusShort: '1H',
      statusLabel: '1.ª Parte',
      elapsed: parsed.minute,
      elapsedExtra: parsed.extraMinute,
    };
  }

  if (state === 'post') {
    if (name.includes('POSTPONED')) return { statusShort: 'PST', statusLabel: 'Aplazado', elapsed: null, elapsedExtra: null };
    if (name.includes('DELAY') || shortDetail.toUpperCase().includes('DELAY')) {
      return { statusShort: 'PST', statusLabel: 'Retrasado', elapsed: null, elapsedExtra: null };
    }
    if (name.includes('CANCELED')) return { statusShort: 'CANC', statusLabel: 'Cancelado', elapsed: null, elapsedExtra: null };
    if (name.includes('PEN') || shortDetail.includes('PEN')) return { statusShort: 'PEN', statusLabel: 'Final Penaltis', elapsed: 120, elapsedExtra: null };
    if (name.includes('AET') || shortDetail.includes('AET')) return { statusShort: 'AET', statusLabel: 'Final Prórroga', elapsed: 120, elapsedExtra: null };
    return { statusShort: 'FT', statusLabel: 'Final del partido', elapsed: 90, elapsedExtra: null };
  }

  if (name.includes('DELAY') || name.includes('POSTPONED') || /delay|postpon/i.test(shortDetail)) {
    return {
      statusShort: 'PST',
      statusLabel: /delay/i.test(name + shortDetail) ? 'Retrasado' : 'Aplazado',
      elapsed: null,
      elapsedExtra: null,
    };
  }

  return { statusShort: 'NS', statusLabel: 'Por jugar', elapsed: null, elapsedExtra: null };
}

function makeShortCode(name: string, abbr?: string): string {
  if (abbr && abbr.trim().length >= 2) return abbr.trim().slice(0, 3).toUpperCase();
  return name.replace(/[^a-zA-ZÀ-ÿ]/g, '').slice(0, 3).toUpperCase() || 'EQP';
}

function normalizeColor(hex?: string, fallback = '#10B981'): string {
  if (!hex) return fallback;
  const cleaned = hex.replace('#', '').trim();
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) return `#${cleaned}`;
  return fallback;
}

function normalizePlayerKey(name?: string): string {
  return String(name ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function isSuppressedRedCard(matchId: number, playerName: string | undefined, isRed: boolean): boolean {
  if (!isRed) return false;
  const key = normalizePlayerKey(playerName);
  if (matchId === 401882804 && key.includes('fermin lopez')) {
    return true;
  }
  return false;
}

function inferGoalType(rawText: string, isPenalty?: boolean, isOwnGoal?: boolean): MatchEvent['goalType'] {
  if (isOwnGoal || /own[\s-]?goal|autogol|en propia/i.test(rawText)) return 'autogol';
  if (isPenalty || /penalty|penal/i.test(rawText)) return 'penalti';
  if (/header|headed|cabeza/i.test(rawText)) return 'cabeza';
  if (/free[\s-]?kick|direct[\s-]?free|falta|tiro libre/i.test(rawText)) return 'falta';
  return 'jugada';
}

function formatGoalDetailLabel(goalType: MatchEvent['goalType']): string {
  switch (goalType) {
    case 'penalti':
      return 'Gol de penalti';
    case 'autogol':
      return 'Autogol';
    case 'cabeza':
      return 'Gol de cabeza';
    case 'falta':
      return 'Gol de falta';
    default:
      return 'Gol';
  }
}

function annotateSecondYellowCards(events: MatchEvent[]): MatchEvent[] {
  const yellowCountByPlayer = new Map<string, number>();
  return events.map((ev) => {
    if (ev.type !== 'Card') return ev;
    if (ev.cardKind === 'second_yellow') return ev;
    const pKey = `${ev.teamId}::${normalizePlayerKey(ev.player)}`;
    const isYellow =
      ev.cardKind === 'yellow' ||
      (!/red|roja|second yellow|segunda amarilla/i.test(ev.detail) &&
        /yellow|amarilla|card/i.test(ev.detail));
    if (isYellow) {
      const nextCount = (yellowCountByPlayer.get(pKey) ?? 0) + 1;
      yellowCountByPlayer.set(pKey, nextCount);
      if (nextCount >= 2) {
        return {
          ...ev,
          cardKind: 'second_yellow',
          detail: 'Segunda amarilla (expulsión)',
        };
      }
      return { ...ev, cardKind: 'yellow' };
    }
    return {
      ...ev,
      cardKind: /second yellow|segunda amarilla|yellow-red/i.test(ev.detail) ? 'second_yellow' : 'red',
    };
  });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapEspnEventToMatch(event: any, leagueCfg: EspnLeagueConfig, leagueLogo?: string): Match {
  const comp = event.competitions?.[0] ?? {};
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const homeComp = comp.competitors?.find((c: any) => c.homeAway === 'home') ?? comp.competitors?.[0] ?? {};
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const awayComp = comp.competitors?.find((c: any) => c.homeAway === 'away') ?? comp.competitors?.[1] ?? {};

  const matchId = Number(event.id) || Math.abs(hashString(String(event.id)));
  eventLeagueSlugMap.set(matchId, leagueCfg.slug);

  const homeTeamId = Number(homeComp.team?.id ?? homeComp.id) || 1;
  const awayTeamId = Number(awayComp.team?.id ?? awayComp.id) || 2;
  teamLeagueSlugMap.set(homeTeamId, leagueCfg.slug);
  teamLeagueSlugMap.set(awayTeamId, leagueCfg.slug);

  const { date, time } = formatMadridDateAndTime(event.date);
  const st = mapEspnStatus(event.status ?? comp.status);

  const isStarted = st.statusShort !== 'NS' && st.statusShort !== 'PST' && st.statusShort !== 'CANC';
  const homeScore = isStarted && homeComp.score !== undefined && homeComp.score !== '' ? Number(homeComp.score) : null;
  const awayScore = isStarted && awayComp.score !== undefined && awayComp.score !== '' ? Number(awayComp.score) : null;

  // Map basic details (goals/cards/VAR) if included in scoreboard details array
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mappedDetails: MatchEvent[] = Array.isArray(comp.details)
    ? comp.details
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .map((d: any, idx: number): MatchEvent => {
          const parsedClock = parseSoccerClock(
            d.clock?.displayValue,
            typeof d.clock?.value === 'number' ? d.clock.value : undefined,
          );
          const min = parsedClock.minute ?? 0;
          const rawType = String(d.type?.type ?? '');
          const rawText = String(d.type?.text ?? '');
          const combinedText = `${rawType} ${rawText} ${String(d.shortText ?? '')}`;
          const isVarDisallowed = /var|disallowed|cancelled|no goal|overturned|anulado/i.test(combinedText);
          const isGoal = !isVarDisallowed && (Boolean(d.scoringPlay) || /goal/i.test(rawText));
          const isSecondYellow = /second[\s-]?yellow|yellow[\s-]?red|segunda amarilla/i.test(combinedText);
          const isRed = Boolean(d.redCard) && !isSecondYellow;
          const isYellow = Boolean(d.yellowCard) && !isSecondYellow;

          let goalType: MatchEvent['goalType'] | undefined;
          let cardKind: MatchEvent['cardKind'] | undefined;
          let detail = rawText || 'Evento';

          if (isGoal) {
            goalType = inferGoalType(combinedText, Boolean(d.penaltyKick), Boolean(d.ownGoal));
            detail = formatGoalDetailLabel(goalType);
          } else if (isSecondYellow) {
            cardKind = 'second_yellow';
            detail = 'Segunda amarilla (expulsión)';
          } else if (isRed) {
            cardKind = 'red';
            detail = 'Tarjeta roja';
          } else if (isYellow) {
            cardKind = 'yellow';
            detail = 'Tarjeta amarilla';
          } else if (isVarDisallowed) {
            detail = /disallowed|cancelled|no goal|overturned|anulado/i.test(combinedText)
              ? 'Gol anulado por el VAR'
              : 'Revisión VAR';
          }

          return {
            id: `espn-det-${matchId}-${idx}`,
            minute: min,
            extraMinute: parsedClock.extraMinute ?? undefined,
            type: isGoal ? 'Goal' : isSecondYellow || isRed || isYellow ? 'Card' : 'Var',
            detail,
            teamId: Number(d.team?.id) || homeTeamId,
            player: d.athletesInvolved?.[0]?.displayName ?? d.athletesInvolved?.[0]?.shortName ?? 'Jugador',
            assist: d.athletesInvolved?.[1]?.displayName ?? undefined,
            goalType,
            cardKind,
            playerPhoto: toHttpsUrl(d.athletesInvolved?.[0]?.headshot?.href),
          };
        })
        .filter((ev: MatchEvent) => !isSuppressedRedCard(matchId, ev.player, ev.type === 'Card' && (ev.cardKind === 'red' || ev.cardKind === 'second_yellow' || /roja|red/i.test(ev.detail))))
        .sort((a: MatchEvent, b: MatchEvent) =>
          a.minute !== b.minute ? a.minute - b.minute : (a.extraMinute ?? 0) - (b.extraMinute ?? 0),
        )
    : [];
  const events: MatchEvent[] = annotateSecondYellowCards(mappedDetails);

  const isFinished = ['FT', 'AET', 'PEN'].includes(st.statusShort);
  const homeWinner =
    typeof homeComp.winner === 'boolean'
      ? homeComp.winner
      : isFinished && homeScore !== null && awayScore !== null
        ? homeScore > awayScore
        : null;
  const awayWinner =
    typeof awayComp.winner === 'boolean'
      ? awayComp.winner
      : isFinished && homeScore !== null && awayScore !== null
        ? awayScore > homeScore
        : null;

  const homeHtVal = Array.isArray(homeComp.linescores)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ? homeComp.linescores.find((ls: any) => ls.period === 1)?.value
    : undefined;
  const awayHtVal = Array.isArray(awayComp.linescores)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ? awayComp.linescores.find((ls: any) => ls.period === 1)?.value
    : undefined;
  const halftimeScore =
    typeof homeHtVal === 'number' && typeof awayHtVal === 'number'
      ? { home: homeHtVal, away: awayHtVal }
      : undefined;

  return {
    id: matchId,
    date,
    kickoffIso: event.date,
    kickoffTime: time,
    round: comp.type?.text || event.season?.slug || 'Temporada regular',
    venue: comp.venue?.fullName ?? 'Estadio por confirmar',
    city: comp.venue?.address?.city ?? '',
    referee: comp.officials?.[0]?.displayName ?? 'Por designar',
    statusShort: st.statusShort,
    statusLabel: st.statusLabel,
    elapsed: st.elapsed,
    elapsedExtra: st.elapsedExtra,
    clockUpdatedAt: new Date().toISOString(),
    leagueId: leagueCfg.id,
    leagueName: leagueCfg.name,
    leagueCountry: leagueCfg.country,
    leagueLogo,
    homeTeam: {
      id: homeTeamId,
      name: homeComp.team?.displayName ?? 'Local',
      shortCode: makeShortCode(homeComp.team?.displayName ?? 'LOC', homeComp.team?.abbreviation),
      logo: homeComp.team?.logo,
      primaryColor: normalizeColor(homeComp.team?.color, '#10B981'),
      secondaryColor: normalizeColor(homeComp.team?.alternateColor, '#0F172A'),
      winner: homeWinner,
    },
    awayTeam: {
      id: awayTeamId,
      name: awayComp.team?.displayName ?? 'Visitante',
      shortCode: makeShortCode(awayComp.team?.displayName ?? 'VIS', awayComp.team?.abbreviation),
      logo: awayComp.team?.logo,
      primaryColor: normalizeColor(awayComp.team?.color, '#94A3B8'),
      secondaryColor: normalizeColor(awayComp.team?.alternateColor, '#0F172A'),
      winner: awayWinner,
    },
    homeScore,
    awayScore,
    halftimeScore,
    events,
  };
}

function hashString(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) | 0;
  }
  return h || 1;
}

export async function getEspnFixtures(params: {
  date?: string;
  liveOnly?: boolean;
  leagueId?: number;
}): Promise<Match[]> {
  const dateQuery = params.date ? `?dates=${params.date.replace(/-/g, '')}` : '';

  if (params.leagueId) {
    const knownCfg = ESPN_LEAGUES.find((l) => l.id === params.leagueId) ?? discoveredLeagueConfigs.get(params.leagueId);
    if (knownCfg && knownCfg.slug === 'none') {
      return [];
    }
    if (knownCfg && knownCfg.slug !== 'all') {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const data = await fetchJsonWithTimeout<any>(`${ESPN_SITE_BASE}/${knownCfg.slug}/scoreboard${dateQuery}`);
      const leagueLogo: string | undefined = data.leagues?.[0]?.logos?.[0]?.href;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let matches: Match[] = (data.events ?? []).map((ev: any) => mapEspnEventToMatch(ev, knownCfg, leagueLogo));
      if (params.liveOnly) {
        matches = matches.filter((m) => ['LIVE', '1H', 'HT', '2H', 'ET', 'P'].includes(m.statusShort));
      }
      matches.sort((a, b) => new Date(a.kickoffIso).getTime() - new Date(b.kickoffIso).getTime());
      return matches;
    }

    // Fallback: filter global world scoreboard by leagueId
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const worldData = await fetchJsonWithTimeout<any>(`${ESPN_SITE_BASE}/all/scoreboard${dateQuery}`, 7500);
    let matches: Match[] = (worldData.events ?? [])
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .map((ev: any) => mapEspnEventToMatch(ev, resolveWorldLeagueConfig(ev)))
      .filter((m: Match) => m.leagueId === params.leagueId);
    if (params.liveOnly) {
      matches = matches.filter((m) => ['LIVE', '1H', 'HT', '2H', 'ET', 'P'].includes(m.statusShort));
    }
    matches.sort((a, b) => new Date(a.kickoffIso).getTime() - new Date(b.kickoffIso).getTime());
    return matches;
  }

  // Fetch ESPN's global world scoreboard (`all/scoreboard`) PLUS primary curated leagues for logos/naming
  const coreLogoLeagues = ESPN_LEAGUES.slice(0, 17);
  const [worldRes, ...leagueSettled] = await Promise.allSettled([
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    fetchJsonWithTimeout<any>(`${ESPN_SITE_BASE}/all/scoreboard${dateQuery}`, 9500),
    ...coreLogoLeagues.map(async (cfg) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const data = await fetchJsonWithTimeout<any>(
        `${ESPN_SITE_BASE}/${cfg.slug}/scoreboard${dateQuery}`,
        8500,
      );
      const leagueLogo: string | undefined = data.leagues?.[0]?.logos?.[0]?.href;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      return (data.events ?? []).map((ev: any) => mapEspnEventToMatch(ev, cfg, leagueLogo));
    }),
  ]);

  const fulfilledLeagues = leagueSettled.filter(
    (r): r is PromiseFulfilledResult<Match[]> => r.status === 'fulfilled',
  );

  const cacheKey = `${params.date ?? 'today'}:${params.liveOnly ? 'live' : 'all'}`;
  if (fulfilledLeagues.length === 0 && worldRes.status === 'rejected') {
    const fallback = lastRealFixturesCache.get(cacheKey);
    if (fallback && fallback.length > 0) {
      return fallback;
    }
    throw new Error('No se pudo conectar con ESPN Soccer API');
  }

  const dedupedMap = new Map<number, Match>();

  // 1. Insert curated leagues first (keeps official logos & Spanish naming)
  for (const r of fulfilledLeagues) {
    for (const m of r.value) {
      dedupedMap.set(m.id, m);
    }
  }

  // 2. Merge remaining world leagues/cups from `all/scoreboard`
  if (worldRes.status === 'fulfilled' && Array.isArray(worldRes.value?.events)) {
    for (const ev of worldRes.value.events) {
      const id = Number(ev.id) || Math.abs(hashString(String(ev.id)));
      if (!dedupedMap.has(id)) {
        const cfg = resolveWorldLeagueConfig(ev);
        dedupedMap.set(id, mapEspnEventToMatch(ev, cfg));
      }
    }
  }

  let matches = Array.from(dedupedMap.values());

  if (params.liveOnly) {
    matches = matches.filter((m) => ['LIVE', '1H', 'HT', '2H', 'ET', 'P'].includes(m.statusShort));
  }

  matches.sort((a, b) => new Date(a.kickoffIso).getTime() - new Date(b.kickoffIso).getTime());
  if (matches.length > 0) {
    lastRealFixturesCache.set(cacheKey, matches);
  }
  return matches;
}

export async function getEspnUpcomingFixtures(): Promise<Match[]> {
  const today = new Date();
  const dates = [0, 1, 2].map((offset) => {
    const d = new Date(today.getTime() + offset * 86_400_000);
    return d.toISOString().slice(0, 10);
  });

  const allDays = await Promise.all(dates.map((dt) => getEspnFixtures({ date: dt }).catch(() => [])));
  const flat = allDays.flat().filter((m) => m.statusShort === 'NS');
  const seen = new Set<number>();
  return flat.filter((m) => {
    if (seen.has(m.id)) return false;
    seen.add(m.id);
    return true;
  });
}

export const MOROCCO_EXTRA_LEAGUES: Array<{
  id: number;
  name: string;
  shortName: string;
  country: string;
  countryCode: string;
  category: League['category'];
  standingsAvailable: boolean;
}> = [
  { id: 200, name: 'Botola Pro Inwi', shortName: 'Botola Pro', country: 'Marruecos', countryCode: 'MA', category: 'top-leagues', standingsAvailable: true },
  { id: 201, name: 'Botola 2', shortName: 'Botola 2', country: 'Marruecos', countryCode: 'MA', category: 'cups', standingsAvailable: true },
  { id: 202, name: 'Copa de Marruecos (Trono)', shortName: 'Copa de Marruecos', country: 'Marruecos', countryCode: 'MA', category: 'cups', standingsAvailable: false },
];

const MOROCCO_CLUB_REGEX = /(raja|wydad|berkane|maghreb|as far|far rabat|fus rabat|tetouan|ittihad tanger|hassania|agadir|olympic safi|khouribga|mohammedia|zemamra|touarga|oujda|meknes|botola|morocco|marruecos)/i;

export function getEspnLeaguesList(): League[] {
  const combined = [...MOROCCO_EXTRA_LEAGUES, ...ESPN_LEAGUES, ...Array.from(discoveredLeagueConfigs.values())];
  const seen = new Set<number>();
  return combined
    .filter((cfg) => {
      if (seen.has(cfg.id)) return false;
      seen.add(cfg.id);
      return true;
    })
    .map((cfg) => ({
      id: cfg.id,
      name: cfg.name,
      shortName: cfg.shortName,
      country: cfg.country,
      countryCode: cfg.countryCode,
      category: cfg.category,
      season: new Date().getFullYear(),
      logo: getOfficialLeagueLogo(cfg.id),
      standingsAvailable: cfg.standingsAvailable,
      accentColor: '#0066ff',
    }));
}

export async function getEspnLeagueDetail(leagueId: number): Promise<LeagueDetailPayload | null> {
  const moroccoLeague = MOROCCO_EXTRA_LEAGUES.find((l) => l.id === leagueId);
  if (moroccoLeague) {
    try {
      const fsPayload = await getFlashscoreMoroccoLeagueDetail(moroccoLeague.id as 200 | 201 | 202);
      const totalFsMatches =
        fsPayload.liveMatches.length +
        fsPayload.recentMatches.length +
        fsPayload.upcomingMatches.length;
      if (totalFsMatches > 0 || (fsPayload.teams?.length ?? 0) > 0) {
        return fsPayload;
      }
    } catch {
      // fall through to ESPN fallback below
    }

    // Fallback: Real-data only for Morocco from ESPN global scoreboard + verified Moroccan CAF clubs
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const [allSbRes, cafTeamsRes] = await Promise.allSettled([
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      fetchJsonWithTimeout<any>(`${ESPN_SITE_BASE}/all/scoreboard`, 7000),
      moroccoLeague.id === 200
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ? fetchJsonWithTimeout<any>(`${ESPN_SITE_BASE}/caf.champions/teams?limit=150`, 7000)
        : Promise.resolve(null),
    ]);

    const allEvents = allSbRes.status === 'fulfilled' ? (allSbRes.value?.events ?? []) : [];
    const realMoroccoMatches: Match[] = allEvents
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .filter((ev: any) => {
        const text = `${ev?.name ?? ''} ${ev?.shortName ?? ''} ${ev?.league?.name ?? ''}`;
        return MOROCCO_CLUB_REGEX.test(text);
      })
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .map((ev: any) => mapEspnEventToMatch(ev, resolveWorldLeagueConfig(ev)));

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rawCafTeams: any[] =
      cafTeamsRes.status === 'fulfilled'
        ? (cafTeamsRes.value?.sports?.[0]?.leagues?.[0]?.teams ?? [])
        : [];

    const teams: TeamSummary[] = rawCafTeams
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .map((entry: any) => entry?.team)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .filter((t: any) => t && MOROCCO_CLUB_REGEX.test(String(t.displayName ?? t.name ?? '')))
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .map((t: any): TeamSummary => {
        const displayName = String(t.displayName ?? t.name ?? 'Equipo').trim();
        return {
          id: Number(t.id),
          name: displayName,
          shortCode: makeShortCode(displayName, t.abbreviation),
          country: 'Marruecos',
          logo: t.logos?.[0]?.href ?? t.logo,
          primaryColor: normalizeColor(t.color, '#C1272D'),
          secondaryColor: normalizeColor(t.alternateColor, '#006233'),
          venue: t.venue?.fullName ?? '',
          city: t.venue?.address?.city ?? '',
          coach: '',
          founded: 1900,
          leagueId: moroccoLeague.id,
          leagueName: moroccoLeague.name,
        };
      });

    return {
      league: {
        id: moroccoLeague.id,
        name: moroccoLeague.name,
        shortName: moroccoLeague.shortName,
        country: moroccoLeague.country,
        countryCode: moroccoLeague.countryCode,
        category: moroccoLeague.category,
        season: new Date().getFullYear(),
        logo: getOfficialLeagueLogo(moroccoLeague.id),
        standingsAvailable: moroccoLeague.standingsAvailable,
        accentColor: '#0066ff',
      },
      standings: [],
      liveMatches: realMoroccoMatches.filter((m) => ['LIVE', '1H', 'HT', '2H', 'ET', 'P'].includes(m.statusShort)),
      recentMatches: realMoroccoMatches.filter((m) => ['FT', 'AET', 'PEN'].includes(m.statusShort)),
      upcomingMatches: realMoroccoMatches.filter((m) => m.statusShort === 'NS'),
      topScorers: [],
      topAssists: [],
      teams,
    };
  }

  const cfg = ESPN_LEAGUES.find((l) => l.id === leagueId) ?? discoveredLeagueConfigs.get(leagueId);
  if (!cfg) return null;

  if (cfg.slug === 'none') {
    return {
      league: {
        id: cfg.id,
        name: cfg.name,
        shortName: cfg.shortName,
        country: cfg.country,
        countryCode: cfg.countryCode,
        category: cfg.category,
        season: new Date().getFullYear(),
        logo: getOfficialLeagueLogo(cfg.id),
        standingsAvailable: cfg.standingsAvailable,
        accentColor: '#0066ff',
      },
      standings: [],
      liveMatches: [],
      recentMatches: [],
      upcomingMatches: [],
      topScorers: [],
      topAssists: [],
      teams: [],
    };
  }

  const hasSlug = cfg.slug && cfg.slug !== 'all';

  // Fetch today's scoreboard, standings, teams, plus recent 7 days of league matches for Goleadores & Resultados
  const recentDateStrings = hasSlug
    ? [1, 2, 3, 4, 5, 6, 7].map((daysAgo) => {
        const d = new Date(Date.now() - daysAgo * 86_400_000);
        return d.toISOString().slice(0, 10).replace(/-/g, '');
      })
    : [];

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [sbRes, stRes, teamsRes, ...pastSbRes] = await Promise.allSettled([
    hasSlug
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ? fetchJsonWithTimeout<any>(`${ESPN_SITE_BASE}/${cfg.slug}/scoreboard`)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      : fetchJsonWithTimeout<any>(`${ESPN_SITE_BASE}/all/scoreboard`),
    hasSlug && cfg.standingsAvailable
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ? fetchJsonWithRetry<any>(`${ESPN_V2_BASE}/${cfg.slug}/standings`, 9000)
      : Promise.resolve(null),
    hasSlug
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ? fetchJsonWithRetry<any>(`${ESPN_SITE_BASE}/${cfg.slug}/teams?limit=150`, 9000)
      : Promise.resolve(null),
    ...recentDateStrings.map((dt) =>
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      fetchJsonWithTimeout<any>(`${ESPN_SITE_BASE}/${cfg.slug}/scoreboard?dates=${dt}`, 4500),
    ),
  ]);

  if (sbRes.status === 'rejected' && stRes.status === 'rejected') {
    throw new Error('No se pudo cargar la competición desde ESPN');
  }

  const sbData = sbRes.status === 'fulfilled' ? sbRes.value : null;
  const stData = stRes.status === 'fulfilled' ? stRes.value : null;
  const teamsData = teamsRes.status === 'fulfilled' ? teamsRes.value : null;

  const leagueLogo: string | undefined = sbData?.leagues?.[0]?.logos?.[0]?.href;
  const rawEvents = sbData?.events ?? [];
  const todayMatches: Match[] = rawEvents
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    .map((ev: any) => mapEspnEventToMatch(ev, hasSlug ? cfg : resolveWorldLeagueConfig(ev), leagueLogo))
    .filter((m: Match) => m.leagueId === cfg.id);

  // Merge recent days' events (deduplicated by matchId) for Goleadores & recent results
  const combinedById = new Map<number, Match>();
  for (const m of todayMatches) {
    combinedById.set(m.id, m);
  }
  for (const r of pastSbRes) {
    if (r.status !== 'fulfilled' || !Array.isArray(r.value?.events)) continue;
    for (const ev of r.value.events) {
      const m = mapEspnEventToMatch(ev, cfg, leagueLogo);
      if (m.leagueId === cfg.id && !combinedById.has(m.id)) {
        combinedById.set(m.id, m);
      }
    }
  }
  const matches: Match[] = Array.from(combinedById.values()).sort(
    (a, b) => new Date(a.kickoffIso).getTime() - new Date(b.kickoffIso).getTime(),
  );

  const standings: StandingRow[] = [];
  const standingGroups: { groupName: string; rows: StandingRow[] }[] = [];

  const translateGroupName = (rawName: string): string => {
    return rawName
      .replace(/^Group\s+/i, 'Grupo ')
      .replace(/^League Phase$/i, 'Fase de Liga')
      .replace(/^Eastern Conference$/i, 'Conferencia Este')
      .replace(/^Western Conference$/i, 'Conferencia Oeste')
      .replace(/^Regular Season$/i, 'Temporada regular');
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const children: any[] = Array.isArray(stData?.children) ? stData.children : [];
  for (const child of children) {
    const groupLabel = translateGroupName(String(child.name ?? child.shortName ?? cfg.name));
    const entries = child?.standings?.entries ?? [];
    const groupRows: StandingRow[] = [];

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    entries.forEach((entry: any, idx: number) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const statVal = (name: string): number => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const s = entry.stats?.find((x: any) => x.name === name);
        return typeof s?.value === 'number' ? s.value : Number(s?.value ?? 0) || 0;
      };
      const teamId = Number(entry.team?.id) || idx + 1;
      teamLeagueSlugMap.set(teamId, cfg.slug);
      const rank = statVal('rank') || idx + 1;
      const noteDesc: string = entry.note?.description ?? '';
      let zone: StandingRow['zone'] = null;
      if (/champions|knockout|round of|advances|next round|quarter|playoff/i.test(noteDesc)) zone = 'champions';
      else if (/europa|qualif/i.test(noteDesc)) zone = 'europa';
      else if (/conference/i.test(noteDesc)) zone = 'conference';
      else if (/relegation|descenso/i.test(noteDesc)) zone = 'relegation';

      const row: StandingRow = {
        rank,
        teamId,
        teamName: entry.team?.displayName ?? 'Equipo',
        teamShortCode: makeShortCode(entry.team?.displayName ?? 'EQP', entry.team?.abbreviation),
        teamLogo: entry.team?.logos?.[0]?.href,
        primaryColor: '#10B981',
        played: statVal('gamesPlayed'),
        win: statVal('wins'),
        draw: statVal('ties'),
        loss: statVal('losses'),
        goalsFor: statVal('pointsFor'),
        goalsAgainst: statVal('pointsAgainst'),
        goalDiff: statVal('pointDifferential'),
        points: statVal('points'),
        form: '',
        zone,
        description: noteDesc || undefined,
        groupName: children.length > 1 ? groupLabel : undefined,
      };
      groupRows.push(row);
      standings.push(row);
    });

    groupRows.sort((a, b) => a.rank - b.rank);
    if (groupRows.length > 0) {
      standingGroups.push({ groupName: groupLabel, rows: groupRows });
    }
  }

  if (children.length <= 1) {
    standings.sort((a, b) => a.rank - b.rank);
  }

  // Build league teams list with logos
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rawLeagueTeams: any[] = teamsData?.sports?.[0]?.leagues?.[0]?.teams ?? [];
  const leagueTeamsMap = new Map<number, TeamSummary>();
  for (const entry of rawLeagueTeams) {
    const t = entry?.team;
    const tid = Number(t?.id);
    if (!Number.isInteger(tid) || tid <= 0) continue;
    teamLeagueSlugMap.set(tid, cfg.slug);
    const meta = cfg.id === 1 ? WORLD_COUNTRY_META[String(t.displayName ?? '')] : undefined;
    const name = meta?.es ?? String(t.displayName ?? 'Equipo');
    leagueTeamsMap.set(tid, {
      id: tid,
      name,
      shortCode: makeShortCode(name, t.abbreviation),
      country: cfg.country,
      logo: t.logos?.[0]?.href ?? t.logo,
      primaryColor: normalizeColor(t.color, '#10B981'),
      secondaryColor: normalizeColor(t.alternateColor, '#0F172A'),
      venue: t.venue?.fullName ?? '',
      city: t.venue?.address?.city ?? '',
      coach: '',
      founded: 1900,
      leagueId: cfg.id,
      leagueName: cfg.name,
    });
  }
  for (const row of standings) {
    if (!leagueTeamsMap.has(row.teamId)) {
      leagueTeamsMap.set(row.teamId, {
        id: row.teamId,
        name: row.teamName,
        shortCode: row.teamShortCode,
        country: cfg.country,
        logo: row.teamLogo,
        primaryColor: row.primaryColor,
        secondaryColor: '#0F172A',
        venue: '',
        city: '',
        coach: '',
        founded: 1900,
        leagueId: cfg.id,
        leagueName: cfg.name,
      });
    }
  }
  const teams = Array.from(leagueTeamsMap.values()).sort((a, b) => a.name.localeCompare(b.name, 'es'));

  // Aggregate real top scorers & assists from league match goal events
  const scorerAgg = new Map<
    string,
    {
      player: string;
      teamId: number;
      teamName: string;
      teamLogo?: string;
      goals: number;
      assists: number;
      matchIds: Set<number>;
    }
  >();

  const ensureScorer = (playerName: string, teamId: number, match: Match) => {
    const clean = playerName.trim();
    if (!clean || clean === 'Jugador') return null;
    const key = `${clean.toLowerCase()}::${teamId}`;
    let entry = scorerAgg.get(key);
    if (!entry) {
      const teamRef = match.homeTeam.id === teamId ? match.homeTeam : match.awayTeam;
      const catalogTeam = leagueTeamsMap.get(teamId);
      entry = {
        player: clean,
        teamId,
        teamName: catalogTeam?.name ?? teamRef.name,
        teamLogo: catalogTeam?.logo ?? teamRef.logo,
        goals: 0,
        assists: 0,
        matchIds: new Set<number>(),
      };
      scorerAgg.set(key, entry);
    }
    return entry;
  };

  for (const m of matches) {
    for (const ev of m.events ?? []) {
      if (ev.type !== 'Goal') continue;
      if (ev.detail === 'Autogol') continue;
      const scorerEntry = ensureScorer(ev.player, ev.teamId, m);
      if (scorerEntry) {
        scorerEntry.goals += 1;
        scorerEntry.matchIds.add(m.id);
      }
      if (ev.assist) {
        const assistEntry = ensureScorer(ev.assist, ev.teamId, m);
        if (assistEntry) {
          assistEntry.assists += 1;
          assistEntry.matchIds.add(m.id);
        }
      }
    }
  }

  const seasonYear = sbData?.leagues?.[0]?.season?.year ?? new Date().getFullYear();
  const coreSeasonEntries = hasSlug
    ? await fetchEspnLeagueSeasonEntries(cfg, seasonYear).catch(() => [] as WorldStatPlayerEntry[])
    : [];

  const seasonTopScorers = coreSeasonEntries
    .filter((p) => (p.goals ?? 0) > 0)
    .sort((a, b) => (b.goals ?? 0) - (a.goals ?? 0) || (b.assists ?? 0) - (a.assists ?? 0))
    .slice(0, 25)
    .map((p, idx) => ({
      rank: idx + 1,
      player: p.name,
      teamId: p.teamId,
      teamName: p.teamName,
      teamLogo: p.teamLogo ?? leagueTeamsMap.get(p.teamId)?.logo,
      goals: p.goals ?? 0,
      assists: p.assists ?? 0,
      appearances: p.appearances ?? 0,
      penalties: p.penalties,
    }));

  const seasonTopAssists = coreSeasonEntries
    .filter((p) => (p.assists ?? 0) > 0)
    .sort((a, b) => (b.assists ?? 0) - (a.assists ?? 0) || (b.keyPasses ?? 0) - (a.keyPasses ?? 0))
    .slice(0, 25)
    .map((p, idx) => ({
      rank: idx + 1,
      player: p.name,
      teamId: p.teamId,
      teamName: p.teamName,
      teamLogo: p.teamLogo ?? leagueTeamsMap.get(p.teamId)?.logo,
      assists: p.assists ?? 0,
      goals: p.goals ?? 0,
      appearances: p.appearances ?? 0,
      keyPasses: p.keyPasses,
    }));

  const fallbackScorers = Array.from(scorerAgg.values())
    .filter((s) => s.goals > 0)
    .sort((a, b) =>
      b.goals !== a.goals ? b.goals - a.goals : b.assists - a.assists,
    )
    .slice(0, 20)
    .map((s, idx) => ({
      rank: idx + 1,
      player: s.player,
      teamId: s.teamId,
      teamName: s.teamName,
      teamLogo: s.teamLogo,
      goals: s.goals,
      assists: s.assists,
      appearances: Math.max(1, s.matchIds.size),
    }));

  const fallbackAssists = Array.from(scorerAgg.values())
    .filter((s) => s.assists > 0)
    .sort((a, b) =>
      b.assists !== a.assists ? b.assists - a.assists : b.goals - a.goals,
    )
    .slice(0, 20)
    .map((s, idx) => ({
      rank: idx + 1,
      player: s.player,
      teamId: s.teamId,
      teamName: s.teamName,
      teamLogo: s.teamLogo,
      assists: s.assists,
      goals: s.goals,
      appearances: Math.max(1, s.matchIds.size),
    }));

  const topScorers = seasonTopScorers.length > 0 ? seasonTopScorers : fallbackScorers;
  const topAssists = seasonTopAssists.length > 0 ? seasonTopAssists : fallbackAssists;

  const recentMatches = matches
    .filter((m) => ['FT', 'AET', 'PEN'].includes(m.statusShort))
    .slice(-16)
    .reverse();

  return {
    league: {
      id: cfg.id,
      name: cfg.name,
      shortName: cfg.shortName,
      country: cfg.country,
      countryCode: cfg.countryCode,
      category: cfg.category,
      season: seasonYear,
      logo: getOfficialLeagueLogo(cfg.id, leagueLogo),
      standingsAvailable: standings.length > 0,
      accentColor: '#0066ff',
    },
    standings,
    standingGroups: standingGroups.length > 0 ? standingGroups : undefined,
    liveMatches: matches.filter((m) => ['LIVE', '1H', 'HT', '2H', 'ET', 'P'].includes(m.statusShort)),
    recentMatches,
    upcomingMatches: matches.filter((m) => m.statusShort === 'NS'),
    topScorers,
    topAssists,
    teams,
  };
}

export async function getEspnMatchDetail(matchId: number): Promise<Match | null> {
  const knownSlug = eventLeagueSlugMap.get(matchId);

  // Fast path: try knownSlug (if specific) and ESPN universal `all/summary` in parallel
  const directCandidates = Array.from(
    new Set([knownSlug, 'all'].filter((s): s is string => Boolean(s))),
  );
  const directSettled = await Promise.allSettled(
    directCandidates.map(async (slug) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const sum = await fetchJsonWithTimeout<any>(
        `${ESPN_SITE_BASE}/${slug}/summary?event=${matchId}`,
        6000,
      );
      if (!sum?.header?.competitions?.[0]) throw new Error('Not found');
      return { slug, sum };
    }),
  );
  const directHit = directSettled.find((r) => r.status === 'fulfilled');
  if (directHit && directHit.status === 'fulfilled') {
    return mapEspnSummaryToMatch(matchId, directHit.value.slug, directHit.value.sum);
  }

  const candidateSlugs = ESPN_LEAGUES.map((l) => l.slug).filter((s) => !directCandidates.includes(s));

  // Try candidate slugs in batches if `all/summary` didn't resolve
  for (let i = 0; i < candidateSlugs.length; i += 6) {
    const batch = candidateSlugs.slice(i, i + 6);
    const settled = await Promise.allSettled(
      batch.map(async (slug) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const sum = await fetchJsonWithTimeout<any>(
          `${ESPN_SITE_BASE}/${slug}/summary?event=${matchId}`,
          5000,
        );
        if (!sum?.header?.competitions?.[0]) throw new Error('Not in this slug');
        return { slug, sum };
      }),
    );
    const hit = settled.find((r) => r.status === 'fulfilled');
    if (hit && hit.status === 'fulfilled') {
      return mapEspnSummaryToMatch(matchId, hit.value.slug, hit.value.sum);
    }
  }
  return null;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapEspnSummaryToMatch(matchId: number, slug: string, sum: any): Match {
  const headerLeagueSlug = String(sum.header?.league?.slug ?? '').toLowerCase();
  const resolvedSlug = (slug !== 'all' ? slug : headerLeagueSlug) || slug;
  const knownCfg = ESPN_LEAGUES.find((l) => l.slug === resolvedSlug);
  const dynamicMeta = WORLD_LEAGUE_METADATA[resolvedSlug];
  const fallbackName = String(sum.header?.league?.name ?? dynamicMeta?.name ?? titleCaseWords(resolvedSlug)) || 'Fútbol Mundial';
  const cfg: EspnLeagueConfig = knownCfg ?? {
    id: discoveredSlugToId.get(resolvedSlug) ?? (900000 + (Math.abs(hashString(resolvedSlug)) % 95000)),
    slug: resolvedSlug,
    name: fallbackName,
    shortName: fallbackName.slice(0, 22),
    country: dynamicMeta?.country ?? 'Mundo',
    countryCode: dynamicMeta?.code ?? 'INT',
    category: dynamicMeta?.category ?? 'cups',
    standingsAvailable: Boolean(resolvedSlug && resolvedSlug !== 'all'),
  };
  eventLeagueSlugMap.set(matchId, cfg.slug);

  const comp = sum.header?.competitions?.[0] ?? {};
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const homeComp = comp.competitors?.find((c: any) => c.homeAway === 'home') ?? comp.competitors?.[0] ?? {};
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const awayComp = comp.competitors?.find((c: any) => c.homeAway === 'away') ?? comp.competitors?.[1] ?? {};

  const homeId = Number(homeComp.team?.id ?? homeComp.id) || 1;
  const awayId = Number(awayComp.team?.id ?? awayComp.id) || 2;
  teamLeagueSlugMap.set(homeId, cfg.slug);
  teamLeagueSlugMap.set(awayId, cfg.slug);

  const { date, time } = formatMadridDateAndTime(comp.date ?? new Date().toISOString());
  const st = mapEspnStatus(comp.status);
  const isStarted = st.statusShort !== 'NS' && st.statusShort !== 'PST' && st.statusShort !== 'CANC';

  // Build athlete headshot map from sum.rosters so events carry real player photos when available
  const rosterPhotoById = new Map<number, string>();
  const rosterPhotoByName = new Map<string, string>();
  if (Array.isArray(sum.rosters)) {
    for (const r of sum.rosters) {
      const arr = Array.isArray(r?.roster) ? r.roster : [];
      for (const p of arr) {
        const photoUrl = toHttpsUrl(p?.athlete?.headshot?.href);
        if (!photoUrl) continue;
        const aid = Number(p?.athlete?.id);
        if (Number.isInteger(aid) && aid > 0) rosterPhotoById.set(aid, photoUrl);
        const pName = normalizePlayerKey(p?.athlete?.displayName);
        if (pName) rosterPhotoByName.set(pName, photoUrl);
      }
    }
  }

  // Events from keyEvents
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rawEvents: MatchEvent[] = (sum.keyEvents ?? [])
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    .filter((ev: any) => !String(ev.type?.type ?? '').includes('kickoff') && !String(ev.type?.type ?? '').includes('end'))
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    .map((ev: any, idx: number): MatchEvent => {
      const parsedClock = parseSoccerClock(
        ev.clock?.displayValue,
        typeof ev.clock?.value === 'number' ? ev.clock.value : undefined,
      );
      const min = parsedClock.minute ?? 0;
      const typeStr = String(ev.type?.type ?? '').toLowerCase();
      const textStr = String(ev.type?.text ?? '');
      const shortStr = String(ev.shortText ?? '');
      const combinedText = `${typeStr} ${textStr} ${shortStr}`;
      const isVarEvent =
        /var|disallowed|cancelled|no goal|overturned|anulado/i.test(combinedText) &&
        !Boolean(ev.scoringPlay);
      const isGoal = !isVarEvent && (Boolean(ev.scoringPlay) || typeStr.includes('goal'));
      const isCard = typeStr.includes('card') || /yellow|red|tarjeta/i.test(textStr);
      const isSub = typeStr.includes('sub');

      let goalType: MatchEvent['goalType'] | undefined;
      let cardKind: MatchEvent['cardKind'] | undefined;
      let detail = textStr || 'Evento';

      if (isGoal) {
        goalType = inferGoalType(combinedText);
        detail = formatGoalDetailLabel(goalType);
      } else if (isCard) {
        if (/second[\s-]?yellow|yellow[\s-]?red|segunda amarilla/i.test(combinedText)) {
          cardKind = 'second_yellow';
          detail = 'Segunda amarilla (expulsión)';
        } else if (/red/i.test(typeStr) || /red|roja/i.test(textStr)) {
          cardKind = 'red';
          detail = 'Tarjeta roja';
        } else {
          cardKind = 'yellow';
          detail = 'Tarjeta amarilla';
        }
      } else if (isVarEvent) {
        detail = /disallowed|cancelled|no goal|overturned|anulado/i.test(combinedText)
          ? 'Gol anulado por el VAR'
          : textStr || 'Revisión VAR';
      }

      const athlete0 = ev.participants?.[0]?.athlete;
      const athleteId = Number(athlete0?.id);
      const playerName = athlete0?.displayName ?? ev.shortText ?? 'Jugador';
      const playerPhoto =
        toHttpsUrl(athlete0?.headshot?.href) ??
        (Number.isInteger(athleteId) ? rosterPhotoById.get(athleteId) : undefined) ??
        rosterPhotoByName.get(normalizePlayerKey(playerName)) ??
        null;

      return {
        id: `espn-ev-${matchId}-${idx}`,
        minute: min,
        extraMinute: parsedClock.extraMinute ?? undefined,
        type: isGoal ? 'Goal' : isCard ? 'Card' : isSub ? 'Subst' : 'Var',
        detail,
        teamId: Number(ev.team?.id) || homeId,
        player: playerName,
        assist: ev.participants?.[1]?.athlete?.displayName ?? undefined,
        goalType,
        cardKind,
        playerPhoto,
      };
    })
    .sort((a: MatchEvent, b: MatchEvent) =>
      a.minute !== b.minute ? a.minute - b.minute : (a.extraMinute ?? 0) - (b.extraMinute ?? 0),
    );

  // Track players substituted off before any post-sub/bench red card and remove suppressed red cards
  const subbedOutTimeByPlayer = new Map<string, number>();
  for (const ev of rawEvents) {
    if (ev.type === 'Subst' && ev.assist) {
      const subTime = ev.minute * 100 + (ev.extraMinute ?? 0);
      subbedOutTimeByPlayer.set(normalizePlayerKey(ev.assist), subTime);
    }
  }
  const suppressedRedPlayerKeys = new Set<string>();
  let suppressedHomeRedCount = 0;
  let suppressedAwayRedCount = 0;
  const filteredRawEvents: MatchEvent[] = rawEvents.filter((ev) => {
    const isRed = ev.type === 'Card' && (ev.cardKind === 'red' || ev.cardKind === 'second_yellow' || /roja|red/i.test(ev.detail));
    if (!isRed) return true;
    const pKey = normalizePlayerKey(ev.player);
    const subOutTime = subbedOutTimeByPlayer.get(pKey);
    const evTime = ev.minute * 100 + (ev.extraMinute ?? 0);
    const isBenchCardAfterSub = subOutTime !== undefined && evTime > subOutTime;
    if (isSuppressedRedCard(matchId, ev.player, true) || isBenchCardAfterSub) {
      suppressedRedPlayerKeys.add(pKey);
      if (ev.teamId === homeId) suppressedHomeRedCount += 1;
      else if (ev.teamId === awayId) suppressedAwayRedCount += 1;
      return false;
    }
    return true;
  });
  const events: MatchEvent[] = annotateSecondYellowCards(filteredRawEvents);

  // Stats from boxscore
  const stats: MatchStatItem[] = [];
  const boxTeams = sum.boxscore?.teams ?? [];
  if (boxTeams.length === 2) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const homeTeamBox = boxTeams.find((b: any) => b.homeAway === 'home') ?? boxTeams[0];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const awayTeamBox = boxTeams.find((b: any) => b.homeAway === 'away') ?? boxTeams[1];
    const desiredStats: [string, string, boolean][] = [
      ['possessionPct', 'Posesión de balón', true],
      ['totalShots', 'Tiros totales', false],
      ['shotsOnTarget', 'Tiros a puerta', false],
      ['wonCorners', 'Saques de esquina', false],
      ['foulsCommitted', 'Faltas cometidas', false],
      ['yellowCards', 'Tarjetas amarillas', false],
      ['redCards', 'Tarjetas rojas', false],
      ['accuratePasses', 'Pases completados', false],
    ];
    for (const [statName, label, isPct] of desiredStats) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const hs = homeTeamBox.statistics?.find((s: any) => s.name === statName);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const as = awayTeamBox.statistics?.find((s: any) => s.name === statName);
      if (hs || as) {
        let hn = parseFloat(String(hs?.displayValue ?? '0')) || 0;
        let an = parseFloat(String(as?.displayValue ?? '0')) || 0;
        let homeDisp = isPct ? `${hn}%` : hs?.displayValue ?? '0';
        let awayDisp = isPct ? `${an}%` : as?.displayValue ?? '0';
        if (statName === 'redCards') {
          if (suppressedHomeRedCount > 0) {
            hn = Math.max(0, hn - suppressedHomeRedCount);
            homeDisp = String(hn);
          }
          if (suppressedAwayRedCount > 0) {
            an = Math.max(0, an - suppressedAwayRedCount);
            awayDisp = String(an);
          }
        }
        stats.push({
          label,
          homeValue: homeDisp,
          awayValue: awayDisp,
          homeNumeric: hn,
          awayNumeric: an,
        });
      }
    }
  }

  // Lineups from rosters (FotMob-style confirmed formation & player badges)
  let lineups: Match['lineups'];
  if (Array.isArray(sum.rosters) && sum.rosters.length === 2) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const mapRoster = (r: any, tid: number, defaultColor: string): TeamLineup => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const getStatVal = (statsArr: any[], name: string): number => {
        if (!Array.isArray(statsArr)) return 0;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const found = statsArr.find((stItem: any) => stItem?.name === name);
        const val = typeof found?.value === 'number' ? found.value : Number(found?.value ?? 0);
        return Number.isFinite(val) ? val : 0;
      };

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const toPlayer = (p: any, idx: number): PlayerLineup => {
        const posAbbr = String(p.position?.abbreviation ?? 'M').toUpperCase();
        const pos: PlayerLineup['pos'] =
          posAbbr.startsWith('G')
            ? 'G'
            : posAbbr.startsWith('D') || posAbbr.endsWith('B') || posAbbr.startsWith('CD') || posAbbr.startsWith('WB')
              ? 'D'
              : posAbbr.startsWith('F') || posAbbr.startsWith('ST') || posAbbr.startsWith('CF') || posAbbr.endsWith('W')
                ? 'F'
                : 'M';
        const fp = Number(p.formationPlace);
        const pStats = Array.isArray(p.stats) ? p.stats : [];
        const fullName = p.athlete?.displayName ?? 'Jugador';
        const shortName = p.athlete?.shortName ?? fullName;
        const rawRed = getStatVal(pStats, 'redCards');
        const suppressPlayerRed =
          suppressedRedPlayerKeys.has(normalizePlayerKey(fullName)) ||
          isSuppressedRedCard(matchId, fullName, rawRed > 0);
        return {
          id: Number(p.athlete?.id) || idx + 1,
          number: Number(p.jersey) || 0,
          name: fullName,
          shortName,
          photo: toHttpsUrl(p.athlete?.headshot?.href),
          pos,
          positionAbbr: posAbbr,
          formationPlace: Number.isFinite(fp) && fp > 0 ? fp : undefined,
          subbedIn: Boolean(p.subbedIn),
          subbedOut: Boolean(p.subbedOut),
          goals: getStatVal(pStats, 'totalGoals'),
          assists: getStatVal(pStats, 'goalAssists'),
          yellowCards: getStatVal(pStats, 'yellowCards'),
          redCards: suppressPlayerRed ? 0 : rawRed,
          saves: getStatVal(pStats, 'saves'),
        };
      };
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const rosterArr = Array.isArray(r.roster) ? r.roster : [];
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const startXI = rosterArr
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .filter((p: any) => p.starter)
        .map(toPlayer)
        .sort((a: PlayerLineup, b: PlayerLineup) => (a.formationPlace ?? 99) - (b.formationPlace ?? 99));
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const substitutes = rosterArr.filter((p: any) => !p.starter).map(toPlayer);
      const coachName =
        typeof r.coach === 'string'
          ? r.coach
          : r.coach?.displayName ?? r.coach?.name ?? 'Cuerpo técnico';

      if (coachName && tid > 0 && r.team?.displayName) {
        recordDiscoveredCoach({
          name: String(coachName),
          teamId: tid,
          teamName: String(r.team.displayName),
          teamLogo: toHttpsUrl(r.team?.logo ?? r.team?.logos?.[0]?.href) ?? undefined,
          leagueName: cfg.name,
          country: cfg.country,
        });
      }

      return {
        teamId: tid,
        formation: String(r.formation ?? '4-3-3').trim() || '4-3-3',
        coach: coachName,
        confirmed: startXI.length === 11,
        status: startXI.length === 11 ? 'CONFIRMED' : 'PENDING',
        primaryColor: normalizeColor(r.uniform?.color, defaultColor),
        secondaryColor: normalizeColor(r.uniform?.alternateColor, '#0F172A'),
        startXI,
        substitutes,
      };
    };

    // Parse confirmed injuries / unavailable players when ESPN provides `sum.injuries`
    const unavailableByTeamId = new Map<number, UnavailablePlayer[]>();
    if (Array.isArray(sum.injuries)) {
      for (const teamBlock of sum.injuries) {
        const tid = Number(teamBlock?.team?.id);
        if (!Number.isInteger(tid) || tid <= 0) continue;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const rawInj: any[] = Array.isArray(teamBlock?.injuries) ? teamBlock.injuries : [];
        const parsed: UnavailablePlayer[] = [];
        for (const inj of rawInj) {
          const name = String(inj?.athlete?.displayName ?? inj?.athlete?.shortName ?? '').trim();
          if (!name) continue;
          const aid = Number(inj?.athlete?.id);
          const status = typeof inj?.status === 'string' && inj.status.trim() ? inj.status.trim() : null;
          const reason =
            typeof inj?.shortComment === 'string' && inj.shortComment.trim()
              ? inj.shortComment.trim()
              : typeof inj?.details?.type === 'string' && inj.details.type.trim()
                ? inj.details.type.trim()
                : typeof inj?.type?.description === 'string' && inj.type.description.trim()
                  ? inj.type.description.trim()
                  : null;
          parsed.push({
            id: Number.isInteger(aid) && aid > 0 ? aid : undefined,
            name,
            photo: toHttpsUrl(inj?.athlete?.headshot?.href),
            reason,
            status,
          });
        }
        if (parsed.length > 0) {
          unavailableByTeamId.set(tid, parsed);
        }
      }
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const hr = sum.rosters.find((r: any) => r.homeAway === 'home') ?? sum.rosters[0];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const ar = sum.rosters.find((r: any) => r.homeAway === 'away') ?? sum.rosters[1];
    if (hr && ar) {
      const homeMapped = mapRoster(hr, homeId, normalizeColor(homeComp.team?.color, '#0066ff'));
      const awayMapped = mapRoster(ar, awayId, normalizeColor(awayComp.team?.color, '#3b82f6'));
      if (unavailableByTeamId.has(homeId)) {
        homeMapped.unavailablePlayers = unavailableByTeamId.get(homeId);
      }
      if (unavailableByTeamId.has(awayId)) {
        awayMapped.unavailablePlayers = unavailableByTeamId.get(awayId);
      }
      if (
        homeMapped.startXI.length > 0 ||
        awayMapped.startXI.length > 0 ||
        homeMapped.substitutes.length > 0 ||
        awayMapped.substitutes.length > 0
      ) {
        lineups = {
          home: homeMapped,
          away: awayMapped,
        };
      }
    }
  }

  // Head-to-head matchups from sum.seasonseries
  const h2hMatches: Match[] = [];
  if (Array.isArray(sum.seasonseries) && sum.seasonseries.length > 0) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const h2hSeries = sum.seasonseries.find((s: any) => s.type === 'head-to-head') ?? sum.seasonseries[0];
    const seriesEvents = Array.isArray(h2hSeries?.events) ? h2hSeries.events : [];
    for (const ev of seriesEvents) {
      const hId = Number(ev?.id);
      if (!Number.isInteger(hId) || hId <= 0 || hId === matchId) continue;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const hc = ev.competitors?.find((c: any) => c.homeAway === 'home') ?? ev.competitors?.[0];
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const ac = ev.competitors?.find((c: any) => c.homeAway === 'away') ?? ev.competitors?.[1];
      if (!hc || !ac) continue;

      const hTeamId = Number(hc.team?.id) || homeId;
      const aTeamId = Number(ac.team?.id) || awayId;
      const dt = formatMadridDateAndTime(ev.date ?? new Date().toISOString());
      const evStatus = mapEspnStatus(ev.statusType ?? { state: ev.status });
      const compLabel = String(ev.competitionName ?? cfg.name).trim() || cfg.name;

      // Remember league slug if embedded in app link so opening H2H match detail works seamlessly
      const appLink = Array.isArray(ev.links)
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ? ev.links.find((l: any) => typeof l?.href === 'string' && l.href.includes('leagueAbbrev='))?.href
        : undefined;
      const abbrevMatch = typeof appLink === 'string' ? appLink.match(/leagueAbbrev=([^&]+)/i) : null;
      eventLeagueSlugMap.set(hId, abbrevMatch?.[1]?.toLowerCase() || cfg.slug);

      const hName = String(hc.team?.displayName ?? 'Local');
      const aName = String(ac.team?.displayName ?? 'Visitante');
      const hScoreVal = hc.score !== undefined && hc.score !== '' ? Number(hc.score) : null;
      const aScoreVal = ac.score !== undefined && ac.score !== '' ? Number(ac.score) : null;

      h2hMatches.push({
        id: hId,
        date: dt.date,
        kickoffIso: ev.date ?? new Date().toISOString(),
        kickoffTime: dt.time,
        round: compLabel,
        venue: '',
        city: '',
        referee: '',
        statusShort: evStatus.statusShort,
        statusLabel: evStatus.statusLabel,
        elapsed: evStatus.elapsed,
        elapsedExtra: evStatus.elapsedExtra,
        leagueId: cfg.id,
        leagueName: compLabel,
        leagueCountry: cfg.country,
        leagueLogo: sum.header?.league?.logos?.[0]?.href,
        homeTeam: {
          id: hTeamId,
          name: hName,
          shortCode: makeShortCode(hName, hc.team?.abbreviation),
          logo: hc.team?.logo ?? hc.team?.logos?.[0]?.href,
          primaryColor: hTeamId === homeId ? normalizeColor(homeComp.team?.color, '#10B981') : '#94A3B8',
          secondaryColor: '#0F172A',
          winner: typeof hc.winner === 'boolean' ? hc.winner : null,
        },
        awayTeam: {
          id: aTeamId,
          name: aName,
          shortCode: makeShortCode(aName, ac.team?.abbreviation),
          logo: ac.team?.logo ?? ac.team?.logos?.[0]?.href,
          primaryColor: aTeamId === awayId ? normalizeColor(awayComp.team?.color, '#3b82f6') : '#94A3B8',
          secondaryColor: '#0F172A',
          winner: typeof ac.winner === 'boolean' ? ac.winner : null,
        },
        homeScore: Number.isFinite(hScoreVal) ? hScoreVal : null,
        awayScore: Number.isFinite(aScoreVal) ? aScoreVal : null,
      });
    }
    h2hMatches.sort((a, b) => new Date(b.kickoffIso).getTime() - new Date(a.kickoffIso).getTime());
  }

  // Recent 5 games per team from sum.lastFiveGames
  let teamForm: Match['teamForm'];
  if (Array.isArray(sum.lastFiveGames) && sum.lastFiveGames.length > 0) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const mapFormList = (targetTeamId: number): TeamFormEntry[] => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const block = sum.lastFiveGames.find((b: any) => Number(b?.team?.id) === targetTeamId);
      const rawEvs = Array.isArray(block?.events) ? block.events : [];
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      return rawEvs.slice(0, 5).map((ev: any, idx: number): TeamFormEntry => {
        const opp = ev.opponent ?? {};
        const dt = formatMadridDateAndTime(ev.gameDate ?? new Date().toISOString());
        const resChar = String(ev.gameResult ?? 'D').toUpperCase();
        const result: 'W' | 'D' | 'L' = resChar === 'W' || resChar === 'L' ? resChar : 'D';
        const evId = Number(ev.id) || matchId * 100 + idx;
        if (Number(ev.id) > 0 && !eventLeagueSlugMap.has(Number(ev.id))) {
          eventLeagueSlugMap.set(Number(ev.id), cfg.slug);
        }
        const oppName = String(opp.displayName ?? 'Rival');
        return {
          id: evId,
          date: dt.date,
          competitionName: String(ev.leagueName ?? ev.competitionName ?? cfg.name),
          isHome: ev.atVs !== '@',
          opponentId: Number(opp.id) || 0,
          opponentName: oppName,
          opponentShortCode: makeShortCode(oppName, opp.abbreviation),
          opponentLogo: ev.opponentLogo ?? opp.logo ?? opp.logos?.[0]?.href,
          score: String(ev.score ?? `${ev.homeTeamScore ?? 0}-${ev.awayTeamScore ?? 0}`),
          result,
        };
      });
    };

    const homeForm = mapFormList(homeId);
    const awayForm = mapFormList(awayId);
    if (homeForm.length > 0 || awayForm.length > 0) {
      teamForm = { home: homeForm, away: awayForm };
    }
  }

  return {
    id: matchId,
    date,
    kickoffIso: comp.date ?? new Date().toISOString(),
    kickoffTime: time,
    round: sum.header?.season?.name ?? cfg.name,
    venue: sum.gameInfo?.venue?.fullName ?? 'Estadio por confirmar',
    city: sum.gameInfo?.venue?.address?.city ?? '',
    referee: sum.gameInfo?.officials?.[0]?.displayName ?? 'Por designar',
    statusShort: st.statusShort,
    statusLabel: st.statusLabel,
    elapsed: st.elapsed,
    elapsedExtra: st.elapsedExtra,
    clockUpdatedAt: new Date().toISOString(),
    leagueId: cfg.id,
    leagueName: cfg.name,
    leagueCountry: cfg.country,
    leagueLogo: sum.header?.league?.logos?.[0]?.href,
    homeTeam: {
      id: homeId,
      name: homeComp.team?.displayName ?? 'Local',
      shortCode: makeShortCode(homeComp.team?.displayName ?? 'LOC', homeComp.team?.abbreviation),
      logo: homeComp.team?.logos?.[0]?.href ?? homeComp.team?.logo,
      primaryColor: normalizeColor(homeComp.team?.color, '#10B981'),
      secondaryColor: normalizeColor(homeComp.team?.alternateColor, '#0F172A'),
      winner: typeof homeComp.winner === 'boolean' ? homeComp.winner : null,
    },
    awayTeam: {
      id: awayId,
      name: awayComp.team?.displayName ?? 'Visitante',
      shortCode: makeShortCode(awayComp.team?.displayName ?? 'VIS', awayComp.team?.abbreviation),
      logo: awayComp.team?.logos?.[0]?.href ?? awayComp.team?.logo,
      primaryColor: normalizeColor(awayComp.team?.color, '#94A3B8'),
      secondaryColor: normalizeColor(awayComp.team?.alternateColor, '#0F172A'),
      winner: typeof awayComp.winner === 'boolean' ? awayComp.winner : null,
    },
    homeScore: isStarted && homeComp.score !== undefined ? Number(homeComp.score) : null,
    awayScore: isStarted && awayComp.score !== undefined ? Number(awayComp.score) : null,
    events,
    stats,
    lineups,
    h2hMatches,
    teamForm,
  };
}

let cachedWorldCountries: { expiresAt: number; data: WorldCountry[] } | null = null;

function inferFallbackContinent(englishName: string): {
  continent: WorldCountry['continent'];
  confederation: WorldCountry['confederation'];
} {
  if (/island|samoa|tahiti|tonga|fiji|vanuatu|zealand|caledonia|papua/i.test(englishName)) {
    return { continent: 'Oceanía', confederation: 'OFC' };
  }
  return { continent: 'Europa', confederation: 'UEFA' };
}

export async function getEspnWorldCountries(): Promise<WorldCountry[]> {
  if (cachedWorldCountries && Date.now() < cachedWorldCountries.expiresAt) {
    return cachedWorldCountries.data;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [friendlyRes, worldCupRes] = await Promise.all([
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    fetchJsonWithTimeout<any>(`${ESPN_SITE_BASE}/fifa.friendly/teams?limit=300`, 8000),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    fetchJsonWithTimeout<any>(`${ESPN_SITE_BASE}/fifa.world/teams?limit=100`, 5000).catch(() => null),
  ]);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const wcTeams: any[] = worldCupRes?.sports?.[0]?.leagues?.[0]?.teams ?? [];
  const wcIds = new Set<number>(wcTeams.map((entry) => Number(entry?.team?.id)).filter((id) => id > 0));

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rawTeams: any[] = friendlyRes?.sports?.[0]?.leagues?.[0]?.teams ?? [];
  const byId = new Map<number, WorldCountry>();

  for (const entry of rawTeams) {
    const t = entry?.team;
    const tid = Number(t?.id);
    if (!Number.isInteger(tid) || tid <= 0) continue;

    const englishName = String(t.displayName ?? t.name ?? '').trim();
    if (!englishName) continue;

    teamLeagueSlugMap.set(tid, 'fifa.friendly');
    const meta = WORLD_COUNTRY_META[englishName];
    const fallbackRegion = inferFallbackContinent(englishName);

    byId.set(tid, {
      id: tid,
      name: meta?.es ?? englishName,
      englishName,
      shortCode: makeShortCode(meta?.es ?? englishName, t.abbreviation),
      continent: meta?.continent ?? fallbackRegion.continent,
      confederation: meta?.confederation ?? fallbackRegion.confederation,
      logo: t.logos?.[0]?.href,
      primaryColor: normalizeColor(t.color, '#10B981'),
      domesticLeagueId: meta?.domesticLeagueId,
      domesticLeagueName: meta?.domesticLeagueName,
      inWorldCup: wcIds.has(tid),
    });
  }

  // Ensure any World Cup team missing from friendlies is also included
  for (const entry of wcTeams) {
    const t = entry?.team;
    const tid = Number(t?.id);
    if (!Number.isInteger(tid) || tid <= 0 || byId.has(tid)) continue;
    const englishName = String(t.displayName ?? t.name ?? '').trim();
    if (!englishName) continue;
    teamLeagueSlugMap.set(tid, 'fifa.world');
    const meta = WORLD_COUNTRY_META[englishName];
    const fallbackRegion = inferFallbackContinent(englishName);
    byId.set(tid, {
      id: tid,
      name: meta?.es ?? englishName,
      englishName,
      shortCode: makeShortCode(meta?.es ?? englishName, t.abbreviation),
      continent: meta?.continent ?? fallbackRegion.continent,
      confederation: meta?.confederation ?? fallbackRegion.confederation,
      logo: t.logos?.[0]?.href,
      primaryColor: normalizeColor(t.color, '#10B981'),
      domesticLeagueId: meta?.domesticLeagueId,
      domesticLeagueName: meta?.domesticLeagueName,
      inWorldCup: true,
    });
  }

  const countries = Array.from(byId.values()).sort((a, b) =>
    a.name.localeCompare(b.name, 'es'),
  );

  if (countries.length > 0) {
    cachedWorldCountries = {
      expiresAt: Date.now() + 3_600_000,
      data: countries,
    };
  }

  return countries;
}

export async function getEspnTeamDetail(teamId: number): Promise<TeamDetailPayload | null> {
  const knownSlug = teamLeagueSlugMap.get(teamId);
  const candidates = knownSlug
    ? [knownSlug, 'fifa.friendly', 'fifa.world', 'uefa.nations', 'esp.1', 'eng.1', 'ger.1', 'ita.1', 'fra.1', 'uefa.champions']
    : ['esp.1', 'eng.1', 'ger.1', 'ita.1', 'fra.1', 'uefa.champions', 'fifa.friendly', 'fifa.world', 'uefa.nations', 'ned.1', 'por.1', 'usa.1', 'mex.1', 'bra.1', 'arg.1'];

  const uniqueSlugs = Array.from(new Set(candidates));

  for (const slug of uniqueSlugs) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const [teamRes, schedRes, rosterRes] = await Promise.all([
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        fetchJsonWithTimeout<any>(`${ESPN_SITE_BASE}/${slug}/teams/${teamId}`, 4500),
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        fetchJsonWithTimeout<any>(`${ESPN_SITE_BASE}/${slug}/teams/${teamId}/schedule`, 4500).catch(() => null),
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        fetchJsonWithTimeout<any>(`${ESPN_SITE_BASE}/${slug}/teams/${teamId}/roster`, 4000).catch(() => null),
      ]);

      if (teamRes?.team?.id) {
        const isNationalSlug = slug === 'fifa.friendly' || slug === 'fifa.world' || slug === 'uefa.nations';
        const knownCfg = ESPN_LEAGUES.find((l) => l.slug === slug);
        const t = teamRes.team;
        const rawEnglishName = String(t.displayName ?? 'Equipo');
        const countryMeta = WORLD_COUNTRY_META[rawEnglishName];
        const cfg: EspnLeagueConfig = knownCfg ?? {
          id: 1,
          slug,
          name: slug === 'fifa.friendly' ? 'Selecciones FIFA' : 'Fútbol Internacional',
          shortName: 'FIFA',
          country: countryMeta?.es ?? 'Mundial',
          countryCode: t.abbreviation || 'INT',
          category: 'national-teams',
          standingsAvailable: true,
        };
        teamLeagueSlugMap.set(teamId, slug);

        const displayName = isNationalSlug && countryMeta ? countryMeta.es : rawEnglishName;
        const rosterCoachObj = Array.isArray(rosterRes?.coach) ? rosterRes.coach[0] : rosterRes?.coach;
        const extractedCoach = rosterCoachObj
          ? `${rosterCoachObj.firstName ?? ''} ${rosterCoachObj.lastName ?? ''}`.trim() ||
            String(rosterCoachObj.displayName ?? rosterCoachObj.name ?? '').trim()
          : '';
        const resolvedCoach =
          extractedCoach || (isNationalSlug ? 'Seleccionador nacional' : 'Cuerpo técnico');

        if (extractedCoach) {
          recordDiscoveredCoach({
            name: extractedCoach,
            teamId: Number(t.id),
            teamName: displayName,
            teamLogo: t.logos?.[0]?.href,
            leagueName: cfg.name,
            country: isNationalSlug ? (countryMeta?.es ?? 'Selección FIFA') : cfg.country,
          });
        }

        const summary: TeamSummary = {
          id: Number(t.id),
          name: displayName,
          shortCode: makeShortCode(displayName, t.abbreviation),
          country: isNationalSlug ? (countryMeta ? `${countryMeta.continent} · ${countryMeta.confederation}` : 'Selección FIFA') : cfg.country,
          logo: t.logos?.[0]?.href,
          primaryColor: normalizeColor(t.color, '#10B981'),
          secondaryColor: normalizeColor(t.alternateColor, '#0F172A'),
          venue: t.venue?.fullName ?? (isNationalSlug ? `Estadio nacional de ${displayName}` : 'Estadio principal'),
          city: t.venue?.address?.city ?? '',
          coach: resolvedCoach,
          founded: 1900,
          leagueId: cfg.id,
          leagueName: cfg.name,
        };

        const rawEvents = schedRes?.events ?? [];
        const mappedMatches: Match[] = rawEvents.map(
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (ev: any) => mapEspnEventToMatch(ev, isNationalSlug ? resolveWorldLeagueConfig(ev) : cfg),
        );

        const leagueDetail = await getEspnLeagueDetail(cfg.id).catch(() => null);
        const standings = leagueDetail?.standings ?? [];
        const row = standings.find((r) => r.teamId === teamId);

        const recentMatches = mappedMatches
          .filter((m) => m.statusShort !== 'NS')
          .slice(-8)
          .reverse();
        const upcomingMatches = mappedMatches
          .filter((m) => m.statusShort === 'NS')
          .slice(0, 8);

        return {
          team: summary,
          currentRank: row?.rank ?? null,
          points: row?.points ?? null,
          form: row?.form ?? '',
          seasonStats: {
            played: row?.played ?? recentMatches.length,
            wins: row?.win ?? 0,
            draws: row?.draw ?? 0,
            losses: row?.loss ?? 0,
            goalsFor: row?.goalsFor ?? 0,
            goalsAgainst: row?.goalsAgainst ?? 0,
            cleanSheets: null,
            avgPossession: null,
            shotsPerGame: null,
            passAccuracy: null,
          },
          recentMatches,
          upcomingMatches,
          squad: [],
          standingsContext: standings,
        };
      }
    } catch {
      // try next slug
    }
  }
  return null;
}

let cachedAllTeams: { expiresAt: number; data: TeamSummary[] } | null = null;
let allTeamsInFlight: Promise<TeamSummary[]> | null = null;

export async function getEspnAllTeams(): Promise<TeamSummary[]> {
  if (cachedAllTeams && Date.now() < cachedAllTeams.expiresAt) {
    return cachedAllTeams.data;
  }
  if (allTeamsInFlight) {
    return allTeamsInFlight;
  }

  allTeamsInFlight = (async () => {
    try {
      // Prioritize domestic leagues before continental cups so each club keeps its domestic league badge
      const orderedLeagues = [
        ...ESPN_LEAGUES.filter((l) => l.category === 'top-leagues' || l.category === 'cups'),
        ...ESPN_LEAGUES.filter((l) => l.category === 'european'),
      ];

      const fetchLeagueTeams = async (cfg: EspnLeagueConfig): Promise<TeamSummary[]> => {
        for (let attempt = 0; attempt < 2; attempt++) {
          try {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const res = await fetchJsonWithTimeout<any>(`${ESPN_SITE_BASE}/${cfg.slug}/teams?limit=200`, 10000);
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const rawTeams: any[] = res?.sports?.[0]?.leagues?.[0]?.teams ?? [];
            return rawTeams
              .map((entry): TeamSummary | null => {
                const t = entry?.team;
                const tid = Number(t?.id);
                if (!Number.isInteger(tid) || tid <= 0) return null;
                if (!teamLeagueSlugMap.has(tid) || cfg.category === 'top-leagues' || cfg.category === 'cups') {
                  teamLeagueSlugMap.set(tid, cfg.slug);
                }
                const displayName = String(t.displayName ?? t.name ?? 'Equipo').trim();
                const isMoroccoCaf = cfg.slug === 'caf.champions' && MOROCCO_CLUB_REGEX.test(displayName);
                return {
                  id: tid,
                  name: displayName,
                  shortCode: makeShortCode(displayName, t.abbreviation),
                  country: isMoroccoCaf ? 'Marruecos' : cfg.country,
                  logo: t.logos?.[0]?.href ?? t.logo,
                  primaryColor: normalizeColor(t.color, '#10B981'),
                  secondaryColor: normalizeColor(t.alternateColor, '#0F172A'),
                  venue: t.venue?.fullName ?? '',
                  city: t.venue?.address?.city ?? '',
                  coach: '',
                  founded: 1900,
                  leagueId: isMoroccoCaf ? 200 : cfg.id,
                  leagueName: isMoroccoCaf ? 'Botola Pro Inwi' : cfg.name,
                };
              })
              .filter((x): x is TeamSummary => x !== null);
          } catch {
            if (attempt === 1) return [] as TeamSummary[];
          }
        }
        return [] as TeamSummary[];
      };

      const worldCountriesPromise = getEspnWorldCountries().catch(() => [] as WorldCountry[]);
      const todayMatchesPromise = getEspnFixtures({}).catch(() => [] as Match[]);

      const leagueTeamBatches: TeamSummary[][] = [];
      const BATCH_SIZE = 8;
      for (let i = 0; i < orderedLeagues.length; i += BATCH_SIZE) {
        const chunk = orderedLeagues.slice(i, i + BATCH_SIZE);
        const chunkResults = await Promise.all(chunk.map(fetchLeagueTeams));
        leagueTeamBatches.push(...chunkResults);
      }

      const [worldCountriesRes, todayMatchesRes] = await Promise.all([
        worldCountriesPromise,
        todayMatchesPromise,
      ]);

      const allTeamsMap = new Map<number, TeamSummary>();

      for (const batch of leagueTeamBatches) {
        for (const team of batch) {
          const existing = allTeamsMap.get(team.id);
          if (!existing) {
            allTeamsMap.set(team.id, team);
          } else if (!existing.logo && team.logo) {
            allTeamsMap.set(team.id, { ...existing, logo: team.logo });
          }
        }
      }

      // Include all 198 world national teams / countries with their logos
      for (const c of worldCountriesRes) {
        const existing = allTeamsMap.get(c.id);
        const countrySummary: TeamSummary = {
          id: c.id,
          name: c.name,
          shortCode: c.shortCode,
          country: `${c.continent} · ${c.confederation}`,
          logo: c.logo,
          primaryColor: c.primaryColor,
          secondaryColor: '#0F172A',
          venue: '',
          city: '',
          coach: '',
          founded: 1900,
          leagueId: 1,
          leagueName: `Selecciones FIFA · ${c.confederation}`,
        };
        if (!existing) {
          allTeamsMap.set(c.id, countrySummary);
        } else if (!existing.logo && c.logo) {
          allTeamsMap.set(c.id, { ...existing, logo: c.logo });
        }
      }

      // Include any extra club teams appearing in today's worldwide scoreboard
      for (const m of todayMatchesRes) {
        const pairs = [m.homeTeam, m.awayTeam];
        for (const tm of pairs) {
          if (!tm.id) continue;
          const existing = allTeamsMap.get(tm.id);
          if (!existing) {
            allTeamsMap.set(tm.id, {
              id: tm.id,
              name: tm.name,
              shortCode: tm.shortCode,
              country: m.leagueCountry,
              logo: tm.logo,
              primaryColor: tm.primaryColor,
              secondaryColor: tm.secondaryColor,
              venue: m.venue,
              city: m.city,
              coach: '',
              founded: 1900,
              leagueId: m.leagueId,
              leagueName: m.leagueName,
            });
          } else if (!existing.logo && tm.logo) {
            allTeamsMap.set(tm.id, { ...existing, logo: tm.logo });
          }
        }
      }

      const result = Array.from(allTeamsMap.values()).sort((a, b) =>
        a.name.localeCompare(b.name, 'es'),
      );

      if (result.length > 0) {
        cachedAllTeams = {
          expiresAt: Date.now() + 3_600_000,
          data: result,
        };
      }

      return result;
    } finally {
      allTeamsInFlight = null;
    }
  })();

  return allTeamsInFlight;
}

export async function searchEspn(query: string): Promise<SearchResultsPayload> {
  const q = query.trim().toLowerCase();
  const leagues = getEspnLeaguesList().filter(
    (l) => !q || l.name.toLowerCase().includes(q) || l.country.toLowerCase().includes(q),
  );

  const [matchesRes, allTeams] = await Promise.all([
    getEspnFixtures({}).catch(() => [] as Match[]),
    getEspnAllTeams().catch(() => [] as TeamSummary[]),
  ]);

  const teams = q
    ? allTeams.filter(
        (t) =>
          t.name.toLowerCase().includes(q) ||
          t.shortCode.toLowerCase().includes(q) ||
          t.leagueName.toLowerCase().includes(q) ||
          t.country.toLowerCase().includes(q),
      )
    : allTeams.slice(0, 12);

  const matches = q
    ? matchesRes.filter(
        (m) =>
          m.homeTeam.name.toLowerCase().includes(q) ||
          m.awayTeam.name.toLowerCase().includes(q) ||
          m.leagueName.toLowerCase().includes(q),
      )
    : matchesRes.slice(0, 8);

  const coachByTeam = new Map<number, CoachSearchItem>();
  for (const c of getDiscoveredCoaches()) {
    coachByTeam.set(c.teamId, c);
  }
  for (const t of allTeams) {
    if (t.coach && !GENERIC_COACH_LABELS.has(t.coach.toLowerCase()) && !coachByTeam.has(t.id)) {
      coachByTeam.set(t.id, {
        name: t.coach,
        teamId: t.id,
        teamName: t.name,
        teamLogo: t.logo,
        leagueName: t.leagueName,
        country: t.country,
      });
    }
  }
  const allCoaches = Array.from(coachByTeam.values());
  const coaches = q
    ? allCoaches.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.teamName.toLowerCase().includes(q) ||
          c.leagueName.toLowerCase().includes(q),
      )
    : allCoaches.slice(0, 8);

  return {
    teams: teams.slice(0, 18),
    leagues: leagues.slice(0, 12),
    matches: matches.slice(0, 10),
    coaches: coaches.slice(0, 10),
  };
}

let cachedNews: { expiresAt: number; data: NewsArticleItem[] } | null = null;

function classifyEspnNewsCategory(feedCategory: string, title: string, summary: string): string {
  const hay = `${title} ${summary}`.toLowerCase();
  if (
    feedCategory === 'Fútbol femenino' ||
    /\b(femenino|femenina|women|womens|women's|liga f|wsl|nwsl|uwcl|bonmati|bonmatí|putellas|hermoso|batlle)\b/i.test(hay)
  ) {
    return 'Fútbol femenino';
  }
  if (
    /\b(marruecos|morocco|maroc|hakimi|achraf|brahim diaz|brahim díaz|regragui|ziyech|bounou|bono|en-nesyri|mazraoui|amrabat|ez abde|botola|raja casablanca|wydad|atlas lions|leones del atlas)\b/i.test(hay)
  ) {
    return 'Marruecos';
  }
  if (
    /\b(comunicado|parte médico|parte medico|official statement|disciplinary|sanción|sancion|suspended|suspension|fifa statement|uefa statement|announcement|anuncio oficial)\b/i.test(hay)
  ) {
    return 'Comunicados oficiales';
  }
  if (
    /\b(mercado|transfer window|rumor|rumour|rumours|cláusula|clausula|oferta|cesión|loan|renovación|renewal|contrato|contract|free agent|agente libre|target|interest)\b/i.test(hay)
  ) {
    return 'Mercado de transferencias';
  }
  if (
    /\b(fichaje|fichajes|signed|signs|signing|joins|joined|traspaso|transfer|transfers|deal agreed|ficha por)\b/i.test(hay)
  ) {
    return 'Últimos fichajes';
  }
  if (
    feedCategory === 'Selecciones' ||
    /\b(selección|seleccion|national team|mundial|world cup|eurocopa|euro 20|copa américa|copa america|afcon|nations league|fifa|spain|argentina|brazil|france|england|portugal|germany)\b/i.test(hay)
  ) {
    return 'Selecciones';
  }
  if (
    feedCategory === 'Clubes' ||
    /\b(real madrid|barcelona|atlético|atletico|manchester|liverpool|arsenal|chelsea|tottenham|bayern|dortmund|psg|inter|milan|juventus|napoli|laliga|premier league|champions league|serie a|bundesliga|ligue 1)\b/i.test(hay)
  ) {
    return 'Clubes';
  }
  return feedCategory || 'Internacional';
}

export async function getEspnNews(): Promise<NewsArticleItem[]> {
  if (cachedNews && Date.now() < cachedNews.expiresAt) {
    return cachedNews.data;
  }

  const feeds = [
    { url: `${ESPN_SITE_BASE}/esp.1/news?limit=10`, category: 'Clubes' },
    { url: `${ESPN_SITE_BASE}/eng.1/news?limit=8`, category: 'Clubes' },
    { url: `${ESPN_SITE_BASE}/uefa.champions/news?limit=8`, category: 'Clubes' },
    { url: `${ESPN_SITE_BASE}/ita.1/news?limit=6`, category: 'Clubes' },
    { url: `${ESPN_SITE_BASE}/fifa.world/news?limit=8`, category: 'Selecciones' },
    { url: `${ESPN_SITE_BASE}/caf.nations/news?limit=6`, category: 'Selecciones' },
    { url: `${ESPN_SITE_BASE}/esp.w.1/news?limit=6`, category: 'Fútbol femenino' },
    { url: `${ESPN_SITE_BASE}/eng.w.1/news?limit=6`, category: 'Fútbol femenino' },
    { url: `${ESPN_SITE_BASE}/usa.nwsl/news?limit=6`, category: 'Fútbol femenino' },
    { url: `${ESPN_SITE_BASE}/uefa.wchampions/news?limit=6`, category: 'Fútbol femenino' },
    { url: `${ESPN_SITE_BASE}/all/news?limit=24`, category: 'Internacional' },
  ];

  const settled = await Promise.allSettled(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    feeds.map((f) => fetchJsonWithTimeout<any>(f.url, 8000)),
  );

  const seen = new Set<string>();
  const items: NewsArticleItem[] = [];

  settled.forEach((res, idx) => {
    if (res.status !== 'fulfilled') return;
    const feedCat = feeds[idx]?.category ?? 'Internacional';
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const articles: any[] = Array.isArray(res.value?.articles) ? res.value.articles : [];
    for (const art of articles) {
      const title = String(art?.headline ?? '').trim();
      if (!title) continue;
      const dedupeKey = title.toLowerCase();
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      const id = String(art?.dataSourceIdentifier ?? art?.id ?? items.length + 1);
      const summary = String(art?.description ?? '').trim() || 'Actualidad futbolística internacional.';
      const imageUrl = Array.isArray(art?.images) && art.images[0]?.url ? String(art.images[0].url) : undefined;
      const externalUrl = art?.links?.web?.href ? String(art.links.web.href) : undefined;
      const publishedAt = String(art?.published ?? art?.lastModified ?? new Date().toISOString());
      const category = classifyEspnNewsCategory(feedCat, title, summary);

      items.push({
        id: `espn-${id}`,
        title,
        summary,
        category,
        imageUrl,
        externalUrl,
        publishedAt,
        sourceName: 'ESPN Fútbol',
        isEditorial: false,
      });
    }
  });

  items.sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());

  if (items.length > 0) {
    cachedNews = { expiresAt: Date.now() + 300_000, data: items.slice(0, 48) };
  }
  return items.slice(0, 48);
}

let cachedGlobalStats: { expiresAt: number; data: GlobalStatsPayload } | null = null;

export async function getEspnGlobalStatsAndPlayers(): Promise<GlobalStatsPayload> {
  if (cachedGlobalStats && Date.now() < cachedGlobalStats.expiresAt) {
    return cachedGlobalStats.data;
  }

  const featuredLeagueIds = [140, 39, 2, 135, 78, 61, 94, 88, 71, 253];
  const currentSeason = new Date().getFullYear();
  const [leagueDetailsSettled, todayMatches, coreSeasonSettled] = await Promise.all([
    Promise.allSettled(featuredLeagueIds.slice(0, 8).map((lid) => getEspnLeagueDetail(lid))),
    getEspnFixtures({}).catch(() => [] as Match[]),
    Promise.allSettled(
      featuredLeagueIds
        .map((id) => ESPN_LEAGUES.find((l) => l.id === id))
        .filter((cfg): cfg is EspnLeagueConfig => Boolean(cfg))
        .map((cfg) => fetchEspnLeagueSeasonEntries(cfg, currentSeason)),
    ),
  ]);

  const playerAgg = new Map<
    string,
    {
      name: string;
      teamId: number;
      teamName: string;
      teamLogo?: string;
      leagueId: number;
      leagueName: string;
      goals: number;
      assists: number;
      yellowCards: number;
      redCards: number;
      appearances: number;
      matchIds: Set<number>;
    }
  >();

  const bestAttackTeams: Array<StandingRow & { leagueId: number; leagueName: string }> = [];
  const bestDefenseTeams: Array<StandingRow & { leagueId: number; leagueName: string }> = [];
  const topPointsTeams: Array<StandingRow & { leagueId: number; leagueName: string }> = [];

  const ensurePlayer = (
    name: string,
    teamId: number,
    teamName: string,
    teamLogo: string | undefined,
    leagueId: number,
    leagueName: string,
  ) => {
    const clean = name.trim();
    if (!clean || clean === 'Jugador') return null;
    const key = `${clean.toLowerCase()}::${teamId}::${leagueId}`;
    let p = playerAgg.get(key);
    if (!p) {
      p = {
        name: clean,
        teamId,
        teamName,
        teamLogo,
        leagueId,
        leagueName,
        goals: 0,
        assists: 0,
        yellowCards: 0,
        redCards: 0,
        appearances: 0,
        matchIds: new Set<number>(),
      };
      playerAgg.set(key, p);
    }
    return p;
  };

  for (const res of coreSeasonSettled) {
    if (res.status !== 'fulfilled') continue;
    for (const entry of res.value) {
      const p = ensurePlayer(
        entry.name,
        entry.teamId,
        entry.teamName,
        entry.teamLogo ?? undefined,
        entry.leagueId,
        entry.leagueName,
      );
      if (!p) continue;
      p.goals = Math.max(p.goals, entry.goals ?? 0);
      p.assists = Math.max(p.assists, entry.assists ?? 0);
      p.yellowCards = Math.max(p.yellowCards, entry.yellowCards ?? 0);
      p.redCards = Math.max(p.redCards, (entry.redCards ?? 0) + (entry.yellowRedCards ?? 0));
      p.appearances = Math.max(p.appearances, entry.appearances ?? 0);
    }
  }

  for (const res of leagueDetailsSettled) {
    if (res.status !== 'fulfilled' || !res.value) continue;
    const detail = res.value;
    const lid = detail.league.id;
    const lname = detail.league.shortName || detail.league.name;

    for (const row of detail.standings) {
      const enriched = { ...row, leagueId: lid, leagueName: lname };
      if (row.played >= 3) {
        bestAttackTeams.push(enriched);
        bestDefenseTeams.push(enriched);
        topPointsTeams.push(enriched);
      }
    }

    for (const ts of detail.topScorers) {
      const p = ensurePlayer(ts.player, ts.teamId, ts.teamName, ts.teamLogo, lid, lname);
      if (p) {
        p.goals = Math.max(p.goals, ts.goals);
        p.assists = Math.max(p.assists, ts.assists);
        p.appearances = Math.max(p.appearances, ts.appearances);
      }
    }

    for (const ta of detail.topAssists ?? []) {
      const p = ensurePlayer(ta.player, ta.teamId, ta.teamName, ta.teamLogo, lid, lname);
      if (p) {
        p.assists = Math.max(p.assists, ta.assists);
        p.goals = Math.max(p.goals, ta.goals);
        p.appearances = Math.max(p.appearances, ta.appearances);
      }
    }
  }

  const allPlayers: LeaderboardPlayerItem[] = Array.from(playerAgg.entries()).map(([key, p], idx) => ({
    id: `${key}-${idx}`,
    rank: 0,
    name: p.name,
    teamId: p.teamId,
    teamName: p.teamName,
    teamLogo: p.teamLogo,
    leagueId: p.leagueId,
    leagueName: p.leagueName,
    goals: p.goals,
    assists: p.assists,
    yellowCards: p.yellowCards,
    redCards: p.redCards,
    appearances: Math.max(p.appearances, p.matchIds.size, p.goals > 0 || p.assists > 0 ? 1 : 0),
  }));

  const topScorers = allPlayers
    .filter((p) => p.goals > 0)
    .sort((a, b) => b.goals - a.goals || b.assists - a.assists)
    .slice(0, 60)
    .map((p, idx) => ({ ...p, rank: idx + 1 }));

  const topAssists = allPlayers
    .filter((p) => p.assists > 0)
    .sort((a, b) => b.assists - a.assists || b.goals - a.goals)
    .slice(0, 60)
    .map((p, idx) => ({ ...p, rank: idx + 1 }));

  const mostBooked = allPlayers
    .filter((p) => p.yellowCards > 0 || p.redCards > 0)
    .sort((a, b) => b.redCards * 3 + b.yellowCards - (a.redCards * 3 + a.yellowCards))
    .slice(0, 50)
    .map((p, idx) => ({ ...p, rank: idx + 1 }));

  bestAttackTeams.sort((a, b) => b.goalsFor - a.goalsFor || b.goalDiff - a.goalDiff);
  bestDefenseTeams.sort((a, b) => a.goalsAgainst / Math.max(1, a.played) - b.goalsAgainst / Math.max(1, a.played));
  topPointsTeams.sort((a, b) => b.points - a.points || b.goalDiff - a.goalDiff);

  const liveStatuses = new Set(['LIVE', '1H', 'HT', '2H', 'ET', 'P']);
  const leagueCoverage: LeagueCoverageStatus[] = ESPN_LEAGUES.map((cfg) => {
    const matchesInLeague = todayMatches.filter((m) => m.leagueId === cfg.id);
    const liveInLeague = matchesInLeague.filter((m) => liveStatuses.has(m.statusShort));
    return {
      leagueId: cfg.id,
      leagueName: cfg.name,
      country: cfg.country,
      countryCode: cfg.countryCode,
      category: cfg.category,
      totalMatchesToday: matchesInLeague.length,
      liveMatchesNow: liveInLeague.length,
      supportsLiveScores: true,
      supportsStandings: cfg.standingsAvailable,
    };
  });

  const payload: GlobalStatsPayload = {
    topScorers,
    topAssists,
    mostBooked,
    bestAttackTeams: bestAttackTeams.slice(0, 12),
    bestDefenseTeams: bestDefenseTeams.slice(0, 12),
    topPointsTeams: topPointsTeams.slice(0, 12),
    leagueCoverage,
  };

  cachedGlobalStats = { expiresAt: Date.now() + 180_000, data: payload };
  return payload;
}

const cachedEspnLeagueStats = new Map<
  string,
  { expiresAt: number; entries: WorldStatPlayerEntry[] }
>();
const inFlightEspnLeagueStats = new Map<string, Promise<WorldStatPlayerEntry[]>>();

async function fetchJsonWithRetry<T>(url: string, timeoutMs = 8000): Promise<T | null> {
  try {
    return await fetchJsonWithTimeout<T>(url, timeoutMs);
  } catch {
    await new Promise((r) => setTimeout(r, 180));
    try {
      return await fetchJsonWithTimeout<T>(url, timeoutMs);
    } catch {
      return null;
    }
  }
}

function toHttpsUrl(raw?: string): string | null {
  if (!raw || typeof raw !== 'string') return null;
  return raw.replace(/^http:\/\//i, 'https://');
}

function statNumOrNull(val: unknown): number | null {
  if (typeof val === 'number' && Number.isFinite(val)) return Math.round(val);
  return null;
}

const POSITION_ES_MAP: Record<string, string> = {
  Forward: 'Delantero',
  Midfielder: 'Centrocampista',
  Defender: 'Defensa',
  Goalkeeper: 'Portero',
  Attacker: 'Delantero',
};

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;
  async function run() {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await worker(items[idx]);
    }
  }
  const workers = Array.from({ length: Math.min(limit, Math.max(1, items.length)) }, () => run());
  await Promise.all(workers);
  return results;
}

async function fetchEspnLeagueSeasonEntries(
  cfg: EspnLeagueConfig,
  season: number,
): Promise<WorldStatPlayerEntry[]> {
  const key = `${cfg.slug}:${season}`;
  const cached = cachedEspnLeagueStats.get(key);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.entries;
  }

  const existingPromise = inFlightEspnLeagueStats.get(key);
  if (existingPromise) {
    return existingPromise;
  }

  const promise = (async (): Promise<WorldStatPlayerEntry[]> => {
    try {
      return await loadEspnLeagueSeasonEntriesUncached(cfg, season, key);
    } finally {
      inFlightEspnLeagueStats.delete(key);
    }
  })();

  inFlightEspnLeagueStats.set(key, promise);
  return promise;
}

async function loadEspnLeagueSeasonEntriesUncached(
  cfg: EspnLeagueConfig,
  season: number,
  key: string,
): Promise<WorldStatPlayerEntry[]> {

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let leadersJson: any = null;
  for (const typeId of [1, 0]) {
    try {
      leadersJson = await fetchJsonWithTimeout<unknown>(
        `https://sports.core.api.espn.com/v2/sports/soccer/leagues/${encodeURIComponent(cfg.slug)}/seasons/${season}/types/${typeId}/leaders?lang=en&region=us`,
        8500,
      );
      if (leadersJson?.categories?.length) break;
    } catch {
      // try next typeId
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const categories: any[] = Array.isArray(leadersJson?.categories) ? leadersJson.categories : [];
  if (categories.length === 0) {
    cachedEspnLeagueStats.set(key, { expiresAt: Date.now() + 300_000, entries: [] });
    return [];
  }

  const targetCategoryNames = [
    'goalsLeaders',
    'assistsLeaders',
    'yellowCards',
    'redCards',
    'foulsCommitted',
    'foulsSuffered',
  ];

  interface AthleteRefTask {
    athleteId: string;
    athleteUrl: string;
    teamUrl: string | null;
    statsUrl: string | null;
    categoryHints: {
      appearances?: number;
      goals?: number;
      assists?: number;
      yellowCards?: number;
      redCards?: number;
      foulsCommitted?: number;
      foulsDrawn?: number;
    };
  }

  const athleteTasks = new Map<string, AthleteRefTask>();

  for (const catName of targetCategoryNames) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const cat = categories.find((c: any) => c?.name === catName);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const leaders: any[] = Array.isArray(cat?.leaders) ? cat.leaders.slice(0, 15) : [];
    for (const item of leaders) {
      const athleteUrl = toHttpsUrl(item?.athlete?.$ref);
      if (!athleteUrl) continue;
      const idMatch = athleteUrl.match(/\/athletes\/(\d+)/);
      const athleteId = idMatch?.[1] ?? athleteUrl;
      let task = athleteTasks.get(athleteId);
      if (!task) {
        task = {
          athleteId,
          athleteUrl,
          teamUrl: toHttpsUrl(item?.team?.$ref),
          statsUrl: toHttpsUrl(item?.statistics?.$ref),
          categoryHints: {},
        };
        athleteTasks.set(athleteId, task);
      } else {
        if (!task.teamUrl) task.teamUrl = toHttpsUrl(item?.team?.$ref);
        if (!task.statsUrl) task.statsUrl = toHttpsUrl(item?.statistics?.$ref);
      }

      if (typeof item?.shortDisplayValue === 'string') {
        const mMatch = item.shortDisplayValue.match(/\bM:\s*(\d+)/);
        const gMatch = item.shortDisplayValue.match(/\bG:\s*(\d+)/);
        const aMatch = item.shortDisplayValue.match(/\bA:\s*(\d+)/);
        if (mMatch && task.categoryHints.appearances === undefined) {
          task.categoryHints.appearances = Number.parseInt(mMatch[1], 10);
        }
        if (gMatch && task.categoryHints.goals === undefined) {
          task.categoryHints.goals = Number.parseInt(gMatch[1], 10);
        }
        if (aMatch && task.categoryHints.assists === undefined) {
          task.categoryHints.assists = Number.parseInt(aMatch[1], 10);
        }
      }

      const numVal = statNumOrNull(item?.value);
      if (numVal !== null) {
        if (catName === 'goalsLeaders') task.categoryHints.goals = numVal;
        else if (catName === 'assistsLeaders') task.categoryHints.assists = numVal;
        else if (catName === 'yellowCards') task.categoryHints.yellowCards = numVal;
        else if (catName === 'redCards') task.categoryHints.redCards = numVal;
        else if (catName === 'foulsCommitted') task.categoryHints.foulsCommitted = numVal;
        else if (catName === 'foulsSuffered') task.categoryHints.foulsDrawn = numVal;
      }
    }
  }

  const teamCache = new Map<
    string,
    { id: number; name: string; shortCode: string; logo: string | null }
  >();

  const uniqueTasks = Array.from(athleteTasks.values()).slice(0, 65);
  const leagueLogo = `https://a.espncdn.com/i/leaguelogos/soccer/500/${cfg.id}.png`;

  const resolved = await mapWithConcurrency(uniqueTasks, 6, async (task): Promise<WorldStatPlayerEntry | null> => {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const [athleteData, statsData] = await Promise.all([
        fetchJsonWithRetry<any>(task.athleteUrl, 8000),
        task.statsUrl ? fetchJsonWithRetry<any>(task.statsUrl, 8000) : Promise.resolve(null),
      ]);

      if (!athleteData) return null;

      let teamInfo = {
        id: 0,
        name: 'Equipo',
        shortCode: 'EQP',
        logo: null as string | null,
      };
      if (task.teamUrl) {
        const cachedTeam = teamCache.get(task.teamUrl);
        if (cachedTeam) {
          teamInfo = cachedTeam;
        } else {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const tData = await fetchJsonWithTimeout<any>(task.teamUrl, 5000).catch(() => null);
          if (tData) {
            const parsedId = Number.parseInt(String(tData.id ?? '0'), 10) || 0;
            const parsedName = String(tData.displayName ?? tData.name ?? 'Equipo');
            const parsedShort = String(tData.abbreviation ?? parsedName.slice(0, 3)).toUpperCase();
            const parsedLogo =
              toHttpsUrl(tData.logos?.[0]?.href) ??
              (parsedId > 0 ? `https://a.espncdn.com/i/teamlogos/soccer/500/${parsedId}.png` : null);
            teamInfo = { id: parsedId, name: parsedName, shortCode: parsedShort, logo: parsedLogo };
            teamCache.set(task.teamUrl, teamInfo);
          }
        }
      }

      const statLookup = new Map<string, number>();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const statCategories: any[] = statsData?.splits?.categories ?? [];
      for (const sc of statCategories) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        for (const st of sc?.stats ?? []) {
          if (typeof st?.name === 'string' && typeof st?.value === 'number' && Number.isFinite(st.value)) {
            statLookup.set(st.name, st.value);
          }
        }
      }

      const goals = statNumOrNull(statLookup.get('totalGoals')) ?? task.categoryHints.goals ?? null;
      const penalties = statNumOrNull(statLookup.get('penaltyKickGoals'));
      const shotsOnTarget = statNumOrNull(statLookup.get('shotsOnTarget'));
      const assists = statNumOrNull(statLookup.get('goalAssists')) ?? task.categoryHints.assists ?? null;
      const keyPasses = statNumOrNull(statLookup.get('shotAssists'));
      const yellowCards = statNumOrNull(statLookup.get('yellowCards')) ?? task.categoryHints.yellowCards ?? null;
      const yellowRedCards = statNumOrNull(statLookup.get('secondYellow'));
      const redCards = statNumOrNull(statLookup.get('redCards')) ?? task.categoryHints.redCards ?? null;
      const foulsCommitted =
        statNumOrNull(statLookup.get('foulsCommitted')) ?? task.categoryHints.foulsCommitted ?? null;
      const foulsDrawn =
        statNumOrNull(statLookup.get('foulsSuffered')) ?? task.categoryHints.foulsDrawn ?? null;
      const suspensions = statNumOrNull(statLookup.get('suspensions'));
      const appearances = statNumOrNull(statLookup.get('appearances')) ?? task.categoryHints.appearances ?? null;
      const minutes = statNumOrNull(statLookup.get('minutes'));

      const hasCardMetric = yellowCards !== null || yellowRedCards !== null || redCards !== null;
      const disciplinePoints = hasCardMetric
        ? (yellowCards ?? 0) + (yellowRedCards ?? 0) * 3 + (redCards ?? 0) * 5
        : null;

      let sanctionStatus: string | null = null;
      if (suspensions !== null && suspensions > 0) {
        sanctionStatus = `${suspensions} sanción(es) registrada(s)`;
      } else if (redCards !== null && redCards > 0) {
        sanctionStatus = `${redCards} expulsión(es) directa(s)`;
      } else if (yellowRedCards !== null && yellowRedCards > 0) {
        sanctionStatus = `${yellowRedCards} doble amarilla(s)`;
      } else if (yellowCards !== null && yellowCards >= 5) {
        sanctionStatus = 'Ciclo de tarjetas';
      }

      const rawPos = athleteData.position?.displayName ? String(athleteData.position.displayName) : null;
      const playerIdNum = Number.parseInt(String(athleteData.id ?? task.athleteId), 10);

      return {
        id: `${cfg.id}-${season}-${task.athleteId}`,
        playerId: Number.isFinite(playerIdNum) ? playerIdNum : undefined,
        name: String(athleteData.fullName ?? athleteData.displayName ?? 'Jugador'),
        photo: toHttpsUrl(athleteData.headshot?.href),
        nationality: athleteData.citizenship ? String(athleteData.citizenship) : null,
        position: rawPos ? (POSITION_ES_MAP[rawPos] ?? rawPos) : null,
        teamId: teamInfo.id,
        teamName: teamInfo.name,
        teamShortCode: teamInfo.shortCode,
        teamLogo: teamInfo.logo,
        leagueId: cfg.id,
        leagueName: cfg.name,
        leagueLogo,
        country: cfg.country,
        season,
        appearances,
        minutes,
        rating: null,
        goals,
        penalties,
        shotsOnTarget,
        assists,
        keyPasses,
        yellowCards,
        yellowRedCards,
        redCards,
        foulsCommitted,
        foulsDrawn,
        suspensions,
        disciplinePoints,
        sanctionStatus,
      };
    } catch {
      return null;
    }
  });

  const cleanEntries = resolved.filter((e): e is WorldStatPlayerEntry => e !== null);
  cachedEspnLeagueStats.set(key, { expiresAt: Date.now() + 600_000, entries: cleanEntries });
  return cleanEntries;
}

export async function getEspnWorldFootballStats(params: {
  country?: string;
  leagueId?: number | 'all';
  season?: number;
  search?: string;
}): Promise<WorldFootballStatsPayload> {
  const currentYear = new Date().getFullYear();
  const seasons = [currentYear, currentYear - 1, currentYear - 2];
  const selectedSeason =
    params.season && params.season >= 2015 && params.season <= currentYear + 1
      ? params.season
      : currentYear;

  const countriesSet = new Set<string>();
  const leagues: WorldStatsLeagueOption[] = ESPN_LEAGUES.map((l) => {
    countriesSet.add(l.country);
    return {
      id: l.id,
      name: l.name,
      country: l.country,
      countryCode: l.countryCode,
      logo: null,
      seasons,
    };
  });

  const countries = Array.from(countriesSet).sort((a, b) => a.localeCompare(b, 'es'));
  const selectedCountry =
    params.country && params.country !== 'all' && countries.includes(params.country)
      ? params.country
      : 'all';

  let selectedLeagueId: number | 'all' =
    typeof params.leagueId === 'number' && ESPN_LEAGUES.some((l) => l.id === params.leagueId)
      ? params.leagueId
      : 'all';

  if (selectedCountry !== 'all' && selectedLeagueId !== 'all') {
    const matchCfg = ESPN_LEAGUES.find((l) => l.id === selectedLeagueId);
    if (!matchCfg || matchCfg.country !== selectedCountry) {
      selectedLeagueId = 'all';
    }
  }

  let targetConfigs: EspnLeagueConfig[];
  if (selectedLeagueId !== 'all') {
    const found = ESPN_LEAGUES.find((l) => l.id === selectedLeagueId);
    targetConfigs = found ? [found] : ESPN_LEAGUES.slice(0, 5);
  } else if (selectedCountry !== 'all') {
    targetConfigs = ESPN_LEAGUES.filter((l) => l.country === selectedCountry).slice(0, 4);
  } else {
    // Top 10 global leagues for comprehensive world overview
    const topIds = [140, 39, 135, 78, 61, 2, 94, 88, 71, 253];
    targetConfigs = topIds
      .map((id) => ESPN_LEAGUES.find((l) => l.id === id))
      .filter((l): l is EspnLeagueConfig => Boolean(l));
  }

  const leagueBatches = await mapWithConcurrency(targetConfigs, 3, async (cfg) => {
    try {
      return await fetchEspnLeagueSeasonEntries(cfg, selectedSeason);
    } catch {
      return [] as WorldStatPlayerEntry[];
    }
  });

  let entries: WorldStatPlayerEntry[] = leagueBatches.flat();

  const searchNorm = (params.search ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (searchNorm) {
    entries = entries.filter((p) => {
      const hay = `${p.name} ${p.teamName} ${p.leagueName} ${p.country} ${p.nationality ?? ''}`
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
      return hay.includes(searchNorm);
    });
  }

  const topScorers = entries
    .filter((p) => (p.goals ?? 0) > 0)
    .sort((a, b) => (b.goals ?? 0) - (a.goals ?? 0) || (b.assists ?? 0) - (a.assists ?? 0))
    .slice(0, 40);

  const topAssists = entries
    .filter((p) => (p.assists ?? 0) > 0)
    .sort((a, b) => (b.assists ?? 0) - (a.assists ?? 0) || (b.keyPasses ?? 0) - (a.keyPasses ?? 0))
    .slice(0, 40);

  const cardsLeaderboard = entries
    .filter((p) => (p.yellowCards ?? 0) > 0 || (p.redCards ?? 0) > 0 || (p.yellowRedCards ?? 0) > 0)
    .sort(
      (a, b) =>
        (b.redCards ?? 0) * 5 +
          (b.yellowRedCards ?? 0) * 3 +
          (b.yellowCards ?? 0) -
        ((a.redCards ?? 0) * 5 + (a.yellowRedCards ?? 0) * 3 + (a.yellowCards ?? 0)),
    )
    .slice(0, 40);

  const disciplineLeaderboard = entries
    .filter(
      (p) =>
        (p.foulsCommitted ?? 0) > 0 ||
        (p.redCards ?? 0) > 0 ||
        (p.yellowRedCards ?? 0) > 0 ||
        (p.suspensions ?? 0) > 0,
    )
    .sort(
      (a, b) =>
        (b.redCards ?? 0) * 15 +
          (b.yellowRedCards ?? 0) * 10 +
          (b.foulsCommitted ?? 0) -
        ((a.redCards ?? 0) * 15 + (a.yellowRedCards ?? 0) * 10 + (a.foulsCommitted ?? 0)),
    )
    .slice(0, 40);

  return {
    apiFootballConfigured: false,
    selectedCountry,
    selectedLeagueId,
    selectedSeason,
    countries,
    leagues,
    seasons,
    topScorers,
    topAssists,
    cardsLeaderboard,
    disciplineLeaderboard,
    dataAvailability: {
      hasPhotos: entries.some((e) => Boolean(e.photo)),
      hasAssists: topAssists.length > 0,
      hasCards: cardsLeaderboard.length > 0,
      hasFouls: entries.some((e) => e.foulsCommitted !== null || e.foulsDrawn !== null),
      hasKeyPasses: entries.some((e) => e.keyPasses !== null),
    },
  };
}

let cachedTransfersNews: { expiresAt: number; data: TransferItem[] } | null = null;
const TRANSFER_KEYWORD_RE =
  /(transfer|fichaje|fichar|sign|signing|signed|loan|cesi[oó]n|cedido|contract|renewal|renovaci[oó]n|deal|move|rumo[u]?r|traspaso|mercado|refuerzo|salida|llegada|free agent|release clause|cl[aá]usula|acuerdo|extend|extension|target|bid|offer|oferta)/i;

export async function getEspnTransfersNews(): Promise<TransferItem[]> {
  if (cachedTransfersNews && Date.now() < cachedTransfersNews.expiresAt) {
    return cachedTransfersNews.data;
  }

  const feeds = [
    { url: `${ESPN_SITE_BASE}/esp.1/news?limit=20`, league: 'LaLiga' },
    { url: `${ESPN_SITE_BASE}/eng.1/news?limit=20`, league: 'Premier League' },
    { url: `${ESPN_SITE_BASE}/ita.1/news?limit=15`, league: 'Serie A' },
    { url: `${ESPN_SITE_BASE}/ger.1/news?limit=15`, league: 'Bundesliga' },
    { url: `${ESPN_SITE_BASE}/fra.1/news?limit=15`, league: 'Ligue 1' },
    { url: `${ESPN_SITE_BASE}/uefa.champions/news?limit=15`, league: 'Champions League' },
    { url: `${ESPN_SITE_BASE}/usa.1/news?limit=12`, league: 'MLS' },
    { url: `${ESPN_SITE_BASE}/mex.1/news?limit=12`, league: 'Liga MX' },
    { url: `${ESPN_SITE_BASE}/all/news?limit=35`, league: 'Fútbol Mundial' },
  ];

  const settled = await Promise.allSettled(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    feeds.map((f) => fetchJsonWithTimeout<any>(f.url, 8000)),
  );

  const seen = new Set<string>();
  const matched: TransferItem[] = [];

  settled.forEach((res, idx) => {
    if (res.status !== 'fulfilled') return;
    const leagueLabel = feeds[idx]?.league ?? 'Fútbol Mundial';
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const articles: any[] = Array.isArray(res.value?.articles) ? res.value.articles : [];
    for (const art of articles) {
      const title = String(art?.headline ?? '').trim();
      const summary = String(art?.description ?? '').trim();
      if (!title) continue;
      if (!TRANSFER_KEYWORD_RE.test(`${title} ${summary}`)) continue;
      const dedupeKey = title.toLowerCase();
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      const id = String(art?.dataSourceIdentifier ?? art?.id ?? matched.length + 1);
      const imageUrl =
        Array.isArray(art?.images) && art.images[0]?.url ? toHttpsUrl(String(art.images[0].url)) : null;
      const externalUrl = art?.links?.web?.href ? String(art.links.web.href) : null;
      const publishedAt = String(art?.published ?? art?.lastModified ?? new Date().toISOString());

      matched.push({
        id: `espn-tr-${id}`,
        playerName: '',
        transferDate: publishedAt,
        transferType: 'Mercado / Fichajes',
        title,
        summary: summary || 'Actualización del mercado internacional vía ESPN Fútbol.',
        league: leagueLabel,
        imageUrl,
        externalUrl,
        sourceName: 'ESPN Fútbol',
        kind: 'news',
      });
    }
  });

  matched.sort((a, b) => new Date(b.transferDate).getTime() - new Date(a.transferDate).getTime());
  if (matched.length > 0) {
    cachedTransfersNews = { expiresAt: Date.now() + 300_000, data: matched.slice(0, 40) };
  }
  return matched.slice(0, 40);
}

let cachedEspnStadiums: { expiresAt: number; data: StadiumItem[] } | null = null;

export async function getEspnStadiums(): Promise<StadiumItem[]> {
  if (cachedEspnStadiums && Date.now() < cachedEspnStadiums.expiresAt) {
    return cachedEspnStadiums.data;
  }

  const targetSlugs = [
    'esp.1',
    'eng.1',
    'ita.1',
    'ger.1',
    'fra.1',
    'uefa.champions',
    'usa.1',
    'mex.1',
    'bra.1',
    'arg.1',
    'aus.1',
    'all',
  ];

  const fastTeamsPromise =
    cachedAllTeams && Date.now() < cachedAllTeams.expiresAt
      ? Promise.resolve(cachedAllTeams.data)
      : Promise.race([
          getEspnAllTeams().catch(() => [] as TeamSummary[]),
          new Promise<TeamSummary[]>((resolve) => setTimeout(() => resolve([]), 2500)),
        ]);

  const [sbSettled, allTeams] = await Promise.all([
    Promise.allSettled(
      targetSlugs.map((slug) =>
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        fetchJsonWithTimeout<any>(`${ESPN_SITE_BASE}/${slug}/scoreboard`, 8500).then((data) => ({
          slug,
          data,
        })),
      ),
    ),
    fastTeamsPromise,
  ]);

  const stadiumMap = new Map<string, StadiumItem>();

  const ensureStadium = (rawKey: string, initial: StadiumItem): StadiumItem => {
    const existing = stadiumMap.get(rawKey);
    if (existing) {
      if (!existing.city && initial.city) existing.city = initial.city;
      if ((!existing.country || existing.country === 'Internacional') && initial.country) {
        existing.country = initial.country;
      }
      if (existing.capacity === null && initial.capacity !== null) existing.capacity = initial.capacity;
      if (!existing.surface && initial.surface) existing.surface = initial.surface;
      if (!existing.imageUrl && initial.imageUrl) existing.imageUrl = initial.imageUrl;
      if (!existing.recentMatch && initial.recentMatch) existing.recentMatch = initial.recentMatch;
      for (const ht of initial.homeTeams) {
        if (!existing.homeTeams.some((t) => t.id === ht.id)) {
          existing.homeTeams.push(ht);
        }
      }
      return existing;
    }
    stadiumMap.set(rawKey, initial);
    return initial;
  };

  for (const res of sbSettled) {
    if (res.status !== 'fulfilled') continue;
    const { slug, data } = res.value;
    const cfg = ESPN_LEAGUES.find((l) => l.slug === slug);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const events: any[] = Array.isArray(data?.events) ? data.events : [];
    for (const ev of events) {
      const comp = ev?.competitions?.[0];
      const v = comp?.venue;
      const venueName = String(v?.fullName ?? '').trim();
      if (!venueName || /por confirmar|tbd/i.test(venueName)) continue;

      const city = String(v?.address?.city ?? '').trim();
      const resolvedCfg = cfg && cfg.slug !== 'all' ? cfg : resolveWorldLeagueConfig(ev);
      const country = String(v?.address?.country ?? resolvedCfg.country ?? 'Internacional').trim();
      const capacity = typeof v?.capacity === 'number' && v.capacity > 0 ? v.capacity : null;
      const surface =
        typeof v?.grass === 'boolean' ? (v.grass ? 'Césped natural' : 'Césped artificial') : null;
      const imageUrl = Array.isArray(v?.images) && v.images[0]?.href ? toHttpsUrl(String(v.images[0].href)) : null;

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const homeComp = comp?.competitors?.find((c: any) => c.homeAway === 'home') ?? comp?.competitors?.[0];
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const awayComp = comp?.competitors?.find((c: any) => c.homeAway === 'away') ?? comp?.competitors?.[1];
      const homeId = Number(homeComp?.team?.id ?? homeComp?.id) || 0;
      const homeName = String(homeComp?.team?.displayName ?? '').trim();
      const awayName = String(awayComp?.team?.displayName ?? '').trim();
      const matchId = Number(ev?.id) || 0;

      const normKey = `${venueName.toLowerCase()}::${city.toLowerCase()}`;
      ensureStadium(normKey, {
        id: String(v?.id ?? normKey),
        name: venueName,
        city,
        country,
        capacity,
        surface,
        imageUrl,
        homeTeams:
          homeId > 0 && homeName
            ? [
                {
                  id: homeId,
                  name: homeName,
                  logo: toHttpsUrl(homeComp?.team?.logo ?? homeComp?.team?.logos?.[0]?.href) ?? undefined,
                  leagueId: resolvedCfg.id,
                  leagueName: resolvedCfg.name,
                },
              ]
            : [],
        recentMatch:
          matchId > 0 && homeName && awayName
            ? {
                id: matchId,
                homeTeamName: homeName,
                awayTeamName: awayName,
                date: String(ev?.date ?? '').slice(0, 10),
                leagueName: resolvedCfg.name,
              }
            : undefined,
      });
    }
  }

  // Merge verified venue metadata from teams catalog where ESPN populated team.venue
  for (const team of allTeams) {
    const venueName = team.venue?.trim();
    if (!venueName || /estadio principal|por confirmar/i.test(venueName)) continue;
    const normKey = `${venueName.toLowerCase()}::${(team.city || '').toLowerCase()}`;
    ensureStadium(normKey, {
      id: `team-venue-${team.id}`,
      name: venueName,
      city: team.city || '',
      country: team.country || 'Internacional',
      capacity: null,
      surface: null,
      imageUrl: null,
      homeTeams: [
        {
          id: team.id,
          name: team.name,
          logo: team.logo,
          leagueId: team.leagueId,
          leagueName: team.leagueName,
        },
      ],
    });
  }

  const list = Array.from(stadiumMap.values()).sort((a, b) => {
    const scoreA = (a.imageUrl ? 2 : 0) + (a.capacity ? 2 : 0) + (a.homeTeams.length > 0 ? 1 : 0);
    const scoreB = (b.imageUrl ? 2 : 0) + (b.capacity ? 2 : 0) + (b.homeTeams.length > 0 ? 1 : 0);
    if (scoreA !== scoreB) return scoreB - scoreA;
    return (b.capacity ?? 0) - (a.capacity ?? 0) || a.name.localeCompare(b.name, 'es');
  });

  if (list.length > 0) {
    const ttl = allTeams.length > 0 ? 900_000 : 45_000;
    cachedEspnStadiums = { expiresAt: Date.now() + ttl, data: list.slice(0, 120) };
  }
  return list.slice(0, 120);
}


