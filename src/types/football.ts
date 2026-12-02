export type DataSourceMode = 'api-football' | 'espn' | 'database' | 'unavailable';

export type LeagueCategory = 'top-leagues' | 'european' | 'national-teams' | 'cups';

export interface League {
  id: number;
  name: string;
  shortName: string;
  country: string;
  countryCode: string;
  category: LeagueCategory;
  season: number;
  logo?: string;
  standingsAvailable: boolean;
  accentColor: string;
}

export type WorldContinent =
  | 'Europa'
  | 'África'
  | 'Sudamérica'
  | 'Norteamérica y Caribe'
  | 'Asia'
  | 'Oceanía';

export interface WorldCountry {
  id: number;
  name: string;
  englishName: string;
  shortCode: string;
  continent: WorldContinent;
  confederation: 'UEFA' | 'CAF' | 'CONMEBOL' | 'CONCACAF' | 'AFC' | 'OFC';
  logo?: string;
  primaryColor: string;
  domesticLeagueId?: number;
  domesticLeagueName?: string;
  inWorldCup?: boolean;
}

export interface TeamSummary {
  id: number;
  name: string;
  shortCode: string;
  country: string;
  logo?: string;
  primaryColor: string;
  secondaryColor: string;
  venue: string;
  city: string;
  coach: string;
  founded: number;
  leagueId: number;
  leagueName: string;
}

export type MatchStatusShort =
  | 'LIVE'
  | '1H'
  | 'HT'
  | '2H'
  | 'ET'
  | 'P'
  | 'FT'
  | 'AET'
  | 'PEN'
  | 'NS'
  | 'PST'
  | 'CANC';

export interface MatchEvent {
  id: string;
  minute: number;
  extraMinute?: number;
  type: 'Goal' | 'Card' | 'Subst' | 'Var';
  detail: string;
  teamId: number;
  player: string;
  assist?: string;
  goalType?: 'penalti' | 'cabeza' | 'falta' | 'autogol' | 'jugada';
  cardKind?: 'yellow' | 'second_yellow' | 'red';
  playerPhoto?: string | null;
}

export interface FavoritePlayerRef {
  id: number;
  name: string;
  teamName?: string;
  photo?: string | null;
}

export interface MatchStatItem {
  label: string;
  homeValue: string | number;
  awayValue: string | number;
  homeNumeric: number;
  awayNumeric: number;
}

export type LineupStatus = 'CONFIRMED' | 'PROBABLE' | 'PENDING';

export interface PlayerLineup {
  id: number;
  number: number;
  name: string;
  shortName?: string;
  photo?: string | null;
  pos: 'G' | 'D' | 'M' | 'F';
  positionAbbr?: string;
  formationPlace?: number;
  subbedIn?: boolean;
  subbedOut?: boolean;
  goals?: number;
  assists?: number;
  yellowCards?: number;
  redCards?: number;
  saves?: number;
}

export interface UnavailablePlayer {
  id?: number;
  name: string;
  photo?: string | null;
  reason?: string | null;
  status?: string | null;
}

export interface TeamLineup {
  teamId: number;
  formation: string;
  coach: string;
  confirmed?: boolean;
  status?: LineupStatus;
  confirmedAt?: string | null;
  primaryColor?: string;
  secondaryColor?: string;
  startXI: PlayerLineup[];
  substitutes: PlayerLineup[];
  unavailablePlayers?: UnavailablePlayer[];
}

export interface MatchTeamRef {
  id: number;
  name: string;
  shortCode: string;
  logo?: string;
  primaryColor: string;
  secondaryColor: string;
  winner?: boolean | null;
}

export interface TeamFormEntry {
  id: number;
  date: string;
  competitionName: string;
  isHome: boolean;
  opponentId: number;
  opponentName: string;
  opponentShortCode: string;
  opponentLogo?: string;
  score: string;
  result: 'W' | 'D' | 'L';
}

export interface Match {
  id: number;
  date: string; // YYYY-MM-DD
  kickoffIso: string;
  kickoffTime: string; // HH:mm
  round: string;
  venue: string;
  city: string;
  referee: string;
  statusShort: MatchStatusShort;
  statusLabel: string;
  elapsed: number | null;
  elapsedExtra?: number | null;
  clockUpdatedAt?: string;
  offlineSnapshot?: boolean;
  offlineSavedAt?: string;
  leagueId: number;
  leagueName: string;
  leagueCountry: string;
  leagueLogo?: string;
  homeTeam: MatchTeamRef;
  awayTeam: MatchTeamRef;
  homeScore: number | null;
  awayScore: number | null;
  halftimeScore?: { home: number | null; away: number | null };
  events?: MatchEvent[];
  stats?: MatchStatItem[];
  lineups?: {
    home: TeamLineup;
    away: TeamLineup;
  };
  h2hMatches?: Match[];
  teamForm?: {
    home: TeamFormEntry[];
    away: TeamFormEntry[];
  };
}

export interface StandingRow {
  rank: number;
  teamId: number;
  teamName: string;
  teamShortCode: string;
  teamLogo?: string;
  primaryColor: string;
  played: number;
  win: number;
  draw: number;
  loss: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDiff: number;
  points: number;
  form: string; // e.g. "WWDLW"
  zone?: 'champions' | 'europa' | 'conference' | 'relegation' | null;
  description?: string;
  groupName?: string;
}

export interface LeagueDetailPayload {
  league: League;
  standings: StandingRow[];
  standingGroups?: {
    groupName: string;
    rows: StandingRow[];
  }[];
  recentMatches: Match[];
  upcomingMatches: Match[];
  liveMatches: Match[];
  topScorers: {
    rank: number;
    player: string;
    teamId: number;
    teamName: string;
    teamLogo?: string;
    goals: number;
    assists: number;
    appearances: number;
    penalties?: number | null;
  }[];
  topAssists?: {
    rank: number;
    player: string;
    teamId: number;
    teamName: string;
    teamLogo?: string;
    assists: number;
    goals: number;
    appearances: number;
    keyPasses?: number | null;
  }[];
  teams?: TeamSummary[];
}

export interface TeamPlayerStat {
  id: number;
  name: string;
  position: string;
  number: number;
  appearances: number;
  goals: number;
  assists: number;
  yellowCards: number;
  rating: string;
}

export interface TeamDetailPayload {
  team: TeamSummary;
  currentRank: number | null;
  points: number | null;
  form: string;
  seasonStats: {
    played: number;
    wins: number;
    draws: number;
    losses: number;
    goalsFor: number;
    goalsAgainst: number;
    cleanSheets: number | null;
    avgPossession: number | null;
    shotsPerGame: number | null;
    passAccuracy: number | null;
  };
  recentMatches: Match[];
  upcomingMatches: Match[];
  squad: TeamPlayerStat[];
  standingsContext: StandingRow[];
}

export interface CoachSearchItem {
  name: string;
  teamId: number;
  teamName: string;
  teamLogo?: string;
  leagueName: string;
  country: string;
}

export interface SearchResultsPayload {
  teams: TeamSummary[];
  leagues: League[];
  matches: Match[];
  coaches?: CoachSearchItem[];
}

export interface ApiEnvelope<T> {
  source: DataSourceMode;
  updatedAt: string;
  notice?: string;
  data: T;
}

export interface AssistantMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export interface RobotEventLog {
  id: string;
  timestamp: string;
  kind: 'goal' | 'status' | 'sync';
  title: string;
  detail: string;
  matchId?: number;
}

export interface RobotStatusPayload {
  enabled: boolean;
  intervalSeconds: number;
  scope: 'all' | 'top';
  status: 'idle' | 'syncing' | 'error';
  lastSyncAt: string | null;
  nextSyncAt: string | null;
  totalSyncRuns: number;
  source: DataSourceMode;
  notice?: string;
  lastError?: string | null;
  dbStats?: {
    storedMatches: number;
    storedStandings: number;
    lastSavedAt: string | null;
  };
  stats: {
    totalMatchesToday: number;
    liveMatches: number;
    finishedMatches: number;
    upcomingMatches: number;
    leaguesCount: number;
  };
  recentChanges: RobotEventLog[];
  matches: Match[];
}

export interface NotificationPreferences {
  preMatch15: boolean;
  kickoff: boolean;
  goals: boolean;
  varAlerts: boolean;
  halftime: boolean;
  secondHalf: boolean;
  yellowCards: boolean;
  redCards: boolean;
  postponedAlerts: boolean;
  minuteUpdates: boolean;
  important: boolean;
  fulltime: boolean;
  leagueAlerts: boolean;
  lineups?: boolean;
  newsAlerts?: boolean;
  sound: boolean;
  push: boolean;
}

export interface PushSubscriptionPayload {
  endpoint: string;
  expirationTime?: number | null;
  keys: {
    p256dh: string;
    auth: string;
  };
}

export interface NewsArticleItem {
  id: string;
  title: string;
  summary: string;
  content?: string;
  category: string;
  imageUrl?: string;
  externalUrl?: string;
  publishedAt: string;
  sourceName: string;
  isEditorial?: boolean;
  featured?: boolean;
}

export interface LeaderboardPlayerItem {
  id: string;
  rank: number;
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
}

export interface LeagueCoverageStatus {
  leagueId: number;
  leagueName: string;
  country: string;
  countryCode: string;
  category: LeagueCategory;
  totalMatchesToday: number;
  liveMatchesNow: number;
  supportsLiveScores: boolean;
  supportsStandings: boolean;
}

export interface GlobalStatsPayload {
  topScorers: LeaderboardPlayerItem[];
  topAssists: LeaderboardPlayerItem[];
  mostBooked: LeaderboardPlayerItem[];
  bestAttackTeams: Array<StandingRow & { leagueId: number; leagueName: string }>;
  bestDefenseTeams: Array<StandingRow & { leagueId: number; leagueName: string }>;
  topPointsTeams: Array<StandingRow & { leagueId: number; leagueName: string }>;
  leagueCoverage: LeagueCoverageStatus[];
}

export interface AssistantRouteShortcut {
  path: string;
  label: string;
  description: string;
}

export interface AssistantSearchResponse {
  reply: string;
  source: DataSourceMode;
  aiMode?: 'gemini' | 'football-api';
  aiNotice?: string;
  timestamp: string;
  matchedMatches?: Match[];
  matchedPlayers?: WorldPlayerItem[];
  matchedTeams?: TeamSummary[];
  matchedLeagues?: League[];
  matchedRoutes?: AssistantRouteShortcut[];
  topScorers?: WorldStatPlayerEntry[];
  topAssists?: WorldStatPlayerEntry[];
  standings?: StandingRow[];
  standingsLeague?: League | null;
}

export type WorldStatTabKey = 'scorers' | 'assists' | 'cards' | 'discipline';

export interface WorldStatPlayerEntry {
  id: string;
  playerId?: number;
  name: string;
  photo: string | null;
  nationality: string | null;
  position: string | null;
  teamId: number;
  teamName: string;
  teamShortCode: string;
  teamLogo: string | null;
  leagueId: number;
  leagueName: string;
  leagueLogo: string | null;
  country: string;
  season: number;
  appearances: number | null;
  minutes: number | null;
  rating: string | null;
  goals: number | null;
  penalties: number | null;
  shotsOnTarget: number | null;
  assists: number | null;
  keyPasses: number | null;
  yellowCards: number | null;
  yellowRedCards: number | null;
  redCards: number | null;
  foulsCommitted: number | null;
  foulsDrawn: number | null;
  suspensions: number | null;
  disciplinePoints: number | null;
  sanctionStatus: string | null;
}

export interface WorldStatsLeagueOption {
  id: number;
  name: string;
  country: string;
  countryCode: string;
  logo: string | null;
  seasons: number[];
}

export interface WorldFootballStatsPayload {
  apiFootballConfigured: boolean;
  selectedCountry: string;
  selectedLeagueId: number | 'all';
  selectedSeason: number;
  countries: string[];
  leagues: WorldStatsLeagueOption[];
  seasons: number[];
  topScorers: WorldStatPlayerEntry[];
  topAssists: WorldStatPlayerEntry[];
  cardsLeaderboard: WorldStatPlayerEntry[];
  disciplineLeaderboard: WorldStatPlayerEntry[];
  dataAvailability: {
    hasPhotos: boolean;
    hasAssists: boolean;
    hasCards: boolean;
    hasFouls: boolean;
    hasKeyPasses: boolean;
  };
}

export type FootballVideoCategory =
  | 'Mejores goles'
  | 'Resúmenes'
  | 'Noticias'
  | 'Entrevistas'
  | 'Equipos'
  | 'Competiciones'
  | 'Jugadas destacadas';

export interface FootballVideoItem {
  id: string;
  videoId: string;
  title: string;
  channelName: string;
  channelUrl: string;
  category: FootballVideoCategory;
  competition: string;
  publishedAt: string;
  thumbnailUrl: string;
  embedUrl: string;
  watchUrl: string;
  description: string;
}

export type PlayerPositionGroup =
  | 'Porteros'
  | 'Defensas'
  | 'Centrocampistas'
  | 'Delanteros';

export interface SeasonOptionItem {
  year: number;
  label: string;
}

export interface WorldPlayerItem {
  id: string;
  playerId: number;
  name: string;
  firstName?: string;
  lastName?: string;
  photo: string | null;
  jerseyNumber: number | null;
  position: string;
  positionGroup: PlayerPositionGroup;
  age: number | null;
  birthDate?: string | null;
  nationality: string | null;
  flagUrl?: string | null;
  height?: string | null;
  weight?: string | null;
  teamId: number;
  teamName: string;
  teamShortCode: string;
  teamLogo: string | null;
  leagueId: number;
  leagueName: string;
  leagueLogo?: string | null;
  country: string;
  season: number;
  seasonLabel: string;
  appearances: number | null;
  minutes: number | null;
  goals: number | null;
  assists: number | null;
  yellowCards: number | null;
  redCards: number | null;
  saves?: number | null;
  cleanSheets?: number | null;
}

export interface TeamSquadPayload {
  team: TeamSummary;
  league: {
    id: number;
    name: string;
    country: string;
    logo?: string | null;
  };
  season: number;
  seasonLabel: string;
  availableSeasons: SeasonOptionItem[];
  players: WorldPlayerItem[];
}

export interface PlayersDirectoryPayload {
  season: number;
  seasonLabel: string;
  availableSeasons: SeasonOptionItem[];
  leagues: League[];
  teams: TeamSummary[];
  selectedTeamId: number | null;
  selectedLeagueId: number | 'all';
  players: WorldPlayerItem[];
  totalCount: number;
}

export interface PlayerCompetitionStatRow {
  competition: string;
  seasonLabel: string;
  appearances: number | null;
  goals: number | null;
  assists: number | null;
  yellowCards: number | null;
  redCards: number | null;
  shots?: number | null;
  shotsOnTarget?: number | null;
  saves?: number | null;
  cleanSheets?: number | null;
}

export interface PlayerRecentMatchItem {
  id: string;
  date: string;
  opponent: string;
  opponentLogo?: string | null;
  competition: string;
  result: string;
  started: boolean;
  goals: number | null;
  assists: number | null;
  yellowCards: number | null;
  redCards: number | null;
}

export interface PlayerCareerEntry {
  teamId: number;
  teamName: string;
  teamLogo: string | null;
  yearsLabel: string;
  seasonsCount: number;
  competitions: string[];
  isNationalTeam: boolean;
}

export interface PlayerDetailPayload {
  player: WorldPlayerItem;
  birthPlace?: string | null;
  status?: string | null;
  availableSeasons: SeasonOptionItem[];
  competitionStats: PlayerCompetitionStatRow[];
  careerHistory?: PlayerCareerEntry[];
  recentMatches: PlayerRecentMatchItem[];
  relatedNews: Array<{ headline: string; published: string; url?: string }>;
}

export interface LineupMatchItem {
  matchId: number;
  date: string;
  kickoffIso: string;
  kickoffTime: string;
  statusShort: MatchStatusShort;
  statusLabel: string;
  elapsed: number | null;
  leagueId: number;
  leagueName: string;
  leagueCountry: string;
  leagueLogo?: string;
  venue: string;
  homeTeam: MatchTeamRef;
  awayTeam: MatchTeamRef;
  homeScore: number | null;
  awayScore: number | null;
  lineupStatus: LineupStatus;
  confirmedAt: string | null;
  confirmedTimeSpain: string | null;
  lineupNote: string;
  homeFormation: string | null;
  awayFormation: string | null;
  homeCoach: string | null;
  awayCoach: string | null;
  lineups?: {
    home: TeamLineup;
    away: TeamLineup;
  };
}

export interface LineupsDirectoryPayload {
  matches: LineupMatchItem[];
  selectedMatchDetail: LineupMatchItem | null;
  competitions: Array<{
    id: number;
    name: string;
    country: string;
    count: number;
  }>;
  counts: {
    total: number;
    confirmed: number;
    probable: number;
    pending: number;
  };
}

export interface TransferItem {
  id: string;
  playerName: string;
  playerPhoto?: string | null;
  fromTeam?: string | null;
  fromTeamLogo?: string | null;
  toTeam?: string | null;
  toTeamLogo?: string | null;
  transferDate: string;
  transferType?: string | null;
  feeOrDetail?: string | null;
  title: string;
  summary: string;
  league?: string | null;
  imageUrl?: string | null;
  externalUrl?: string | null;
  sourceName: string;
  kind: 'transfer' | 'news';
}

export interface TransfersPayload {
  items: TransferItem[];
  officialTransfersCount: number;
  newsCount: number;
}

export interface StadiumItem {
  id: string;
  name: string;
  city: string;
  country: string;
  capacity: number | null;
  surface?: string | null;
  imageUrl?: string | null;
  homeTeams: Array<{
    id: number;
    name: string;
    logo?: string;
    leagueId: number;
    leagueName: string;
  }>;
  recentMatch?: {
    id: number;
    homeTeamName: string;
    awayTeamName: string;
    date: string;
    leagueName: string;
  };
}



