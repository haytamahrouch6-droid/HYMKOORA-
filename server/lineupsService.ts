import type {
  ApiEnvelope,
  LineupMatchItem,
  LineupStatus,
  LineupsDirectoryPayload,
  Match,
  PlayerLineup,
  TeamLineup,
  WorldPlayerItem,
} from '../src/types/football.ts';
import { getFixtures, getMatchDetail, getUpcomingFixtures } from './footballService.ts';
import { getTeamSquad, resolveFootballerPhotoFromWiki } from './playersDirectoryService.ts';

interface MemCacheEntry<T> {
  expiresAt: number;
  data: T;
}

const lineupItemCache = new Map<number, MemCacheEntry<LineupMatchItem>>();
const directoryCache = new Map<string, MemCacheEntry<ApiEnvelope<LineupsDirectoryPayload>>>();
const confirmedTimeCache = new Map<number, string>();

const LIVE_SHORTS = new Set(['LIVE', '1H', 'HT', '2H', 'ET', 'P']);
const FINISHED_SHORTS = new Set(['FT', 'AET', 'PEN']);

const PRIORITY_LEAGUE_IDS = new Set([
  140, // LaLiga
  39, // Premier League
  78, // Bundesliga
  135, // Serie A
  61, // Ligue 1
  2, // Champions League
  3, // Europa League
  253, // MLS
  307, // Saudi Pro League
  200, // Botola Pro
]);

function normalizeText(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getMadridDateOffset(daysOffset: number): string {
  const madridToday = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Madrid',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  if (daysOffset === 0) return madridToday;
  const dt = new Date(`${madridToday}T12:00:00`);
  dt.setDate(dt.getDate() + daysOffset);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

function formatMadridTime(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return null;
  return new Intl.DateTimeFormat('es-ES', {
    timeZone: 'Europe/Madrid',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(dt);
}

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([
    promise.catch(() => fallback),
    new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms)),
  ]);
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

function mapGroupToPos(group: WorldPlayerItem['positionGroup']): PlayerLineup['pos'] {
  if (group === 'Porteros') return 'G';
  if (group === 'Defensas') return 'D';
  if (group === 'Delanteros') return 'F';
  return 'M';
}

function mapShortName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length <= 1) return fullName;
  return `${parts[0].charAt(0)}. ${parts.slice(1).join(' ')}`;
}

function buildProbableLineupFromSquad(
  teamId: number,
  squad: WorldPlayerItem[],
  coachName: string,
  primaryColor?: string,
  secondaryColor?: string,
): TeamLineup | null {
  if (squad.length < 11) return null;

  const sorted = [...squad].sort((a, b) => {
    const appDiff = (b.appearances ?? 0) - (a.appearances ?? 0);
    if (appDiff !== 0) return appDiff;
    const minDiff = (b.minutes ?? 0) - (a.minutes ?? 0);
    if (minDiff !== 0) return minDiff;
    const photoDiff = (b.photo ? 1 : 0) - (a.photo ? 1 : 0);
    if (photoDiff !== 0) return photoDiff;
    return (a.jerseyNumber ?? 99) - (b.jerseyNumber ?? 99);
  });

  const gks = sorted.filter((p) => p.positionGroup === 'Porteros');
  const defs = sorted.filter((p) => p.positionGroup === 'Defensas');
  const mids = sorted.filter((p) => p.positionGroup === 'Centrocampistas');
  const fwds = sorted.filter((p) => p.positionGroup === 'Delanteros');

  const chosen: WorldPlayerItem[] = [];
  const chosenIds = new Set<string>();
  const pickOne = (arr: WorldPlayerItem[]) => {
    for (const item of arr) {
      const key = `${item.playerId || item.name}`;
      if (!chosenIds.has(key)) {
        chosenIds.add(key);
        chosen.push(item);
        return true;
      }
    }
    return false;
  };

  // Pick 1 GK
  if (!pickOne(gks)) pickOne(sorted);
  // Pick 4 Defenders
  let dCount = 0;
  for (let i = 0; i < 4; i++) {
    if (pickOne(defs)) dCount++;
  }
  // Pick 3 Midfielders
  let mCount = 0;
  for (let i = 0; i < 3; i++) {
    if (pickOne(mids)) mCount++;
  }
  // Pick 3 Forwards
  let fCount = 0;
  for (let i = 0; i < 3; i++) {
    if (pickOne(fwds)) fCount++;
  }
  // Fill any missing slots up to 11 from remaining squad
  while (chosen.length < 11) {
    if (!pickOne(sorted)) break;
  }
  if (chosen.length < 11) return null;

  const remainingOutfield = chosen.length - 1;
  const formation =
    dCount + mCount + fCount === remainingOutfield && dCount > 0 && mCount > 0 && fCount > 0
      ? `${dCount}-${mCount}-${fCount}`
      : '4-3-3';

  const toLineupPlayer = (p: WorldPlayerItem, idx: number): PlayerLineup => ({
    id: p.playerId || idx + 1,
    number: p.jerseyNumber ?? 0,
    name: p.name,
    shortName: mapShortName(p.name),
    photo: p.photo ?? null,
    pos: mapGroupToPos(p.positionGroup),
    positionAbbr:
      p.positionGroup === 'Porteros'
        ? 'POR'
        : p.positionGroup === 'Defensas'
          ? 'DEF'
          : p.positionGroup === 'Delanteros'
            ? 'DEL'
            : 'MED',
    formationPlace: idx + 1,
  });

  const startXI = chosen.map((p, idx) => toLineupPlayer(p, idx));
  const substitutes = sorted
    .filter((p) => !chosenIds.has(`${p.playerId || p.name}`))
    .slice(0, 12)
    .map((p, idx) => toLineupPlayer(p, 100 + idx));

  return {
    teamId,
    formation,
    coach: coachName || 'Cuerpo técnico',
    confirmed: false,
    status: 'PROBABLE',
    confirmedAt: null,
    primaryColor,
    secondaryColor,
    startXI,
    substitutes,
  };
}

async function enrichTeamLineupPhotosAndCoach(
  lineup: TeamLineup,
  teamId: number,
  enrichWikiMissing: boolean,
): Promise<TeamLineup> {
  const squadRes = await withTimeout(getTeamSquad(teamId), 3800, null);
  const squadPlayers = squadRes?.data?.players ?? [];
  const byId = new Map<number, WorldPlayerItem>();
  const byName = new Map<string, WorldPlayerItem>();

  for (const sp of squadPlayers) {
    if (sp.playerId > 0) byId.set(sp.playerId, sp);
    byName.set(normalizeText(sp.name), sp);
  }

  const enrichPlayer = (p: PlayerLineup): PlayerLineup => {
    if (p.photo) return p;
    const matchById = p.id > 0 ? byId.get(p.id) : undefined;
    const matchByName = byName.get(normalizeText(p.name));
    const lastToken = normalizeText(p.name).split(' ').slice(-1)[0];
    const matchByLast =
      !matchById && !matchByName && lastToken && lastToken.length >= 4
        ? squadPlayers.find(
            (sp) =>
              normalizeText(sp.name).endsWith(lastToken) &&
              (p.number === 0 || sp.jerseyNumber === p.number),
          )
        : undefined;
    const hit = matchById ?? matchByName ?? matchByLast;
    return {
      ...p,
      photo: hit?.photo ?? p.photo ?? null,
    };
  };

  const startXI = lineup.startXI.map(enrichPlayer);
  const substitutes = lineup.substitutes.map(enrichPlayer);

  if (enrichWikiMissing) {
    const missingStarters = startXI.filter((p) => !p.photo && p.name.includes(' '));
    if (missingStarters.length > 0) {
      await Promise.race([
        runPool(missingStarters, 12, async (p) => {
          const wiki = await resolveFootballerPhotoFromWiki(p.name);
          if (wiki) p.photo = wiki;
        }),
        new Promise<void>((resolve) => setTimeout(resolve, 3200)),
      ]);
    }
  }

  const squadCoach = squadRes?.data?.team?.coach?.trim();
  const coach =
    lineup.coach && lineup.coach !== 'Cuerpo técnico' && lineup.coach !== 'Entrenador'
      ? lineup.coach
      : squadCoach || lineup.coach || 'Cuerpo técnico';

  return {
    ...lineup,
    coach,
    startXI,
    substitutes,
    unavailablePlayers: lineup.unavailablePlayers,
  };
}

export async function enrichMatchLineups(match: Match): Promise<Match> {
  if (!match.lineups) return match;
  const [home, away] = await Promise.all([
    enrichTeamLineupPhotosAndCoach(match.lineups.home, match.homeTeam.id, true),
    enrichTeamLineupPhotosAndCoach(match.lineups.away, match.awayTeam.id, true),
  ]);
  return {
    ...match,
    lineups: { home, away },
  };
}

async function resolveProbableTeamLineup(
  teamId: number,
  recentMatches: { id: number }[] | undefined,
  primaryColor?: string,
  secondaryColor?: string,
): Promise<{ lineup: TeamLineup | null; sourceTag: 'last-xi' | 'squad' | null }> {
  // 1. Check team's latest official match from API teamForm for its last real confirmed XI
  if (Array.isArray(recentMatches) && recentMatches.length > 0) {
    for (const prev of recentMatches.slice(0, 2)) {
      if (!prev.id || prev.id <= 0) continue;
      const prevDetail = await withTimeout(getMatchDetail(prev.id), 3200, null);
      const prevMatch = prevDetail?.data;
      if (!prevMatch?.lineups) continue;
      const candidate =
        prevMatch.lineups.home.teamId === teamId
          ? prevMatch.lineups.home
          : prevMatch.lineups.away.teamId === teamId
            ? prevMatch.lineups.away
            : null;
      if (candidate && candidate.startXI.length === 11) {
        const enriched = await enrichTeamLineupPhotosAndCoach(
          {
            ...candidate,
            confirmed: false,
            status: 'PROBABLE',
            confirmedAt: null,
            startXI: candidate.startXI.map((p) => ({
              ...p,
              goals: 0,
              assists: 0,
              yellowCards: 0,
              redCards: 0,
              saves: 0,
              subbedIn: false,
              subbedOut: false,
            })),
            substitutes: candidate.substitutes.map((p) => ({
              ...p,
              goals: 0,
              assists: 0,
              yellowCards: 0,
              redCards: 0,
              saves: 0,
              subbedIn: false,
              subbedOut: false,
            })),
          },
          teamId,
          true,
        );
        return { lineup: enriched, sourceTag: 'last-xi' };
      }
    }
  }

  // 2. Fallback to current official squad from API sorted by real appearances
  const squadRes = await withTimeout(getTeamSquad(teamId), 4200, null);
  const players = squadRes?.data?.players ?? [];
  const coach = squadRes?.data?.team?.coach ?? 'Cuerpo técnico';
  const built = buildProbableLineupFromSquad(teamId, players, coach, primaryColor, secondaryColor);
  if (built) {
    return { lineup: built, sourceTag: 'squad' };
  }

  return { lineup: null, sourceTag: null };
}

function buildPendingSummary(match: Match): LineupMatchItem {
  return {
    matchId: match.id,
    date: match.date,
    kickoffIso: match.kickoffIso,
    kickoffTime: match.kickoffTime,
    statusShort: match.statusShort,
    statusLabel: match.statusLabel,
    elapsed: match.elapsed,
    leagueId: match.leagueId,
    leagueName: match.leagueName,
    leagueCountry: match.leagueCountry,
    leagueLogo: match.leagueLogo,
    venue: match.venue,
    homeTeam: match.homeTeam,
    awayTeam: match.awayTeam,
    homeScore: match.homeScore,
    awayScore: match.awayScore,
    lineupStatus: 'PENDING',
    confirmedAt: null,
    confirmedTimeSpain: null,
    lineupNote:
      FINISHED_SHORTS.has(match.statusShort)
        ? 'Alineación no reportada por el proveedor para este encuentro.'
        : 'Alineación pendiente de confirmación oficial (~60 min antes del inicio).',
    homeFormation: match.lineups?.home?.formation ?? null,
    awayFormation: match.lineups?.away?.formation ?? null,
    homeCoach: match.lineups?.home?.coach ?? null,
    awayCoach: match.lineups?.away?.coach ?? null,
  };
}

export async function resolveMatchLineupDetail(
  matchId: number,
  options?: { enrichPhotos?: boolean; bypassCache?: boolean; allowProbableLookup?: boolean },
): Promise<LineupMatchItem | null> {
  const enrichPhotos = options?.enrichPhotos ?? true;
  const allowProbableLookup = options?.allowProbableLookup ?? true;
  const cached = lineupItemCache.get(matchId);
  if (
    !options?.bypassCache &&
    cached &&
    Date.now() < cached.expiresAt &&
    (!enrichPhotos || Boolean(cached.data.lineups))
  ) {
    return cached.data;
  }

  const detailEnv = await withTimeout(getMatchDetail(matchId), 6000, null);
  const match = detailEnv?.data;
  if (!match) return null;

  const hasConfirmed = Boolean(
    match.lineups &&
      match.lineups.home.startXI.length === 11 &&
      match.lineups.away.startXI.length === 11,
  );

  if (hasConfirmed && match.lineups) {
    let observedAt = confirmedTimeCache.get(matchId);
    if (!observedAt) {
      observedAt = match.clockUpdatedAt || new Date().toISOString();
      confirmedTimeCache.set(matchId, observedAt);
    }
    const confirmedTimeSpain = formatMadridTime(observedAt);

    const [homeEnriched, awayEnriched] = await Promise.all([
      enrichTeamLineupPhotosAndCoach(
        {
          ...match.lineups.home,
          confirmed: true,
          status: 'CONFIRMED',
          confirmedAt: observedAt,
        },
        match.homeTeam.id,
        enrichPhotos,
      ),
      enrichTeamLineupPhotosAndCoach(
        {
          ...match.lineups.away,
          confirmed: true,
          status: 'CONFIRMED',
          confirmedAt: observedAt,
        },
        match.awayTeam.id,
        enrichPhotos,
      ),
    ]);

    const item: LineupMatchItem = {
      matchId: match.id,
      date: match.date,
      kickoffIso: match.kickoffIso,
      kickoffTime: match.kickoffTime,
      statusShort: match.statusShort,
      statusLabel: match.statusLabel,
      elapsed: match.elapsed,
      leagueId: match.leagueId,
      leagueName: match.leagueName,
      leagueCountry: match.leagueCountry,
      leagueLogo: match.leagueLogo,
      venue: match.venue,
      homeTeam: match.homeTeam,
      awayTeam: match.awayTeam,
      homeScore: match.homeScore,
      awayScore: match.awayScore,
      lineupStatus: 'CONFIRMED',
      confirmedAt: observedAt,
      confirmedTimeSpain,
      lineupNote: 'Alineaciones oficiales confirmadas.',
      homeFormation: homeEnriched.formation,
      awayFormation: awayEnriched.formation,
      homeCoach: homeEnriched.coach,
      awayCoach: awayEnriched.coach,
      lineups: {
        home: homeEnriched,
        away: awayEnriched,
      },
    };

    const ttl = LIVE_SHORTS.has(match.statusShort) ? 35_000 : 600_000;
    lineupItemCache.set(matchId, { expiresAt: Date.now() + ttl, data: item });
    return item;
  }

  // If match has not started yet (NS), try real probable XI from last official match or season squad
  if (match.statusShort === 'NS' && allowProbableLookup) {
    const [homeProb, awayProb] = await Promise.all([
      resolveProbableTeamLineup(
        match.homeTeam.id,
        match.teamForm?.home,
        match.homeTeam.primaryColor,
        match.homeTeam.secondaryColor,
      ),
      resolveProbableTeamLineup(
        match.awayTeam.id,
        match.teamForm?.away,
        match.awayTeam.primaryColor,
        match.awayTeam.secondaryColor,
      ),
    ]);

    if (homeProb.lineup && awayProb.lineup) {
      const item: LineupMatchItem = {
        matchId: match.id,
        date: match.date,
        kickoffIso: match.kickoffIso,
        kickoffTime: match.kickoffTime,
        statusShort: match.statusShort,
        statusLabel: match.statusLabel,
        elapsed: match.elapsed,
        leagueId: match.leagueId,
        leagueName: match.leagueName,
        leagueCountry: match.leagueCountry,
        leagueLogo: match.leagueLogo,
        venue: match.venue,
        homeTeam: match.homeTeam,
        awayTeam: match.awayTeam,
        homeScore: match.homeScore,
        awayScore: match.awayScore,
        lineupStatus: 'PROBABLE',
        confirmedAt: null,
        confirmedTimeSpain: null,
        lineupNote:
          'Alineación probable calculada con los últimos onces oficiales y plantillas reales de la API. Pendiente de confirmación oficial (~60 min antes del partido).',
        homeFormation: homeProb.lineup.formation,
        awayFormation: awayProb.lineup.formation,
        homeCoach: homeProb.lineup.coach,
        awayCoach: awayProb.lineup.coach,
        lineups: {
          home: homeProb.lineup,
          away: awayProb.lineup,
        },
      };
      lineupItemCache.set(matchId, { expiresAt: Date.now() + 90_000, data: item });
      return item;
    }
  }

  const pending = buildPendingSummary(match);
  lineupItemCache.set(matchId, {
    expiresAt: Date.now() + (match.statusShort === 'NS' ? 45_000 : 300_000),
    data: pending,
  });
  return pending;
}

export async function getLineupsDirectory(params: {
  leagueId?: number | 'all';
  status?: string;
  search?: string;
  selectedId?: number;
  bypassCache?: boolean;
} = {}): Promise<ApiEnvelope<LineupsDirectoryPayload>> {
  const dirKey = `${params.leagueId ?? 'all'}:${params.status ?? 'ALL'}:${(params.search ?? '').toLowerCase()}:${params.selectedId ?? 0}`;
  const dirCached = directoryCache.get(dirKey);
  if (!params.bypassCache && dirCached && Date.now() < dirCached.expiresAt) {
    return dirCached.data;
  }

  const todayIso = getMadridDateOffset(0);
  const yesterdayIso = getMadridDateOffset(-1);

  const [todayEnv, yesterdayEnv, upcomingEnv] = await Promise.all([
    withTimeout(getFixtures({ date: todayIso, bypassCache: params.bypassCache }), 12000, {
      source: 'espn' as const,
      updatedAt: new Date().toISOString(),
      data: [],
    }),
    withTimeout(getFixtures({ date: yesterdayIso }), 11000, {
      source: 'espn' as const,
      updatedAt: new Date().toISOString(),
      data: [],
    }),
    withTimeout(getUpcomingFixtures(), 11000, {
      source: 'espn' as const,
      updatedAt: new Date().toISOString(),
      data: [],
    }),
  ]);

  const rawById = new Map<number, Match>();
  for (const m of [...todayEnv.data, ...upcomingEnv.data, ...yesterdayEnv.data]) {
    if (!rawById.has(m.id)) {
      rawById.set(m.id, m);
    }
  }

  const allRaw = Array.from(rawById.values());

  // Score and sort candidates so live, top leagues, today, and recent confirmed matches appear prominently
  const scoreMatch = (m: Match): number => {
    let s = 0;
    if (LIVE_SHORTS.has(m.statusShort)) s += 500;
    if (m.date === todayIso) s += 200;
    if (PRIORITY_LEAGUE_IDS.has(m.leagueId)) s += 120;
    if (FINISHED_SHORTS.has(m.statusShort)) s += 60;
    if (m.date === yesterdayIso && PRIORITY_LEAGUE_IDS.has(m.leagueId)) s += 90;
    return s;
  };
  allRaw.sort((a, b) => scoreMatch(b) - scoreMatch(a));

  // Build competition counts across all available matches
  const compMap = new Map<number, { id: number; name: string; country: string; count: number }>();
  for (const m of allRaw) {
    const prev = compMap.get(m.leagueId);
    if (prev) {
      prev.count += 1;
    } else {
      compMap.set(m.leagueId, {
        id: m.leagueId,
        name: m.leagueName,
        country: m.leagueCountry,
        count: 1,
      });
    }
  }
  const competitions = Array.from(compMap.values()).sort((a, b) => {
    const ap = PRIORITY_LEAGUE_IDS.has(a.id) ? 1 : 0;
    const bp = PRIORITY_LEAGUE_IDS.has(b.id) ? 1 : 0;
    if (ap !== bp) return bp - ap;
    return b.count - a.count || a.name.localeCompare(b.name, 'es');
  });

  // Apply league & search pre-filter before resolving detailed lineups
  let candidates = allRaw;
  if (params.leagueId && params.leagueId !== 'all') {
    candidates = candidates.filter((m) => m.leagueId === params.leagueId);
  }
  const cleanSearch = normalizeText(params.search ?? '');
  if (cleanSearch) {
    candidates = candidates.filter((m) =>
      normalizeText(`${m.homeTeam.name} ${m.awayTeam.name} ${m.leagueName} ${m.leagueCountry}`).includes(
        cleanSearch,
      ),
    );
  }

  // Probe top prioritized matches quickly; only run deep probable-XI squad lookups on top 4 priority NS fixtures
  const probeLimit = Math.min(candidates.length, 10);
  const toProbe = candidates.slice(0, probeLimit);
  let probableProbeCount = 0;
  const resolvedList = await runPool(toProbe, 4, async (m) => {
    const canProbable =
      m.statusShort === 'NS' && PRIORITY_LEAGUE_IDS.has(m.leagueId) && probableProbeCount < 4;
    if (canProbable) probableProbeCount++;
    const resolved = await resolveMatchLineupDetail(m.id, {
      enrichPhotos: false,
      allowProbableLookup: canProbable,
      bypassCache: params.bypassCache,
    });
    return resolved ?? buildPendingSummary(m);
  });

  const resolvedMap = new Map<number, LineupMatchItem>();
  for (const item of resolvedList) {
    resolvedMap.set(item.matchId, item);
  }

  let items: LineupMatchItem[] = candidates.slice(0, 60).map((m) => {
    const cached = lineupItemCache.get(m.id)?.data;
    return resolvedMap.get(m.id) ?? cached ?? buildPendingSummary(m);
  });

  const counts = {
    total: items.length,
    confirmed: items.filter((i) => i.lineupStatus === 'CONFIRMED').length,
    probable: items.filter((i) => i.lineupStatus === 'PROBABLE').length,
    pending: items.filter((i) => i.lineupStatus === 'PENDING').length,
  };

  // Optional status filter ('CONFIRMED' | 'PROBABLE' | 'PENDING')
  const reqStatus = (params.status ?? '').toUpperCase();
  if (reqStatus === 'CONFIRMED' || reqStatus === 'PROBABLE' || reqStatus === 'PENDING') {
    items = items.filter((i) => i.lineupStatus === reqStatus);
  }

  // Sort final items: confirmed first, then probable, then pending, preserving live priority
  const statusRank: Record<LineupStatus, number> = {
    CONFIRMED: 0,
    PROBABLE: 1,
    PENDING: 2,
  };
  items.sort((a, b) => {
    const aLive = LIVE_SHORTS.has(a.statusShort) ? 0 : 1;
    const bLive = LIVE_SHORTS.has(b.statusShort) ? 0 : 1;
    if (aLive !== bLive) return aLive - bLive;
    const sr = statusRank[a.lineupStatus] - statusRank[b.lineupStatus];
    if (sr !== 0) return sr;
    return a.kickoffIso.localeCompare(b.kickoffIso);
  });

  const targetMatchId =
    params.selectedId && items.some((i) => i.matchId === params.selectedId)
      ? params.selectedId
      : items[0]?.matchId;

  let selectedMatchDetail: LineupMatchItem | null = null;
  if (targetMatchId) {
    selectedMatchDetail = await resolveMatchLineupDetail(targetMatchId, {
      enrichPhotos: true,
      bypassCache: params.bypassCache,
    });
    if (selectedMatchDetail) {
      items = items.map((it) => (it.matchId === selectedMatchDetail!.matchId ? selectedMatchDetail! : it));
    }
  }

  const envelope: ApiEnvelope<LineupsDirectoryPayload> = {
    source: todayEnv.source,
    updatedAt: new Date().toISOString(),
    notice:
      'Alineaciones oficiales, onces probables de plantillas reales y horarios oficiales vía API autorizada.',
    data: {
      matches: items,
      selectedMatchDetail,
      competitions,
      counts,
    },
  };
  if (items.length > 0 || cleanSearch.length > 0 || (params.leagueId && params.leagueId !== 'all')) {
    directoryCache.set(dirKey, { expiresAt: Date.now() + 25_000, data: envelope });
  }
  return envelope;
}
