import type {
  ApiEnvelope,
  League,
  PlayerCareerEntry,
  PlayerCompetitionStatRow,
  PlayerDetailPayload,
  PlayerPositionGroup,
  PlayerRecentMatchItem,
  PlayersDirectoryPayload,
  SeasonOptionItem,
  TeamSquadPayload,
  TeamSummary,
  WorldPlayerItem,
} from '../src/types/football.ts';
import {
  ESPN_LEAGUES,
  getEspnTeamLeagueSlug,
  recordDiscoveredCoach,
  setEspnTeamLeagueSlug,
} from './espnService.ts';
import {
  fetchApiFootball,
  getAllTeams,
  getApiConfig,
  getLeagues,
  getWorldFootballStats,
} from './footballService.ts';

const ESPN_SITE_BASE = 'https://site.api.espn.com/apis/site/v2/sports/soccer';
const ESPN_WEB_BASE = 'https://site.web.api.espn.com/apis/common/v3/sports/soccer';

interface MemCacheEntry<T> {
  expiresAt: number;
  data: T;
}

const squadCache = new Map<string, MemCacheEntry<TeamSquadPayload>>();
const playerProfileCache = new Map<string, MemCacheEntry<PlayerDetailPayload>>();
const wikiPhotoCache = new Map<string, MemCacheEntry<string | null>>();

const COUNTRY_ES_MAP: Record<string, string> = {
  Spain: 'España',
  France: 'Francia',
  England: 'Inglaterra',
  Scotland: 'Escocia',
  Wales: 'Gales',
  Germany: 'Alemania',
  Italy: 'Italia',
  Portugal: 'Portugal',
  Brazil: 'Brasil',
  Argentina: 'Argentina',
  Uruguay: 'Uruguay',
  Colombia: 'Colombia',
  Chile: 'Chile',
  Ecuador: 'Ecuador',
  Peru: 'Perú',
  Paraguay: 'Paraguay',
  Venezuela: 'Venezuela',
  Mexico: 'México',
  'United States': 'Estados Unidos',
  USA: 'Estados Unidos',
  Canada: 'Canadá',
  Morocco: 'Marruecos',
  Algeria: 'Argelia',
  Tunisia: 'Túnez',
  Egypt: 'Egipto',
  Senegal: 'Senegal',
  Nigeria: 'Nigeria',
  Cameroon: 'Camerún',
  Ghana: 'Ghana',
  'Ivory Coast': 'Costa de Marfil',
  "Côte d'Ivoire": 'Costa de Marfil',
  Netherlands: 'Países Bajos',
  Belgium: 'Bélgica',
  Croatia: 'Croacia',
  Serbia: 'Serbia',
  Switzerland: 'Suiza',
  Austria: 'Austria',
  Poland: 'Polonia',
  Ukraine: 'Ucrania',
  Denmark: 'Dinamarca',
  Norway: 'Noruega',
  Sweden: 'Suecia',
  Turkey: 'Turquía',
  Türkiye: 'Turquía',
  Japan: 'Japón',
  'South Korea': 'Corea del Sur',
  Australia: 'Australia',
  'Saudi Arabia': 'Arabia Saudí',
  'Republic of Ireland': 'Irlanda',
  Ireland: 'Irlanda',
  Hungary: 'Hungría',
  'Czech Republic': 'República Checa',
  Czechia: 'República Checa',
  Greece: 'Grecia',
  Romania: 'Rumanía',
  Georgia: 'Georgia',
  Slovakia: 'Eslovaquia',
  Slovenia: 'Eslovenia',
  Finland: 'Finlandia',
};

export function getCurrentFootballSeasonYear(): number {
  const now = new Date();
  return now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1;
}

export function formatSeasonLabel(year: number): string {
  const nextShort = String((year + 1) % 100).padStart(2, '0');
  return `${year}/${nextShort}`;
}

export function buildAvailableSeasons(): SeasonOptionItem[] {
  const current = getCurrentFootballSeasonYear();
  const options: SeasonOptionItem[] = [];
  for (let y = current; y >= Math.max(2018, current - 8); y--) {
    options.push({
      year: y,
      label: y === current ? `${formatSeasonLabel(y)} (Actual)` : formatSeasonLabel(y),
    });
  }
  return options;
}

function translateCountryEs(raw: string | undefined | null): string | null {
  if (!raw) return null;
  const clean = raw.trim();
  if (!clean) return null;
  return COUNTRY_ES_MAP[clean] ?? clean;
}

function mapPositionEs(raw: string | undefined | null): {
  position: string;
  positionGroup: PlayerPositionGroup;
} {
  const text = (raw ?? '').toLowerCase();
  if (/goal|keeper|portero|\bgk\b|\bg\b/.test(text)) {
    return { position: 'Portero', positionGroup: 'Porteros' };
  }
  if (/defen|back|sweeper|lateral|central|\bdf\b|\bd\b/.test(text)) {
    return { position: 'Defensa', positionGroup: 'Defensas' };
  }
  if (/mid|centrocamp|mediocent|winger|\bmf\b|\bm\b/.test(text)) {
    return { position: 'Centrocampista', positionGroup: 'Centrocampistas' };
  }
  if (/forw|strik|attack|delant|punta|\bfw\b|\bf\b/.test(text)) {
    return { position: 'Delantero', positionGroup: 'Delanteros' };
  }
  return { position: 'Centrocampista', positionGroup: 'Centrocampistas' };
}

function toHttpsUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('http://')) return `https://${trimmed.slice(7)}`;
  if (trimmed.startsWith('https://')) return trimmed;
  return null;
}

function normalizeSearchText(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function normalizeHeightMetric(raw: string | undefined | null): string | null {
  if (!raw) return null;
  const clean = raw.trim();
  const imperial = clean.match(/^(\d+)'\s*(\d+)"$/);
  if (imperial) {
    const feet = Number(imperial[1]);
    const inches = Number(imperial[2]);
    const cm = Math.round((feet * 12 + inches) * 2.54);
    return `${cm} cm`;
  }
  return clean;
}

function normalizeWeightMetric(raw: string | undefined | null): string | null {
  if (!raw) return null;
  const clean = raw.trim();
  const lbs = clean.match(/^(\d+)\s*lbs$/i);
  if (lbs) {
    const kg = Math.round(Number(lbs[1]) * 0.453592);
    return `${kg} kg`;
  }
  return clean;
}

async function fetchJsonSafe<T>(url: string, timeoutMs = 5500): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const headers: Record<string, string> = {
      Accept: 'application/json',
    };
    if (url.includes('wikipedia.org')) {
      headers['User-Agent'] = 'HYMKOORA/1.0 (+https://hymkoora.ai.studio)';
    }
    const res = await fetch(url, {
      headers,
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function runPool<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let idx = 0;
  async function next() {
    while (idx < items.length) {
      const current = idx++;
      results[current] = await worker(items[current]);
    }
  }
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, () => next());
  await Promise.all(runners);
  return results;
}

export async function resolveFootballerPhotoFromWiki(fullName: string): Promise<string | null> {
  const key = fullName.trim().toLowerCase();
  if (!key || key.length < 4) return null;
  const cached = wikiPhotoCache.get(key);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.data;
  }

  const slug = encodeURIComponent(fullName.trim().replace(/\s+/g, '_'));
  let okResponse = false;
  let data: {
    type?: string;
    description?: string;
    extract?: string;
    thumbnail?: { source?: string };
    originalimage?: { source?: string };
  } | null = null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3800);
  try {
    const res = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${slug}`, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'HYMKOORA/1.0 (+https://hymkoora.ai.studio)',
      },
      signal: controller.signal,
    });
    if (res.status === 404) {
      okResponse = true;
    } else if (res.ok) {
      okResponse = true;
      data = await res.json();
    }
  } catch {
    okResponse = false;
  } finally {
    clearTimeout(timer);
  }

  let photo: string | null = null;
  const candidateImg = data?.thumbnail?.source ?? data?.originalimage?.source;
  if (data && data.type === 'standard' && candidateImg) {
    const bio = `${data.description ?? ''} ${data.extract ?? ''}`.toLowerCase();
    if (
      /footballer|soccer|goalkeeper|association football|futbolista|football player|midfielder|defender|forward|striker/.test(
        bio,
      )
    ) {
      photo = toHttpsUrl(candidateImg);
    }
  }

  if (photo || okResponse) {
    wikiPhotoCache.set(key, {
      expiresAt: Date.now() + (photo ? 86_400_000 : 1_800_000),
      data: photo,
    });
  }
  return photo;
}

async function enrichMissingPlayerPhotos(players: WorldPlayerItem[], maxLookups = 24): Promise<void> {
  const targets = players.filter((p) => !p.photo && p.name && p.name.includes(' ')).slice(0, maxLookups);
  if (targets.length === 0) return;

  await Promise.race([
    runPool(targets, 4, async (p) => {
      const resolved = await resolveFootballerPhotoFromWiki(p.name);
      if (resolved) {
        p.photo = resolved;
      }
    }),
    new Promise<void>((resolve) => setTimeout(resolve, 2600)),
  ]);
}

function extractEspnRosterStats(athlete: any): {
  appearances: number | null;
  minutes: number | null;
  goals: number | null;
  assists: number | null;
  yellowCards: number | null;
  redCards: number | null;
  saves: number | null;
  cleanSheets: number | null;
} {
  const statMap = new Map<string, number>();
  const categories = athlete?.statistics?.splits?.categories;
  if (Array.isArray(categories)) {
    for (const cat of categories) {
      const stats = cat?.stats;
      if (!Array.isArray(stats)) continue;
      for (const st of stats) {
        if (typeof st?.name === 'string' && typeof st?.value === 'number' && Number.isFinite(st.value)) {
          statMap.set(st.name, Math.round(st.value));
        }
      }
    }
  }

  const pick = (...names: string[]): number | null => {
    for (const n of names) {
      if (statMap.has(n)) return statMap.get(n) ?? null;
    }
    return null;
  };

  return {
    appearances: pick('appearances', 'starts'),
    minutes: pick('minutes'),
    goals: pick('totalGoals', 'goals'),
    assists: pick('goalAssists', 'assists'),
    yellowCards: pick('yellowCards'),
    redCards: pick('redCards'),
    saves: pick('saves'),
    cleanSheets: pick('cleanSheet', 'cleanSheets'),
  };
}

function buildTeamCandidateSlugs(team: TeamSummary | undefined): string[] {
  const known = team ? getEspnTeamLeagueSlug(team.id) : undefined;
  const fromLeagueId = team
    ? ESPN_LEAGUES.find((l) => l.id === team.leagueId)?.slug
    : undefined;
  const defaults = [
    'esp.1',
    'eng.1',
    'ita.1',
    'ger.1',
    'fra.1',
    'uefa.champions',
    'uefa.europa',
    'uefa.europa.conf',
    'por.1',
    'ned.1',
    'tur.1',
    'sco.1',
    'usa.1',
    'mex.1',
    'bra.1',
    'arg.1',
    'conmebol.libertadores',
    'col.1',
    'chi.1',
    'ksa.1',
    'afc.champions',
    'jpn.1',
    'chn.1',
    'aus.1',
    'esp.w.1',
    'eng.w.1',
    'usa.nwsl',
    'fifa.world',
    'fifa.friendly',
  ];
  return Array.from(new Set([known, fromLeagueId, ...defaults].filter((s): s is string => Boolean(s))));
}

const FLAGSHIP_CLUBS: TeamSummary[] = [
  { id: 86, name: 'Real Madrid', shortCode: 'RMA', country: 'España', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/86.png', primaryColor: '#0066ff', secondaryColor: '#05080f', venue: 'Santiago Bernabéu', city: 'Madrid', coach: '', founded: 1902, leagueId: 140, leagueName: 'LaLiga EA Sports' },
  { id: 83, name: 'FC Barcelona', shortCode: 'BAR', country: 'España', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/83.png', primaryColor: '#004D98', secondaryColor: '#A50044', venue: 'Spotify Camp Nou', city: 'Barcelona', coach: '', founded: 1899, leagueId: 140, leagueName: 'LaLiga EA Sports' },
  { id: 1068, name: 'Atlético de Madrid', shortCode: 'ATM', country: 'España', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/1068.png', primaryColor: '#CB3524', secondaryColor: '#272E61', venue: 'Metropolitano', city: 'Madrid', coach: '', founded: 1903, leagueId: 140, leagueName: 'LaLiga EA Sports' },
  { id: 364, name: 'Liverpool', shortCode: 'LIV', country: 'Inglaterra', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/364.png', primaryColor: '#C8102E', secondaryColor: '#00B2A9', venue: 'Anfield', city: 'Liverpool', coach: '', founded: 1892, leagueId: 39, leagueName: 'Premier League' },
  { id: 382, name: 'Manchester City', shortCode: 'MCI', country: 'Inglaterra', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/382.png', primaryColor: '#6CABDD', secondaryColor: '#1C2C5B', venue: 'Etihad Stadium', city: 'Manchester', coach: '', founded: 1880, leagueId: 39, leagueName: 'Premier League' },
  { id: 359, name: 'Arsenal', shortCode: 'ARS', country: 'Inglaterra', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/359.png', primaryColor: '#EF0107', secondaryColor: '#063672', venue: 'Emirates Stadium', city: 'London', coach: '', founded: 1886, leagueId: 39, leagueName: 'Premier League' },
  { id: 132, name: 'Bayern Múnich', shortCode: 'BAY', country: 'Alemania', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/132.png', primaryColor: '#DC052D', secondaryColor: '#0066B2', venue: 'Allianz Arena', city: 'Munich', coach: '', founded: 1900, leagueId: 78, leagueName: 'Bundesliga' },
  { id: 110, name: 'Inter de Milán', shortCode: 'INT', country: 'Italia', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/110.png', primaryColor: '#010E80', secondaryColor: '#000000', venue: 'San Siro', city: 'Milano', coach: '', founded: 1908, leagueId: 135, leagueName: 'Serie A' },
  { id: 160, name: 'Paris Saint-Germain', shortCode: 'PSG', country: 'Francia', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/160.png', primaryColor: '#004170', secondaryColor: '#DA291C', venue: 'Parc des Princes', city: 'Paris', coach: '', founded: 1970, leagueId: 61, leagueName: 'Ligue 1' },
  { id: 103, name: 'AC Milan', shortCode: 'MIL', country: 'Italia', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/103.png', primaryColor: '#FB090B', secondaryColor: '#000000', venue: 'San Siro', city: 'Milano', coach: '', founded: 1899, leagueId: 135, leagueName: 'Serie A' },
  { id: 819, name: 'Flamengo', shortCode: 'FLA', country: 'Brasil', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/819.png', primaryColor: '#C52613', secondaryColor: '#05080f', venue: 'Maracanã', city: 'Rio de Janeiro', coach: '', founded: 1895, leagueId: 71, leagueName: 'Brasileirão' },
  { id: 2029, name: 'Palmeiras', shortCode: 'PAL', country: 'Brasil', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/2029.png', primaryColor: '#006437', secondaryColor: '#ffffff', venue: 'Allianz Parque', city: 'São Paulo', coach: '', founded: 1914, leagueId: 71, leagueName: 'Brasileirão' },
  { id: 16, name: 'River Plate', shortCode: 'RIV', country: 'Argentina', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/16.png', primaryColor: '#D50032', secondaryColor: '#ffffff', venue: 'Más Monumental', city: 'Buenos Aires', coach: '', founded: 1901, leagueId: 128, leagueName: 'Liga Profesional Argentina' },
  { id: 5, name: 'Boca Juniors', shortCode: 'BOC', country: 'Argentina', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/5.png', primaryColor: '#003B73', secondaryColor: '#F3B200', venue: 'La Bombonera', city: 'Buenos Aires', coach: '', founded: 1905, leagueId: 128, leagueName: 'Liga Profesional Argentina' },
  { id: 929, name: 'Al Hilal', shortCode: 'HIL', country: 'Arabia Saudí', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/929.png', primaryColor: '#0057B8', secondaryColor: '#ffffff', venue: 'Kingdom Arena', city: 'Riyadh', coach: '', founded: 1957, leagueId: 307, leagueName: 'Saudi Pro League' },
  { id: 817, name: 'Al Nassr', shortCode: 'NAS', country: 'Arabia Saudí', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/817.png', primaryColor: '#F7D117', secondaryColor: '#003087', venue: 'Al-Awwal Park', city: 'Riyadh', coach: '', founded: 1955, leagueId: 307, leagueName: 'Saudi Pro League' },
  { id: 7477, name: 'Vissel Kobe', shortCode: 'VIS', country: 'Japón', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/7477.png', primaryColor: '#8B0029', secondaryColor: '#ffffff', venue: 'Noevir Stadium Kobe', city: 'Kobe', coach: '', founded: 1966, leagueId: 98, leagueName: 'J1 League' },
];

async function getAllTeamsFast(timeoutMs = 2500): Promise<{ teams: TeamSummary[]; source: ApiEnvelope<TeamSummary[]>['source'] }> {
  try {
    const res = await Promise.race([
      getAllTeams(),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), timeoutMs)),
    ]);
    if (res && Array.isArray(res.data) && res.data.length > 0) {
      return { teams: res.data, source: res.source };
    }
  } catch {
    // fallback below
  }
  return { teams: FLAGSHIP_CLUBS, source: 'espn' };
}

export async function getTeamSquad(
  teamId: number,
  requestedSeason?: number,
): Promise<ApiEnvelope<TeamSquadPayload | null>> {
  const currentSeason = getCurrentFootballSeasonYear();
  const season =
    requestedSeason && requestedSeason >= 2018 && requestedSeason <= currentSeason + 1
      ? requestedSeason
      : currentSeason;

  const cacheKey = `squad:${teamId}:${season}`;
  const cached = squadCache.get(cacheKey);
  if (cached && Date.now() < cached.expiresAt) {
    return {
      source: 'espn',
      updatedAt: new Date().toISOString(),
      data: cached.data,
    };
  }

  const flagshipTeam = FLAGSHIP_CLUBS.find((t) => t.id === teamId);
  const knownTeam = flagshipTeam ?? (await getAllTeamsFast(250)).teams.find((t) => t.id === teamId);
  const availableSeasons = buildAvailableSeasons();

  // 1. Try API-Football if configured
  const { isConfigured } = getApiConfig();
  if (isConfigured) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const apiPlayers = await fetchApiFootball<any[]>(`/players?team=${teamId}&season=${season}`);
      if (Array.isArray(apiPlayers) && apiPlayers.length > 0) {
        const firstTeamInfo = apiPlayers[0]?.statistics?.[0]?.team;
        const firstLeagueInfo = apiPlayers[0]?.statistics?.[0]?.league;
        const teamSummary: TeamSummary = knownTeam ?? {
          id: teamId,
          name: firstTeamInfo?.name ?? 'Equipo',
          shortCode: String(firstTeamInfo?.name ?? 'EQP').slice(0, 3).toUpperCase(),
          country: firstLeagueInfo?.country ?? '',
          logo: firstTeamInfo?.logo,
          primaryColor: '#0066ff',
          secondaryColor: '#05080f',
          venue: '',
          city: '',
          coach: '',
          founded: 1900,
          leagueId: Number(firstLeagueInfo?.id) || 140,
          leagueName: firstLeagueInfo?.name ?? 'Competición',
        };

        const mapped: WorldPlayerItem[] = apiPlayers.map((entry) => {
          const pl = entry.player ?? {};
          const st = entry.statistics?.[0] ?? {};
          const posInfo = mapPositionEs(st.games?.position);
          const pid = Number(pl.id) || 0;
          return {
            id: `${pid}`,
            playerId: pid,
            name: String(pl.name ?? `${pl.firstname ?? ''} ${pl.lastname ?? ''}`).trim(),
            firstName: pl.firstname ?? undefined,
            lastName: pl.lastname ?? undefined,
            photo: toHttpsUrl(pl.photo),
            jerseyNumber: typeof st.games?.number === 'number' ? st.games.number : null,
            position: posInfo.position,
            positionGroup: posInfo.positionGroup,
            age: typeof pl.age === 'number' ? pl.age : null,
            birthDate: pl.birth?.date ?? null,
            nationality: translateCountryEs(pl.nationality),
            flagUrl: null,
            height: pl.height ?? null,
            weight: pl.weight ?? null,
            teamId: teamSummary.id,
            teamName: teamSummary.name,
            teamShortCode: teamSummary.shortCode,
            teamLogo: teamSummary.logo ?? null,
            leagueId: teamSummary.leagueId,
            leagueName: st.league?.name ?? teamSummary.leagueName,
            leagueLogo: toHttpsUrl(st.league?.logo),
            country: teamSummary.country,
            season,
            seasonLabel: formatSeasonLabel(season),
            appearances: typeof st.games?.appearences === 'number' ? st.games.appearences : null,
            minutes: typeof st.games?.minutes === 'number' ? st.games.minutes : null,
            goals: typeof st.goals?.total === 'number' ? st.goals.total : null,
            assists: typeof st.goals?.assists === 'number' ? st.goals.assists : null,
            yellowCards: typeof st.cards?.yellow === 'number' ? st.cards.yellow : null,
            redCards:
              typeof st.cards?.red === 'number' || typeof st.cards?.yellowred === 'number'
                ? (st.cards?.red ?? 0) + (st.cards?.yellowred ?? 0)
                : null,
            saves: typeof st.goals?.saves === 'number' ? st.goals.saves : null,
            cleanSheets: null,
          };
        });

        const payload: TeamSquadPayload = {
          team: teamSummary,
          league: {
            id: teamSummary.leagueId,
            name: teamSummary.leagueName,
            country: teamSummary.country,
            logo: mapped[0]?.leagueLogo ?? null,
          },
          season,
          seasonLabel: formatSeasonLabel(season),
          availableSeasons,
          players: mapped,
        };
        squadCache.set(cacheKey, { expiresAt: Date.now() + 900_000, data: payload });
        return {
          source: 'api-football',
          updatedAt: new Date().toISOString(),
          data: payload,
        };
      }
    } catch {
      // fall through to ESPN Soccer API
    }
  }

  // 2. ESPN Soccer API (full squad + seasonal/historical stats)
  const candidateSlugs = buildTeamCandidateSlugs(knownTeam);
  for (const slug of candidateSlugs) {
    if (!/^[a-z0-9._-]+$/i.test(slug)) continue;
    const seasonQuery = season !== currentSeason ? `?season=${season}` : '';
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rosterRes = await fetchJsonSafe<any>(
      `${ESPN_SITE_BASE}/${slug}/teams/${teamId}/roster${seasonQuery}`,
      5500,
    );

    const athletes = rosterRes?.athletes;
    if (!Array.isArray(athletes) || athletes.length === 0) continue;

    setEspnTeamLeagueSlug(teamId, slug);
    const leagueCfg = ESPN_LEAGUES.find((l) => l.slug === slug);
    const tObj = rosterRes.team ?? {};
    const teamSummary: TeamSummary = knownTeam ?? {
      id: teamId,
      name: String(tObj.displayName ?? tObj.name ?? 'Equipo'),
      shortCode: String(tObj.abbreviation ?? tObj.displayName ?? 'EQP').slice(0, 3).toUpperCase(),
      country: leagueCfg?.country ?? '',
      logo: toHttpsUrl(tObj.logo ?? tObj.logos?.[0]?.href) ?? undefined,
      primaryColor: tObj.color ? `#${String(tObj.color).replace(/^#/, '')}` : '#0066ff',
      secondaryColor: '#05080f',
      venue: '',
      city: '',
      coach: rosterRes.coach?.[0]
        ? `${rosterRes.coach[0].firstName ?? ''} ${rosterRes.coach[0].lastName ?? ''}`.trim()
        : '',
      founded: 1900,
      leagueId: leagueCfg?.id ?? 140,
      leagueName: leagueCfg?.name ?? rosterRes.season?.name ?? 'Competición',
    };

    const rosterCoachName = rosterRes.coach?.[0]
      ? `${rosterRes.coach[0].firstName ?? ''} ${rosterRes.coach[0].lastName ?? ''}`.trim()
      : '';
    if (rosterCoachName) {
      recordDiscoveredCoach({
        name: rosterCoachName,
        teamId: teamSummary.id,
        teamName: teamSummary.name,
        teamLogo: teamSummary.logo,
        leagueName: teamSummary.leagueName,
        country: teamSummary.country,
      });
    }

    const actualSeasonYear = Number(rosterRes.season?.year) || season;
    const players: WorldPlayerItem[] = athletes.map((a: any) => {
      const pid = Number(a.id) || 0;
      const posInfo = mapPositionEs(a.position?.displayName ?? a.position?.name);
      const stats = extractEspnRosterStats(a);
      const jerseyParsed = Number.parseInt(String(a.jersey ?? ''), 10);
      const fullName = String(a.fullName ?? a.displayName ?? 'Jugador').trim();

      return {
        id: String(pid),
        playerId: pid,
        name: fullName,
        firstName: a.firstName ? String(a.firstName) : undefined,
        lastName: a.lastName ? String(a.lastName) : undefined,
        photo: toHttpsUrl(a.headshot?.href),
        jerseyNumber: Number.isFinite(jerseyParsed) ? jerseyParsed : null,
        position: posInfo.position,
        positionGroup: posInfo.positionGroup,
        age: typeof a.age === 'number' ? a.age : null,
        birthDate: a.dateOfBirth ? String(a.dateOfBirth).slice(0, 10) : null,
        nationality: translateCountryEs(a.citizenship ?? a.flag?.alt ?? a.birthPlace?.country),
        flagUrl: toHttpsUrl(a.flag?.href),
        height: normalizeHeightMetric(a.displayHeight),
        weight: normalizeWeightMetric(a.displayWeight),
        teamId: teamSummary.id,
        teamName: teamSummary.name,
        teamShortCode: teamSummary.shortCode,
        teamLogo: teamSummary.logo ?? null,
        leagueId: teamSummary.leagueId,
        leagueName: teamSummary.leagueName,
        leagueLogo: null,
        country: teamSummary.country,
        season: actualSeasonYear,
        seasonLabel: formatSeasonLabel(actualSeasonYear),
        ...stats,
      };
    });

    // Enrich missing headshots cleanly from Wikipedia footballer summaries (never invented)
    await enrichMissingPlayerPhotos(players, 38);

    const posOrder: Record<PlayerPositionGroup, number> = {
      Porteros: 0,
      Defensas: 1,
      Centrocampistas: 2,
      Delanteros: 3,
    };
    players.sort((a, b) => {
      const pa = posOrder[a.positionGroup];
      const pb = posOrder[b.positionGroup];
      if (pa !== pb) return pa - pb;
      return (a.jerseyNumber ?? 99) - (b.jerseyNumber ?? 99);
    });

    const payload: TeamSquadPayload = {
      team: teamSummary,
      league: {
        id: teamSummary.leagueId,
        name: teamSummary.leagueName,
        country: teamSummary.country,
        logo: null,
      },
      season: actualSeasonYear,
      seasonLabel: formatSeasonLabel(actualSeasonYear),
      availableSeasons,
      players,
    };
    squadCache.set(cacheKey, { expiresAt: Date.now() + 900_000, data: payload });
    return {
      source: 'espn',
      notice: `Plantilla oficial de ${teamSummary.name} · Temporada ${formatSeasonLabel(actualSeasonYear)} (${players.length} jugadores).`,
      updatedAt: new Date().toISOString(),
      data: payload,
    };
  }

  return {
    source: 'espn',
    notice: 'No hay datos de plantilla disponibles para este equipo o temporada en la API.',
    updatedAt: new Date().toISOString(),
    data: null,
  };
}

async function searchEspnAthletesGlobal(
  queryStr: string,
  season: number,
  allTeams: TeamSummary[],
): Promise<WorldPlayerItem[]> {
  const clean = queryStr.trim();
  if (clean.length < 2) return [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const res = await fetchJsonSafe<any>(
    `https://site.web.api.espn.com/apis/common/v3/search?query=${encodeURIComponent(clean)}&limit=14&type=player&sport=soccer`,
    3800,
  );
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rawItems: any[] = Array.isArray(res?.items) ? res.items : [];
  if (rawItems.length === 0) return [];

  const seasonLabel = formatSeasonLabel(season);
  const teamById = new Map<number, TeamSummary>();
  for (const t of allTeams) teamById.set(t.id, t);

  const mapped: WorldPlayerItem[] = [];
  for (const item of rawItems) {
    const pid = Number(item?.id);
    if (!Number.isInteger(pid) || pid <= 0) continue;
    const teamCore = item?.teamRelationships?.[0]?.core;
    const tid = Number(teamCore?.id) || 0;
    const knownTeam = tid > 0 ? teamById.get(tid) : undefined;
    const leagueRel = item?.leagueRelationships?.[0];
    const leagueSlug = String(
      item?.defaultLeagueSlug ?? leagueRel?.slug ?? 'esp.1',
    ).toLowerCase();
    const leagueCfg = ESPN_LEAGUES.find((l) => l.slug === leagueSlug);
    const posInfo = mapPositionEs(item?.position?.displayName ?? item?.position?.name);
    const jerseyParsed = Number.parseInt(String(item?.jersey ?? ''), 10);
    const teamName = String(
      teamCore?.displayName ?? knownTeam?.name ?? item?.label ?? 'Club internacional',
    ).trim();
    const teamShortCode = String(
      teamCore?.abbreviation ?? knownTeam?.shortCode ?? teamName.slice(0, 3),
    )
      .toUpperCase()
      .slice(0, 4);

    mapped.push({
      id: String(pid),
      playerId: pid,
      name: String(item?.displayName ?? item?.shortName ?? 'Jugador').trim(),
      photo: toHttpsUrl(item?.headshot?.href),
      jerseyNumber: Number.isFinite(jerseyParsed) ? jerseyParsed : null,
      position: posInfo.position,
      positionGroup: posInfo.positionGroup,
      age: null,
      birthDate: null,
      nationality: translateCountryEs(item?.flag?.alt ?? item?.citizenshipCountry?.abbreviation),
      flagUrl: toHttpsUrl(item?.flag?.href),
      height: null,
      weight: null,
      teamId: tid,
      teamName,
      teamShortCode,
      teamLogo:
        toHttpsUrl(teamCore?.logos?.[0]?.href) ??
        knownTeam?.logo ??
        (tid > 0 ? `https://a.espncdn.com/i/teamlogos/soccer/500/${tid}.png` : null),
      leagueId: knownTeam?.leagueId ?? leagueCfg?.id ?? 140,
      leagueName: knownTeam?.leagueName ?? leagueCfg?.name ?? String(leagueRel?.name ?? 'Fútbol Mundial'),
      leagueLogo: null,
      country: knownTeam?.country ?? leagueCfg?.country ?? '',
      season,
      seasonLabel,
      appearances: null,
      minutes: null,
      goals: null,
      assists: null,
      yellowCards: null,
      redCards: null,
    });
  }

  // Enrich top search matches with real ESPN athlete headshot/age or Wikipedia portrait (time-bounded)
  await Promise.race([
    runPool(mapped.slice(0, 10), 6, async (player) => {
      const slug = ESPN_LEAGUES.find((l) => l.id === player.leagueId)?.slug ?? 'esp.1';
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const athRes = await fetchJsonSafe<any>(`${ESPN_WEB_BASE}/${slug}/athletes/${player.playerId}`, 2200);
      const ath = athRes?.athlete;
      if (ath) {
        const hs = toHttpsUrl(ath.headshot?.href);
        if (hs) player.photo = hs;
        if (typeof ath.age === 'number') player.age = ath.age;
        if (!player.nationality && ath.citizenship) {
          player.nationality = translateCountryEs(ath.citizenship);
        }
        if (!player.flagUrl && ath.flag?.href) {
          player.flagUrl = toHttpsUrl(ath.flag.href);
        }
      }
      if (!player.photo) {
        const wiki = await resolveFootballerPhotoFromWiki(player.name);
        if (wiki) player.photo = wiki;
      }
    }),
    new Promise<void>((resolve) => setTimeout(resolve, 2400)),
  ]);

  return mapped;
}

export async function getPlayersDirectory(params: {
  leagueId?: number | 'all';
  teamId?: number;
  season?: number;
  position?: string;
  country?: string;
  search?: string;
}): Promise<ApiEnvelope<PlayersDirectoryPayload>> {
  const currentSeason = getCurrentFootballSeasonYear();
  const season =
    params.season && params.season >= 2018 && params.season <= currentSeason + 1
      ? params.season
      : currentSeason;
  const availableSeasons = buildAvailableSeasons();

  const [leaguesRes, teamsFast] = await Promise.all([getLeagues(), getAllTeamsFast(2800)]);
  const leagues: League[] = leaguesRes.data ?? [];
  const teams: TeamSummary[] = teamsFast.teams;

  const selectedLeagueId =
    typeof params.leagueId === 'number' && Number.isInteger(params.leagueId) && params.leagueId > 0
      ? params.leagueId
      : 'all';

  let collected: WorldPlayerItem[] = [];
  let source: ApiEnvelope<PlayersDirectoryPayload>['source'] = teamsFast.source;
  let notice: string | undefined;

  if (params.teamId && Number.isInteger(params.teamId) && params.teamId > 0) {
    const squadRes = await getTeamSquad(params.teamId, season);
    source = squadRes.source;
    notice = squadRes.notice;
    collected = squadRes.data?.players ?? [];
  } else {
    const searchClean = normalizeSearchText(params.search ?? '');
    const leagueTeams =
      selectedLeagueId === 'all'
        ? teams
        : teams.filter((t) => t.leagueId === selectedLeagueId);

    // If the user searches by team name, prioritize loading squads for matching clubs
    const searchMatchedTeams = searchClean
      ? leagueTeams.filter((t) =>
          normalizeSearchText(`${t.name} ${t.shortCode} ${t.country}`).includes(searchClean),
        )
      : [];

    const PRIORITY_TEAM_IDS = [86, 83, 364, 132, 110, 160, 819, 929, 1068, 382, 359, 16, 817, 7477];
    const desiredClubs = selectedLeagueId === 'all' && !searchClean ? 8 : 5;
    const targetTeams: TeamSummary[] = [];
    const seenTeamIds = new Set<number>();

    for (const t of searchMatchedTeams) {
      if (!seenTeamIds.has(t.id)) {
        seenTeamIds.add(t.id);
        targetTeams.push(t);
      }
      if (targetTeams.length >= desiredClubs) break;
    }

    if (targetTeams.length < desiredClubs) {
      for (const pid of PRIORITY_TEAM_IDS) {
        const found = leagueTeams.find((t) => t.id === pid);
        if (found && !seenTeamIds.has(found.id)) {
          seenTeamIds.add(found.id);
          targetTeams.push(found);
        }
        if (targetTeams.length >= desiredClubs) break;
      }
    }

    if (targetTeams.length < desiredClubs) {
      for (const t of leagueTeams) {
        if (!seenTeamIds.has(t.id)) {
          seenTeamIds.add(t.id);
          targetTeams.push(t);
        }
        if (targetTeams.length >= desiredClubs) break;
      }
    }

    const [squadResults, globalSearchHits] = await Promise.all([
      runPool(targetTeams, 5, (t) => getTeamSquad(t.id, season)),
      searchClean.length >= 2
        ? searchEspnAthletesGlobal(searchClean, season, teams).catch(() => [] as WorldPlayerItem[])
        : Promise.resolve([] as WorldPlayerItem[]),
    ]);

    const playerByKey = new Map<string, WorldPlayerItem>();

    for (const sr of squadResults) {
      for (const p of sr.data?.players ?? []) {
        const dedupeKey = `${p.playerId || p.name.toLowerCase()}:${p.teamId}`;
        if (!playerByKey.has(dedupeKey)) {
          playerByKey.set(dedupeKey, p);
        }
      }
    }

    for (const hit of globalSearchHits) {
      const dedupeKey = `${hit.playerId || hit.name.toLowerCase()}:${hit.teamId}`;
      const existing = playerByKey.get(dedupeKey);
      if (existing) {
        if (!existing.photo && hit.photo) existing.photo = hit.photo;
        if (existing.age === null && hit.age !== null) existing.age = hit.age;
        if (!existing.flagUrl && hit.flagUrl) existing.flagUrl = hit.flagUrl;
      } else if (selectedLeagueId === 'all' || hit.leagueId === selectedLeagueId) {
        playerByKey.set(dedupeKey, hit);
      }
    }

    // Merge global stats scorers/assisters when exploring across all leagues or searching players globally
    if (selectedLeagueId === 'all' || searchClean.length >= 2) {
      try {
        const ws = await Promise.race([
          getWorldFootballStats({
            leagueId: selectedLeagueId === 'all' ? 'all' : selectedLeagueId,
            season,
            search: searchClean.length >= 2 ? searchClean : undefined,
          }),
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 3200)),
        ]);
        const wsEntries = ws
          ? [
              ...(ws.data.topScorers ?? []),
              ...(ws.data.topAssists ?? []),
              ...(ws.data.cardsLeaderboard ?? []),
            ]
          : [];
        for (const entry of wsEntries) {
          const pid = entry.playerId ?? 0;
          const dedupeKey = `${pid || entry.name.toLowerCase()}:${entry.teamId}`;
          const existing = playerByKey.get(dedupeKey);
          if (existing) {
            if (!existing.photo && entry.photo) existing.photo = entry.photo;
            if (existing.goals === null && entry.goals !== null) existing.goals = entry.goals;
            if (existing.assists === null && entry.assists !== null) existing.assists = entry.assists;
            if (existing.appearances === null && entry.appearances !== null) {
              existing.appearances = entry.appearances;
            }
          } else {
            const posInfo = mapPositionEs(entry.position);
            playerByKey.set(dedupeKey, {
              id: String(pid || entry.id),
              playerId: pid,
              name: entry.name,
              photo: entry.photo,
              jerseyNumber: null,
              position: posInfo.position,
              positionGroup: posInfo.positionGroup,
              age: null,
              birthDate: null,
              nationality: translateCountryEs(entry.nationality),
              flagUrl: null,
              height: null,
              weight: null,
              teamId: entry.teamId,
              teamName: entry.teamName,
              teamShortCode: entry.teamShortCode,
              teamLogo: entry.teamLogo,
              leagueId: entry.leagueId,
              leagueName: entry.leagueName,
              leagueLogo: entry.leagueLogo,
              country: entry.country,
              season: entry.season,
              seasonLabel: formatSeasonLabel(entry.season),
              appearances: entry.appearances,
              minutes: entry.minutes,
              goals: entry.goals,
              assists: entry.assists,
              yellowCards: entry.yellowCards,
              redCards: entry.redCards,
            });
          }
        }
      } catch {
        // non-fatal enrichment failure
      }
    }

    collected = Array.from(playerByKey.values());
    notice = `Plantillas reales de ${targetTeams.map((t) => t.shortCode).join(', ')} y líderes mundiales · Temporada ${formatSeasonLabel(season)}.`;
  }

  // Filter by position, country, and search (accent-insensitive)
  const posFilter = (params.position ?? 'all').trim();
  const countryFilter = normalizeSearchText(params.country ?? 'all');
  const searchFilter = normalizeSearchText(params.search ?? '');

  const filtered = collected.filter((p) => {
    if (posFilter !== 'all' && p.positionGroup !== posFilter) return false;
    if (countryFilter !== 'all') {
      const pCountry = normalizeSearchText(p.nationality ?? '');
      const tCountry = normalizeSearchText(p.country ?? '');
      if (pCountry !== countryFilter && tCountry !== countryFilter) return false;
    }
    if (searchFilter) {
      const hay = normalizeSearchText(
        `${p.name} ${p.teamName} ${p.nationality ?? ''} ${p.country} ${p.leagueName} ${p.position}`,
      );
      if (!hay.includes(searchFilter)) return false;
    }
    return true;
  });

  if (!params.teamId) {
    filtered.sort((a, b) => {
      const ga = a.goals ?? -1;
      const gb = b.goals ?? -1;
      if (ga !== gb) return gb - ga;
      const aa = a.appearances ?? -1;
      const ab = b.appearances ?? -1;
      if (aa !== ab) return ab - aa;
      return (a.jerseyNumber ?? 99) - (b.jerseyNumber ?? 99);
    });
  }

  return {
    source,
    notice,
    updatedAt: new Date().toISOString(),
    data: {
      season,
      seasonLabel: formatSeasonLabel(season),
      availableSeasons,
      leagues,
      teams,
      selectedTeamId: params.teamId ?? null,
      selectedLeagueId,
      players: filtered,
      totalCount: filtered.length,
    },
  };
}

export async function getPlayerProfile(params: {
  playerId: number;
  teamId?: number;
  leagueId?: number;
  season?: number;
}): Promise<ApiEnvelope<PlayerDetailPayload | null>> {
  const { playerId, teamId, leagueId } = params;
  const currentSeason = getCurrentFootballSeasonYear();
  const season =
    params.season && params.season >= 2018 && params.season <= currentSeason + 1
      ? params.season
      : currentSeason;

  const cacheKey = `player:${playerId}:${teamId ?? 0}:${leagueId ?? 0}:${season}`;
  const cached = playerProfileCache.get(cacheKey);
  if (cached && Date.now() < cached.expiresAt) {
    return {
      source: 'espn',
      updatedAt: new Date().toISOString(),
      data: cached.data,
    };
  }

  const availableSeasons = buildAvailableSeasons();

  // 1. Try API-Football if configured
  const { isConfigured } = getApiConfig();
  if (isConfigured) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const [apiPlayerRes, seasonsList] = await Promise.all([
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        fetchApiFootball<any[]>(`/players?id=${playerId}&season=${season}`).catch(() => []),
        fetchApiFootball<number[]>(`/players/seasons?player=${playerId}`).catch(() => []),
      ]);
      if (apiPlayerRes && apiPlayerRes[0]) {
        const entry = apiPlayerRes[0];
        const pl = entry.player ?? {};
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const statsArr: any[] = Array.isArray(entry.statistics) ? entry.statistics : [];
        const primaryStat = statsArr[0] ?? {};
        const posInfo = mapPositionEs(primaryStat.games?.position);

        const playerItem: WorldPlayerItem = {
          id: String(playerId),
          playerId,
          name: String(pl.name ?? `${pl.firstname ?? ''} ${pl.lastname ?? ''}`).trim(),
          firstName: pl.firstname ?? undefined,
          lastName: pl.lastname ?? undefined,
          photo: toHttpsUrl(pl.photo),
          jerseyNumber: typeof primaryStat.games?.number === 'number' ? primaryStat.games.number : null,
          position: posInfo.position,
          positionGroup: posInfo.positionGroup,
          age: typeof pl.age === 'number' ? pl.age : null,
          birthDate: pl.birth?.date ?? null,
          nationality: translateCountryEs(pl.nationality),
          flagUrl: null,
          height: pl.height ?? null,
          weight: pl.weight ?? null,
          teamId: Number(primaryStat.team?.id) || teamId || 0,
          teamName: String(primaryStat.team?.name ?? 'Equipo'),
          teamShortCode: String(primaryStat.team?.name ?? 'EQP').slice(0, 3).toUpperCase(),
          teamLogo: toHttpsUrl(primaryStat.team?.logo),
          leagueId: Number(primaryStat.league?.id) || leagueId || 140,
          leagueName: String(primaryStat.league?.name ?? 'Competición'),
          leagueLogo: toHttpsUrl(primaryStat.league?.logo),
          country: translateCountryEs(primaryStat.league?.country) ?? '',
          season,
          seasonLabel: formatSeasonLabel(season),
          appearances: typeof primaryStat.games?.appearences === 'number' ? primaryStat.games.appearences : null,
          minutes: typeof primaryStat.games?.minutes === 'number' ? primaryStat.games.minutes : null,
          goals: typeof primaryStat.goals?.total === 'number' ? primaryStat.goals.total : null,
          assists: typeof primaryStat.goals?.assists === 'number' ? primaryStat.goals.assists : null,
          yellowCards: typeof primaryStat.cards?.yellow === 'number' ? primaryStat.cards.yellow : null,
          redCards:
            typeof primaryStat.cards?.red === 'number' || typeof primaryStat.cards?.yellowred === 'number'
              ? (primaryStat.cards?.red ?? 0) + (primaryStat.cards?.yellowred ?? 0)
              : null,
          saves: typeof primaryStat.goals?.saves === 'number' ? primaryStat.goals.saves : null,
          cleanSheets: null,
        };

        const competitionStats: PlayerCompetitionStatRow[] = statsArr.map((st) => ({
          competition: String(st.league?.name ?? 'Competición'),
          seasonLabel: formatSeasonLabel(Number(st.league?.season) || season),
          appearances: typeof st.games?.appearences === 'number' ? st.games.appearences : null,
          goals: typeof st.goals?.total === 'number' ? st.goals.total : null,
          assists: typeof st.goals?.assists === 'number' ? st.goals.assists : null,
          yellowCards: typeof st.cards?.yellow === 'number' ? st.cards.yellow : null,
          redCards:
            typeof st.cards?.red === 'number' || typeof st.cards?.yellowred === 'number'
              ? (st.cards?.red ?? 0) + (st.cards?.yellowred ?? 0)
              : null,
          shots: typeof st.shots?.total === 'number' ? st.shots.total : null,
          shotsOnTarget: typeof st.shots?.on === 'number' ? st.shots.on : null,
          saves: typeof st.goals?.saves === 'number' ? st.goals.saves : null,
          cleanSheets: null,
        }));

        const payload: PlayerDetailPayload = {
          player: playerItem,
          birthPlace: [pl.birth?.place, translateCountryEs(pl.birth?.country)].filter(Boolean).join(', ') || null,
          status: pl.injured ? 'Lesionado' : 'Activo',
          availableSeasons:
            Array.isArray(seasonsList) && seasonsList.length > 0
              ? [...seasonsList].sort((a, b) => b - a).slice(0, 10).map((y) => ({
                  year: y,
                  label: y === currentSeason ? `${formatSeasonLabel(y)} (Actual)` : formatSeasonLabel(y),
                }))
              : availableSeasons,
          competitionStats,
          recentMatches: [],
          relatedNews: [],
        };

        playerProfileCache.set(cacheKey, { expiresAt: Date.now() + 900_000, data: payload });
        return {
          source: 'api-football',
          updatedAt: new Date().toISOString(),
          data: payload,
        };
      }
    } catch {
      // fall through to ESPN
    }
  }

  // 2. Load squad entry if teamId was provided (fast path + preserves exact seasonal team stats)
  let squadPlayer: WorldPlayerItem | undefined;
  let squadTeam: TeamSummary | undefined;
  if (teamId && Number.isInteger(teamId) && teamId > 0) {
    const squadRes = await getTeamSquad(teamId, season).catch(() => null);
    squadTeam = squadRes?.data?.team;
    squadPlayer = squadRes?.data?.players.find((p) => p.playerId === playerId);
  }

  // 3. Query ESPN athlete common endpoint + overview + career statisticslog
  const slugCandidates = Array.from(
    new Set(
      [
        teamId ? getEspnTeamLeagueSlug(teamId) : undefined,
        leagueId ? ESPN_LEAGUES.find((l) => l.id === leagueId)?.slug : undefined,
        'esp.1',
        'eng.1',
        'ita.1',
        'ger.1',
        'fra.1',
        'uefa.champions',
        'uefa.europa',
        'por.1',
        'ned.1',
        'usa.1',
        'mex.1',
        'bra.1',
        'arg.1',
        'conmebol.libertadores',
        'ksa.1',
        'afc.champions',
        'jpn.1',
        'aus.1',
        'esp.w.1',
        'eng.w.1',
        'fifa.world',
      ].filter((s): s is string => typeof s === 'string' && /^[a-z0-9._-]+$/i.test(s)),
    ),
  );

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let athleteData: any = null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let overviewData: any = null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let statsLogData: any = null;
  let resolvedSlug = slugCandidates[0] ?? 'esp.1';

  const statsLogPromise = fetchJsonSafe<any>(
    `https://sports.core.api.espn.com/v2/sports/soccer/athletes/${playerId}/statisticslog?lang=en&region=us`,
    3200,
  );

  for (const slug of slugCandidates) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const res = await fetchJsonSafe<any>(`${ESPN_WEB_BASE}/${slug}/athletes/${playerId}`, 4500);
    if (res?.athlete?.id) {
      athleteData = res.athlete;
      resolvedSlug = slug;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const [ovRes, logRes] = await Promise.all([
        fetchJsonSafe<any>(`${ESPN_WEB_BASE}/${slug}/athletes/${playerId}/overview`, 4500),
        statsLogPromise,
      ]);
      overviewData = ovRes;
      statsLogData = logRes;
      break;
    }
  }

  if (!athleteData && !squadPlayer) {
    return {
      source: 'espn',
      notice: 'No se encontró ficha pública para este jugador.',
      updatedAt: new Date().toISOString(),
      data: null,
    };
  }

  const posInfo = mapPositionEs(
    athleteData?.position?.displayName ?? athleteData?.position?.name ?? squadPlayer?.position,
  );
  const displayName = String(
    athleteData?.displayName ?? squadPlayer?.name ?? athleteData?.fullName ?? 'Jugador',
  ).trim();
  const fullName = String(
    athleteData?.fullName ?? displayName,
  ).trim();
  let photo =
    toHttpsUrl(athleteData?.headshot?.href) ??
    squadPlayer?.photo ??
    (await resolveFootballerPhotoFromWiki(displayName)) ??
    (fullName !== displayName ? await resolveFootballerPhotoFromWiki(fullName) : null);

  const parsedTeamId = Number(athleteData?.team?.id) || squadPlayer?.teamId || teamId || 0;
  const resolvedLeagueCfg = ESPN_LEAGUES.find((l) => l.slug === resolvedSlug);
  const resolvedTeamLogo =
    toHttpsUrl(athleteData?.team?.logos?.[0]?.href) ?? squadPlayer?.teamLogo ?? squadTeam?.logo ?? null;

  const jerseyRaw = Number.parseInt(String(athleteData?.jersey ?? athleteData?.displayJersey ?? ''), 10);

  // Parse multi-competition breakdown from overviewData.statistics
  const competitionStats: PlayerCompetitionStatRow[] = [];
  const ovStats = overviewData?.statistics;
  if (ovStats && Array.isArray(ovStats.names) && Array.isArray(ovStats.splits)) {
    const names: string[] = ovStats.names;
    const findStat = (arr: unknown[], metric: string): number | null => {
      const idx = names.indexOf(metric);
      if (idx === -1) return null;
      const n = Number(arr[idx]);
      return Number.isFinite(n) ? Math.round(n) : null;
    };
    for (const split of ovStats.splits) {
      const vals = Array.isArray(split?.stats) ? split.stats : [];
      competitionStats.push({
        competition: String(split?.displayName ?? 'Competición'),
        seasonLabel: formatSeasonLabel(season),
        appearances: findStat(vals, 'starts') ?? findStat(vals, 'appearances'),
        goals: findStat(vals, 'totalGoals'),
        assists: findStat(vals, 'goalAssists'),
        yellowCards: findStat(vals, 'yellowCards'),
        redCards: findStat(vals, 'redCards'),
        shots: findStat(vals, 'totalShots'),
        shotsOnTarget: findStat(vals, 'shotsOnTarget'),
        saves: findStat(vals, 'saves'),
        cleanSheets: findStat(vals, 'cleanSheet'),
      });
    }
  }

  // Aggregate primary season totals from squadPlayer or competitionStats
  const sumMetric = (getter: (row: PlayerCompetitionStatRow) => number | null): number | null => {
    const valid = competitionStats.map(getter).filter((v): v is number => v !== null);
    if (valid.length === 0) return null;
    return valid.reduce((acc, v) => acc + v, 0);
  };

  const recentMatches: PlayerRecentMatchItem[] = [];
  const gameEventsMap = overviewData?.gameLog?.events ?? {};
  const statGroups = overviewData?.gameLog?.statistics ?? [];
  const statNames: string[] = Array.isArray(statGroups?.[0]?.names) ? statGroups[0].names : [];
  const statEvents = Array.isArray(statGroups?.[0]?.events) ? statGroups[0].events : [];
  for (const se of statEvents.slice(0, 8)) {
    const evId = String(se.eventId ?? '');
    const meta = gameEventsMap[evId] ?? {};
    const vals: unknown[] = Array.isArray(se.stats) ? se.stats : [];
    const pickGameStat = (key: string): number | null => {
      const idx = statNames.indexOf(key);
      if (idx === -1) return null;
      const n = Number(vals[idx]);
      return Number.isFinite(n) ? Math.round(n) : null;
    };
    recentMatches.push({
      id: evId || `${Math.random()}`,
      date: meta.gameDate ? String(meta.gameDate).slice(0, 10) : '',
      opponent: String(meta.opponent?.displayName ?? meta.opponent?.abbreviation ?? 'Rival'),
      opponentLogo: toHttpsUrl(meta.opponent?.logo),
      competition: String(meta.leagueName ?? resolvedLeagueCfg?.name ?? 'Competición'),
      result: String(meta.gameResult ?? meta.score ?? '—'),
      started: (pickGameStat('starts') ?? 0) > 0,
      goals: pickGameStat('totalGoals'),
      assists: pickGameStat('goalAssists'),
      yellowCards: pickGameStat('yellowCards'),
      redCards: pickGameStat('redCards'),
    });
  }

  const relatedNews = Array.isArray(overviewData?.news)
    ? overviewData.news.slice(0, 5).map((item: any) => ({
        headline: String(item.headline ?? ''),
        published: item.published ? String(item.published).slice(0, 10) : '',
        url: toHttpsUrl(item.links?.web?.href) ?? undefined,
      }))
    : [];

  const birthParts = [
    athleteData?.birthPlace?.city,
    translateCountryEs(athleteData?.birthPlace?.country),
  ].filter(Boolean);

  const playerItem: WorldPlayerItem = {
    id: String(playerId),
    playerId,
    name: fullName,
    firstName: athleteData?.firstName ? String(athleteData.firstName) : squadPlayer?.firstName,
    lastName: athleteData?.lastName ? String(athleteData.lastName) : squadPlayer?.lastName,
    photo,
    jerseyNumber: Number.isFinite(jerseyRaw) ? jerseyRaw : (squadPlayer?.jerseyNumber ?? null),
    position: posInfo.position,
    positionGroup: posInfo.positionGroup,
    age: typeof athleteData?.age === 'number' ? athleteData.age : (squadPlayer?.age ?? null),
    birthDate: athleteData?.displayDOB
      ? String(athleteData.displayDOB)
      : (squadPlayer?.birthDate ?? null),
    nationality:
      translateCountryEs(athleteData?.citizenship ?? athleteData?.flag?.alt) ??
      squadPlayer?.nationality ??
      null,
    flagUrl: toHttpsUrl(athleteData?.flag?.href) ?? squadPlayer?.flagUrl ?? null,
    height: normalizeHeightMetric(athleteData?.displayHeight) ?? squadPlayer?.height ?? null,
    weight: normalizeWeightMetric(athleteData?.displayWeight) ?? squadPlayer?.weight ?? null,
    teamId: parsedTeamId,
    teamName: String(athleteData?.team?.displayName ?? squadPlayer?.teamName ?? 'Equipo'),
    teamShortCode: String(
      athleteData?.team?.abbreviation ?? squadPlayer?.teamShortCode ?? 'EQP',
    ).slice(0, 4),
    teamLogo: resolvedTeamLogo,
    leagueId: squadPlayer?.leagueId ?? resolvedLeagueCfg?.id ?? leagueId ?? 140,
    leagueName: squadPlayer?.leagueName ?? resolvedLeagueCfg?.name ?? 'Competición',
    leagueLogo: squadPlayer?.leagueLogo ?? null,
    country: squadPlayer?.country ?? resolvedLeagueCfg?.country ?? '',
    season,
    seasonLabel: formatSeasonLabel(season),
    appearances: squadPlayer?.appearances ?? sumMetric((r) => r.appearances),
    minutes: squadPlayer?.minutes ?? null,
    goals: squadPlayer?.goals ?? sumMetric((r) => r.goals),
    assists: squadPlayer?.assists ?? sumMetric((r) => r.assists),
    yellowCards: squadPlayer?.yellowCards ?? sumMetric((r) => r.yellowCards),
    redCards: squadPlayer?.redCards ?? sumMetric((r) => r.redCards),
    saves: squadPlayer?.saves ?? sumMetric((r) => r.saves ?? null),
    cleanSheets: squadPlayer?.cleanSheets ?? sumMetric((r) => r.cleanSheets ?? null),
  };

  // Build real career trajectory from overview team filters + Core API statisticslog
  const careerHistory: PlayerCareerEntry[] = [];
  const filterTeamsMap = new Map<number, { name: string; competitions: string[] }>();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const ovTeamFilter = Array.isArray(overviewData?.statistics?.filters)
    ? // eslint-disable-next-line @typescript-eslint/no-explicit-any
      overviewData.statistics.filters.find((f: any) => f?.name === 'team')
    : null;
  if (Array.isArray(ovTeamFilter?.options)) {
    for (const opt of ovTeamFilter.options) {
      const tid = Number(opt?.value);
      const tName = String(opt?.displayValue ?? '').trim();
      if (!Number.isInteger(tid) || tid <= 0 || !tName) continue;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const comps: string[] = Array.isArray(opt?.menu?.options)
        ? // eslint-disable-next-line @typescript-eslint/no-explicit-any
          opt.menu.options.map((c: any) => String(c?.displayValue ?? c?.shortDisplayValue ?? '')).filter(Boolean)
        : [];
      filterTeamsMap.set(tid, { name: tName, competitions: comps });
    }
  }

  const logByTeam = new Map<number, { years: Set<number>; leagueNames: Set<string>; isNational: boolean }>();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const logEntries: any[] = Array.isArray(statsLogData?.entries) ? statsLogData.entries : [];
  for (const entry of logEntries) {
    const sRef = String(entry?.season?.$ref ?? '');
    const mSeason = sRef.match(/\/leagues\/([^/]+)\/seasons\/(\d{4})/);
    const lSlug = mSeason ? mSeason[1].toLowerCase() : '';
    const year = mSeason ? Number.parseInt(mSeason[2], 10) : 0;
    const isNat = /^fifa\.|^uefa\.(euro|nations)|^conmebol\.america|^caf\.nations|^afc\.asian|^concacaf\.gold/.test(lSlug);
    const lCfg = ESPN_LEAGUES.find((l) => l.slug === lSlug);
    const lLabel = lCfg?.shortName ?? lCfg?.name ?? lSlug.toUpperCase();

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    for (const st of Array.isArray(entry?.statistics) ? entry.statistics : []) {
      const tRef = String(st?.team?.$ref ?? '');
      const mTeam = tRef.match(/\/teams\/(\d+)/);
      const tid = mTeam ? Number.parseInt(mTeam[1], 10) : 0;
      if (!Number.isInteger(tid) || tid <= 0 || !year) continue;
      let bucket = logByTeam.get(tid);
      if (!bucket) {
        bucket = { years: new Set<number>(), leagueNames: new Set<string>(), isNational: isNat };
        logByTeam.set(tid, bucket);
      }
      if (isNat) bucket.isNational = true;
      bucket.years.add(year);
      if (lLabel) bucket.leagueNames.add(lLabel);
    }
  }

  const missingTeamNameIds = Array.from(logByTeam.keys())
    .filter((tid) => !filterTeamsMap.has(tid) && tid !== parsedTeamId)
    .slice(0, 4);
  const resolvedMissingNames = new Map<number, string>();
  if (missingTeamNameIds.length > 0) {
    const allTeamsFast = await getAllTeamsFast(400);
    for (const tid of missingTeamNameIds) {
      const found = allTeamsFast.teams.find((t) => t.id === tid);
      if (found) {
        resolvedMissingNames.set(tid, found.name);
      } else {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const tJson = await fetchJsonSafe<any>(`${ESPN_SITE_BASE}/all/teams/${tid}`, 2000);
        const tName = String(tJson?.team?.displayName ?? tJson?.team?.name ?? '').trim();
        if (tName) resolvedMissingNames.set(tid, tName);
      }
    }
  }

  const allCareerTeamIds = new Set<number>([
    ...Array.from(filterTeamsMap.keys()),
    ...Array.from(logByTeam.keys()),
  ]);

  for (const tid of allCareerTeamIds) {
    const filterInfo = filterTeamsMap.get(tid);
    const logInfo = logByTeam.get(tid);
    const tName =
      filterInfo?.name ??
      resolvedMissingNames.get(tid) ??
      (tid === parsedTeamId ? String(athleteData?.team?.displayName ?? squadPlayer?.teamName ?? '') : '');
    if (!tName) continue;

    const years = logInfo ? Array.from(logInfo.years).sort((a, b) => a - b) : [];
    const yearsLabel =
      years.length === 0
        ? 'Registro activo'
        : years[0] === years[years.length - 1]
          ? `${years[0]}`
          : `${years[0]} – ${years[years.length - 1]}`;
    const comps =
      filterInfo && filterInfo.competitions.length > 0
        ? filterInfo.competitions
        : logInfo
          ? Array.from(logInfo.leagueNames)
          : [];

    careerHistory.push({
      teamId: tid,
      teamName: tName,
      teamLogo: `https://a.espncdn.com/i/teamlogos/soccer/500/${tid}.png`,
      yearsLabel,
      seasonsCount: Math.max(1, years.length),
      competitions: comps.slice(0, 6),
      isNationalTeam: Boolean(logInfo?.isNational),
    });
  }

  careerHistory.sort((a, b) => {
    const aIsCurrent = a.teamId === parsedTeamId ? 1 : 0;
    const bIsCurrent = b.teamId === parsedTeamId ? 1 : 0;
    if (aIsCurrent !== bIsCurrent) return bIsCurrent - aIsCurrent;
    const aMaxYear = Number(a.yearsLabel.slice(-4)) || 0;
    const bMaxYear = Number(b.yearsLabel.slice(-4)) || 0;
    if (aMaxYear !== bMaxYear) return bMaxYear - aMaxYear;
    return b.seasonsCount - a.seasonsCount;
  });

  const payload: PlayerDetailPayload = {
    player: playerItem,
    birthPlace: birthParts.length > 0 ? birthParts.join(', ') : null,
    status: athleteData?.status?.name === 'Active' ? 'Activo' : (athleteData?.status?.name ?? null),
    availableSeasons,
    competitionStats,
    careerHistory,
    recentMatches,
    relatedNews,
  };

  playerProfileCache.set(cacheKey, { expiresAt: Date.now() + 900_000, data: payload });
  return {
    source: 'espn',
    notice: `Ficha oficial de ${playerItem.name} (${playerItem.teamName}) · Temporada ${formatSeasonLabel(season)}.`,
    updatedAt: new Date().toISOString(),
    data: payload,
  };
}
