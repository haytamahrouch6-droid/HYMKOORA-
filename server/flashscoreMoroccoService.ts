import type {
  League,
  LeagueDetailPayload,
  Match,
  MatchEvent,
  MatchStatItem,
  MatchStatusShort,
  StandingRow,
  TeamDetailPayload,
  TeamSummary,
} from '../src/types/football.ts';

const FS_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  'Accept-Language': 'es-ES,es;q=0.9,en;q=0.8',
  'X-Fsign': 'SW9D1eZo',
  Referer: 'https://www.flashscore.es/',
};

const FS_IMG_BASE = 'https://static.flashscore.com/res/image/data/';

interface MoroccoLeagueMeta {
  id: 200 | 201 | 202;
  name: string;
  shortName: string;
  slugUrl: string;
  templateId: string;
  category: League['category'];
  standingsSupported: boolean;
}

const MOROCCO_CONFIGS: MoroccoLeagueMeta[] = [
  {
    id: 200,
    name: 'Botola Pro Inwi',
    shortName: 'Botola Pro',
    slugUrl: 'https://www.flashscore.es/futbol/marruecos/botola-gnfe1/partidos/',
    templateId: 'SWk4muv7',
    category: 'top-leagues',
    standingsSupported: true,
  },
  {
    id: 201,
    name: 'Botola 2',
    shortName: 'Botola 2',
    slugUrl: 'https://www.flashscore.es/futbol/marruecos/botola-2/partidos/',
    templateId: 'xvpyvF04',
    category: 'cups',
    standingsSupported: true,
  },
  {
    id: 202,
    name: 'Copa del Trono (Marruecos)',
    shortName: 'Copa de Marruecos',
    slugUrl: 'https://www.flashscore.es/futbol/marruecos/coupe-du-trone/partidos/',
    templateId: 'bmoXveob',
    category: 'cups',
    standingsSupported: false,
  },
];

interface CachedMoroccoLeague {
  expiresAt: number;
  payload: LeagueDetailPayload;
}

const leagueCache = new Map<number, CachedMoroccoLeague>();
const lastGoodLeague = new Map<number, LeagueDetailPayload>();
const leagueInFlight = new Map<number, Promise<LeagueDetailPayload>>();
const numericToFsMatch = new Map<number, { fsId: string; match: Match }>();
const numericToFsTeam = new Map<number, TeamSummary>();

function stableNumericId(prefixBase: number, key: string): number {
  let hash = 2166136261;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return prefixBase + ((hash >>> 0) % 89_000_000);
}

function getMadridDateAndTime(tsSeconds: number): { iso: string; date: string; time: string } {
  const d = new Date(tsSeconds * 1000);
  const date = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Madrid',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
  const time = new Intl.DateTimeFormat('es-ES', {
    timeZone: 'Europe/Madrid',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);
  return { iso: d.toISOString(), date, time };
}

function makeShortCode(name: string, rawCode?: string): string {
  const clean = (rawCode ?? '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (clean.length >= 2 && clean.length <= 4) return clean;
  const words = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9\s]/g, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length >= 2) {
    return (words[0][0] + words[1].slice(0, 2)).toUpperCase();
  }
  return (words[0] ?? 'MAR').slice(0, 3).toUpperCase();
}

function parseFlashscoreFields(chunk: string): Record<string, string> {
  const map: Record<string, string> = {};
  for (const part of chunk.split('¬')) {
    const idx = part.indexOf('÷');
    if (idx <= 0) continue;
    const k = part.slice(0, idx);
    const v = part.slice(idx + 1);
    if (!(k in map)) map[k] = v;
  }
  return map;
}

function resolveStatus(ab?: string, ac?: string): {
  statusShort: MatchStatusShort;
  statusLabel: string;
} {
  if (ab === '2') {
    if (ac === '38' || ac === '10') return { statusShort: 'HT', statusLabel: 'Descanso' };
    if (ac === '12') return { statusShort: '1H', statusLabel: '1.ª Parte' };
    if (ac === '13') return { statusShort: '2H', statusLabel: '2.ª Parte' };
    if (ac === '6' || ac === '7' || ac === '14') return { statusShort: 'ET', statusLabel: 'Prórroga' };
    if (ac === '8' || ac === '15') return { statusShort: 'P', statusLabel: 'Penaltis' };
    return { statusShort: 'LIVE', statusLabel: 'En directo' };
  }
  if (ab === '3') {
    if (ac === '10' || ac === '11') return { statusShort: 'AET', statusLabel: 'Final Prórroga' };
    if (ac === '9') return { statusShort: 'PEN', statusLabel: 'Final Penaltis' };
    return { statusShort: 'FT', statusLabel: 'Final' };
  }
  if (ab === '4' || ab === '36') return { statusShort: 'PST', statusLabel: 'Aplazado' };
  if (ab === '5') return { statusShort: 'CANC', statusLabel: 'Cancelado' };
  return { statusShort: 'NS', statusLabel: 'Programado' };
}

function toCrestUrl(raw?: string): string | undefined {
  if (!raw || !raw.trim()) return undefined;
  if (raw.startsWith('http://') || raw.startsWith('https://')) return raw;
  return `${FS_IMG_BASE}${raw.trim()}`;
}

function parseElapsedFromFields(fields: Record<string, string>, statusShort: MatchStatusShort): number | null {
  if (!['LIVE', '1H', 'HT', '2H', 'ET', 'P'].includes(statusShort)) return null;
  if (statusShort === 'HT') return 45;
  const bx = Number(fields.BX);
  if (Number.isFinite(bx) && bx > 0 && bx <= 130) return bx;
  const ao = Number(fields.AO);
  if (Number.isFinite(ao) && ao > 1_000_000_000) {
    const mins = Math.max(1, Math.min(125, Math.floor((Date.now() / 1000 - ao) / 60)));
    return mins;
  }
  return null;
}

function extractInitialFeeds(html: string): Record<string, string> {
  const feeds: Record<string, string> = {};
  const re = /cjs\.initialFeeds\[(["'])([^"']+)\1\]\s*=\s*\{[\s\S]*?data:\s*`([\s\S]*?)`/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    const key = m[2];
    const data = m[3];
    if (key && data) {
      feeds[key] = data;
    }
  }
  return feeds;
}

function parseEventsFromFeedString(
  rawFeed: string,
  leagueCfg: MoroccoLeagueMeta,
  fallbackLeagueLogo?: string,
): { matches: Match[]; leagueLogo?: string } {
  if (!rawFeed || !rawFeed.includes('AA÷')) return { matches: [], leagueLogo: fallbackLeagueLogo };

  let leagueLogo = fallbackLeagueLogo;
  const headerChunk = rawFeed.split('~AA÷')[0] ?? '';
  const headerFields = parseFlashscoreFields(headerChunk);
  if (headerFields.OAJ) {
    leagueLogo = toCrestUrl(headerFields.OAJ) ?? leagueLogo;
  }

  const matches: Match[] = [];
  const chunks = rawFeed.split('~AA÷').slice(1);
  for (const chunk of chunks) {
    const fields = parseFlashscoreFields(`AA÷${chunk}`);
    const fsId = fields.AA;
    const ts = Number(fields.AD);
    if (!fsId || !Number.isFinite(ts) || ts <= 0) continue;

    const homeName = (fields.AE || fields.CX || 'Local').trim();
    const awayName = (fields.AF || 'Visitante').trim();
    const homeFsKey = fields.PX || fields.JA || homeName;
    const awayFsKey = fields.PY || fields.JB || awayName;
    const homeId = stableNumericId(800_000_000, `team:${homeFsKey}`);
    const awayId = stableNumericId(800_000_000, `team:${awayFsKey}`);
    const matchId = stableNumericId(900_000_000, `match:${fsId}`);

    const homeLogo = toCrestUrl(fields.OA);
    const awayLogo = toCrestUrl(fields.OB);

    const status = resolveStatus(fields.AB, fields.AC);
    const isUnstarted = status.statusShort === 'NS' || status.statusShort === 'PST' || status.statusShort === 'CANC';

    const parsedHomeScore = fields.AG !== undefined && fields.AG !== '' ? Number(fields.AG) : null;
    const parsedAwayScore = fields.AH !== undefined && fields.AH !== '' ? Number(fields.AH) : null;
    const homeScore = !isUnstarted && parsedHomeScore !== null && Number.isFinite(parsedHomeScore) ? parsedHomeScore : null;
    const awayScore = !isUnstarted && parsedAwayScore !== null && Number.isFinite(parsedAwayScore) ? parsedAwayScore : null;

    const homeWinner =
      status.statusShort === 'FT' || status.statusShort === 'AET' || status.statusShort === 'PEN'
        ? homeScore !== null && awayScore !== null
          ? homeScore > awayScore
            ? true
            : homeScore < awayScore
              ? false
              : null
          : null
        : null;
    const awayWinner =
      homeWinner === true ? false : homeWinner === false ? true : null;

    const dt = getMadridDateAndTime(ts);
    const homeShort = makeShortCode(homeName, fields.WM);
    const awayShort = makeShortCode(awayName, fields.WN);

    const htHome = fields.BA !== undefined && fields.BA !== '' ? Number(fields.BA) : null;
    const htAway = fields.BB !== undefined && fields.BB !== '' ? Number(fields.BB) : null;

    const match: Match = {
      id: matchId,
      date: dt.date,
      kickoffIso: dt.iso,
      kickoffTime: dt.time,
      round: fields.ER || leagueCfg.shortName,
      venue: 'Estadio por confirmar',
      city: '',
      referee: 'Por designar',
      statusShort: status.statusShort,
      statusLabel: status.statusLabel,
      elapsed: parseElapsedFromFields(fields, status.statusShort),
      elapsedExtra: null,
      clockUpdatedAt: new Date().toISOString(),
      leagueId: leagueCfg.id,
      leagueName: leagueCfg.name,
      leagueCountry: 'Marruecos',
      leagueLogo,
      homeTeam: {
        id: homeId,
        name: homeName,
        shortCode: homeShort,
        logo: homeLogo,
        primaryColor: '#C1272D',
        secondaryColor: '#006233',
        winner: homeWinner,
      },
      awayTeam: {
        id: awayId,
        name: awayName,
        shortCode: awayShort,
        logo: awayLogo,
        primaryColor: '#006233',
        secondaryColor: '#0F172A',
        winner: awayWinner,
      },
      homeScore,
      awayScore,
      halftimeScore:
        htHome !== null && htAway !== null && Number.isFinite(htHome) && Number.isFinite(htAway)
          ? { home: htHome, away: htAway }
          : undefined,
    };

    matches.push(match);
    numericToFsMatch.set(matchId, { fsId, match });

    const existingHome = numericToFsTeam.get(homeId);
    if (!existingHome || (!existingHome.logo && homeLogo)) {
      numericToFsTeam.set(homeId, {
        id: homeId,
        name: homeName,
        shortCode: homeShort,
        country: 'Marruecos',
        logo: homeLogo,
        primaryColor: '#C1272D',
        secondaryColor: '#006233',
        venue: '',
        city: '',
        coach: '',
        founded: 1900,
        leagueId: leagueCfg.id,
        leagueName: leagueCfg.name,
      });
    }

    const existingAway = numericToFsTeam.get(awayId);
    if (!existingAway || (!existingAway.logo && awayLogo)) {
      numericToFsTeam.set(awayId, {
        id: awayId,
        name: awayName,
        shortCode: awayShort,
        country: 'Marruecos',
        logo: awayLogo,
        primaryColor: '#006233',
        secondaryColor: '#0F172A',
        venue: '',
        city: '',
        coach: '',
        founded: 1900,
        leagueId: leagueCfg.id,
        leagueName: leagueCfg.name,
      });
    }
  }

  return { matches, leagueLogo };
}

async function fetchTextSafe(url: string, timeoutMs = 12000, retries = 1): Promise<string | null> {
  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, { headers: FS_HEADERS, signal: controller.signal });
      if (res.ok) {
        return await res.text();
      }
    } catch {
      // retry below
    } finally {
      clearTimeout(timer);
    }
    if (attempt < retries) {
      await new Promise((r) => setTimeout(r, 350));
    }
  }
  return null;
}

async function fetchDailyMoroccoMatchesFromFeed(
  leagueCfg: MoroccoLeagueMeta,
  dayOffsets: number[],
): Promise<Match[]> {
  const results = await Promise.all(
    dayOffsets.map((off) => fetchTextSafe(`https://www.flashscore.es/x/feed/f_1_${off}_1_es_1`, 8000, 0)),
  );
  const found: Match[] = [];
  for (const txt of results) {
    if (!txt || !txt.includes(`ZEE÷${leagueCfg.templateId}`)) continue;
    const sections = txt.split('~ZA÷');
    for (const sec of sections) {
      if (!sec.includes(`ZEE÷${leagueCfg.templateId}`)) continue;
      const parsed = parseEventsFromFeedString(`~ZA÷${sec}`, leagueCfg);
      found.push(...parsed.matches);
    }
  }
  return found;
}

export async function getFlashscoreMoroccoLeagueDetail(
  leagueId: 200 | 201 | 202,
): Promise<LeagueDetailPayload> {
  const cached = leagueCache.get(leagueId);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.payload;
  }

  const existingFlight = leagueInFlight.get(leagueId);
  if (existingFlight) return existingFlight;

  const task = (async (): Promise<LeagueDetailPayload> => {
    const cfg = MOROCCO_CONFIGS.find((c) => c.id === leagueId) ?? MOROCCO_CONFIGS[0];
    const pageHtml = await fetchTextSafe(cfg.slugUrl, 12000, 1);
    const dailyMatches = await fetchDailyMoroccoMatchesFromFeed(cfg, [-1, 0, 1]);

    const byMatchId = new Map<number, Match>();
    let leagueLogo: string | undefined;

    if (pageHtml) {
      const feeds = extractInitialFeeds(pageHtml);
      for (const key of ['summary-fixtures', 'fixtures', 'summary-results', 'results']) {
        const feedStr = feeds[key];
        if (!feedStr) continue;
        const parsed = parseEventsFromFeedString(feedStr, cfg, leagueLogo);
        leagueLogo = parsed.leagueLogo ?? leagueLogo;
        for (const m of parsed.matches) {
          byMatchId.set(m.id, m);
        }
      }
    }

    // Overlay real-time daily feed updates (live scores / upcoming fixtures)
    for (const m of dailyMatches) {
      if (!m.leagueLogo && leagueLogo) m.leagueLogo = leagueLogo;
      byMatchId.set(m.id, m);
      const entry = numericToFsMatch.get(m.id);
      if (entry) entry.match = m;
    }

    const allMatches = Array.from(byMatchId.values()).sort(
      (a, b) => new Date(b.kickoffIso).getTime() - new Date(a.kickoffIso).getTime(),
    );

    const liveMatches = allMatches.filter((m) =>
      ['LIVE', '1H', 'HT', '2H', 'ET', 'P'].includes(m.statusShort),
    );
    const upcomingMatches = allMatches
      .filter((m) => m.statusShort === 'NS' || m.statusShort === 'PST')
      .sort((a, b) => new Date(a.kickoffIso).getTime() - new Date(b.kickoffIso).getTime());
    const recentMatches = allMatches.filter((m) =>
      ['FT', 'AET', 'PEN'].includes(m.statusShort),
    );

    // Collect teams participating in this league with their official Flashscore crests
    const teamMap = new Map<number, TeamSummary>();
    for (const m of allMatches) {
      for (const side of [m.homeTeam, m.awayTeam]) {
        const existing = teamMap.get(side.id);
        if (!existing || (!existing.logo && side.logo)) {
          teamMap.set(side.id, {
            id: side.id,
            name: side.name,
            shortCode: side.shortCode,
            country: 'Marruecos',
            logo: side.logo,
            primaryColor: side.primaryColor,
            secondaryColor: side.secondaryColor,
            venue: '',
            city: '',
            coach: '',
            founded: 1900,
            leagueId: cfg.id,
            leagueName: cfg.name,
          });
        }
      }
    }

    const teams = Array.from(teamMap.values()).sort((a, b) => a.name.localeCompare(b.name, 'es'));

    // Build real standings directly from the season's finished Flashscore matches
    const standingsAccumulator = new Map<
      number,
      {
        team: TeamSummary;
        played: number;
        win: number;
        draw: number;
        loss: number;
        goalsFor: number;
        goalsAgainst: number;
        points: number;
        formChars: string[];
      }
    >();
    for (const tm of teams) {
      standingsAccumulator.set(tm.id, {
        team: tm,
        played: 0,
        win: 0,
        draw: 0,
        loss: 0,
        goalsFor: 0,
        goalsAgainst: 0,
        points: 0,
        formChars: [],
      });
    }
    const chronologicalFinished = [...recentMatches].sort(
      (a, b) => new Date(a.kickoffIso).getTime() - new Date(b.kickoffIso).getTime(),
    );
    for (const m of chronologicalFinished) {
      if (m.homeScore === null || m.awayScore === null) continue;
      const h = standingsAccumulator.get(m.homeTeam.id);
      const a = standingsAccumulator.get(m.awayTeam.id);
      if (h) {
        h.played += 1;
        h.goalsFor += m.homeScore;
        h.goalsAgainst += m.awayScore;
        if (m.homeScore > m.awayScore) {
          h.win += 1;
          h.points += 3;
          h.formChars.push('W');
        } else if (m.homeScore < m.awayScore) {
          h.loss += 1;
          h.formChars.push('L');
        } else {
          h.draw += 1;
          h.points += 1;
          h.formChars.push('D');
        }
      }
      if (a) {
        a.played += 1;
        a.goalsFor += m.awayScore;
        a.goalsAgainst += m.homeScore;
        if (m.awayScore > m.homeScore) {
          a.win += 1;
          a.points += 3;
          a.formChars.push('W');
        } else if (m.awayScore < m.homeScore) {
          a.loss += 1;
          a.formChars.push('L');
        } else {
          a.draw += 1;
          a.points += 1;
          a.formChars.push('D');
        }
      }
    }

    const standings: StandingRow[] = cfg.standingsSupported
      ? Array.from(standingsAccumulator.values())
          .filter((entry) => entry.played > 0)
          .sort((a, b) => {
            if (b.points !== a.points) return b.points - a.points;
            const gdA = a.goalsFor - a.goalsAgainst;
            const gdB = b.goalsFor - b.goalsAgainst;
            if (gdB !== gdA) return gdB - gdA;
            if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor;
            return a.team.name.localeCompare(b.team.name, 'es');
          })
          .map((entry, idx, arr): StandingRow => {
            const rank = idx + 1;
            let zone: StandingRow['zone'] = null;
            if (cfg.id === 200) {
              if (rank <= 2) zone = 'champions';
              else if (rank === 3) zone = 'europa';
              else if (rank >= arr.length - 1) zone = 'relegation';
            } else if (cfg.id === 201) {
              if (rank <= 2) zone = 'champions';
              else if (rank >= arr.length - 1) zone = 'relegation';
            }
            return {
              rank,
              teamId: entry.team.id,
              teamName: entry.team.name,
              teamShortCode: entry.team.shortCode,
              teamLogo: entry.team.logo,
              primaryColor: entry.team.primaryColor,
              played: entry.played,
              win: entry.win,
              draw: entry.draw,
              loss: entry.loss,
              goalsFor: entry.goalsFor,
              goalsAgainst: entry.goalsAgainst,
              goalDiff: entry.goalsFor - entry.goalsAgainst,
              points: entry.points,
              form: entry.formChars.slice(-5).join(''),
              zone,
            };
          })
      : [];

    const payload: LeagueDetailPayload = {
      league: {
        id: cfg.id,
        name: cfg.name,
        shortName: cfg.shortName,
        country: 'Marruecos',
        countryCode: 'MA',
        category: cfg.category,
        season: new Date().getFullYear(),
        logo: leagueLogo,
        standingsAvailable: standings.length > 0,
        accentColor: '#10B981',
      },
      standings,
      liveMatches,
      recentMatches,
      upcomingMatches,
      topScorers: [],
      topAssists: [],
      teams,
    };

    if (allMatches.length === 0) {
      const prevGood = lastGoodLeague.get(leagueId);
      if (prevGood) {
        leagueCache.set(leagueId, { expiresAt: Date.now() + 15_000, payload: prevGood });
        return prevGood;
      }
      return payload;
    }

    lastGoodLeague.set(leagueId, payload);
    const ttl = liveMatches.length > 0 ? 15_000 : 120_000;
    leagueCache.set(leagueId, { expiresAt: Date.now() + ttl, payload });
    return payload;
  })();

  leagueInFlight.set(leagueId, task);
  try {
    return await task;
  } finally {
    leagueInFlight.delete(leagueId);
  }
}

export async function getAllFlashscoreMoroccoMatches(): Promise<Match[]> {
  const [botola1, botola2, copaTrono] = await Promise.all([
    getFlashscoreMoroccoLeagueDetail(200).catch(() => null),
    getFlashscoreMoroccoLeagueDetail(201).catch(() => null),
    getFlashscoreMoroccoLeagueDetail(202).catch(() => null),
  ]);
  const combined: Match[] = [];
  for (const l of [botola1, botola2, copaTrono]) {
    if (!l) continue;
    combined.push(...l.liveMatches, ...l.upcomingMatches, ...l.recentMatches);
  }
  return combined;
}

export async function getFlashscoreMoroccoTeams(): Promise<TeamSummary[]> {
  const [botola1, botola2, copaTrono] = await Promise.all([
    getFlashscoreMoroccoLeagueDetail(200).catch(() => null),
    getFlashscoreMoroccoLeagueDetail(201).catch(() => null),
    getFlashscoreMoroccoLeagueDetail(202).catch(() => null),
  ]);
  const seen = new Set<number>();
  const all: TeamSummary[] = [];
  for (const t of [...(botola1?.teams ?? []), ...(botola2?.teams ?? []), ...(copaTrono?.teams ?? [])]) {
    if (seen.has(t.id)) continue;
    seen.add(t.id);
    all.push(t);
  }
  return all;
}

function parseMinuteString(raw: string): { minute: number; extraMinute?: number } {
  const cleaned = raw.replace(/['\s]/g, '');
  const plusIdx = cleaned.indexOf('+');
  if (plusIdx > 0) {
    const m = Number(cleaned.slice(0, plusIdx)) || 0;
    const ex = Number(cleaned.slice(plusIdx + 1)) || undefined;
    return { minute: m, extraMinute: ex };
  }
  return { minute: Number(cleaned) || 0 };
}

function parseFlashscoreEventsFeed(suiText: string, match: Match): MatchEvent[] {
  if (!suiText || !suiText.includes('~III÷')) return [];
  const events: MatchEvent[] = [];
  let evIndex = 0;

  for (const chunk of suiText.split('~III÷').slice(1)) {
    const parts = chunk.split('¬');
    const side = parts.find((p) => p.startsWith('IA÷'))?.slice(3);
    const minRaw = parts.find((p) => p.startsWith('IB÷'))?.slice(3) ?? "0'";
    const { minute, extraMinute } = parseMinuteString(minRaw);

    const teamId = side === '1' ? match.homeTeam.id : match.awayTeam.id;

    // Extract IE/IF/IK sequence carefully because substitution & goal+assist share a chunk
    const rawTypes: Array<{ ie: string; ik: string; name: string }> = [];
    let currentIe = '';
    let currentIk = '';
    let currentIf = '';
    for (const p of parts) {
      if (p.startsWith('IE÷')) {
        if (currentIe && currentIf) {
          rawTypes.push({ ie: currentIe, ik: currentIk, name: currentIf });
        }
        currentIe = p.slice(3);
        currentIk = '';
        currentIf = '';
      } else if (p.startsWith('IF÷')) {
        currentIf = p.slice(3);
      } else if (p.startsWith('IK÷')) {
        currentIk = p.slice(3);
      }
    }
    if (currentIe && currentIf) {
      rawTypes.push({ ie: currentIe, ik: currentIk, name: currentIf });
    }

    if (rawTypes.length === 0) continue;

    // Detect substitution pair (IE÷6 Sale + IE÷7 Entra)
    const subOut = rawTypes.find((r) => r.ie === '6' || /sale/i.test(r.ik));
    const subIn = rawTypes.find((r) => r.ie === '7' || /entra/i.test(r.ik));
    if (subOut && subIn) {
      events.push({
        id: `fs-${match.id}-${evIndex++}`,
        minute,
        extraMinute,
        teamId,
        player: subIn.name,
        assist: subOut.name,
        type: 'Subst',
        detail: `Entra ${subIn.name} por ${subOut.name}`,
      });
      continue;
    }

    // Detect Goal (IE÷3 / IE÷10 / IE÷4 / IK÷Gol / Penalti / Autogol)
    const goalItem = rawTypes.find(
      (r) => r.ie === '3' || r.ie === '10' || r.ie === '4' || /gol|penalti|propia/i.test(r.ik),
    );
    if (goalItem && !/fallado|penalti señalado/i.test(goalItem.ik)) {
      const assistItem = rawTypes.find((r) => r.ie === '8' && r.name !== goalItem.name);
      const isPenalty = goalItem.ie === '10' || /penalti/i.test(goalItem.ik);
      const isOwnGoal = goalItem.ie === '4' || /propia/i.test(goalItem.ik);
      events.push({
        id: `fs-${match.id}-${evIndex++}`,
        minute,
        extraMinute,
        teamId,
        player: goalItem.name,
        assist: assistItem?.name,
        type: 'Goal',
        detail: isOwnGoal ? 'Autogol' : isPenalty ? 'Gol de penalti' : 'Gol',
      });
      continue;
    }

    // Detect Cards (IE÷1 Yellow, IE÷2 Red, IE÷12 Second Yellow)
    const cardItem = rawTypes.find(
      (r) => r.ie === '1' || r.ie === '2' || r.ie === '12' || /tarjeta/i.test(r.ik),
    );
    if (cardItem) {
      const isRed = cardItem.ie === '2' || cardItem.ie === '12' || /roja/i.test(cardItem.ik);
      events.push({
        id: `fs-${match.id}-${evIndex++}`,
        minute,
        extraMinute,
        teamId,
        player: cardItem.name,
        type: 'Card',
        detail: isRed ? 'Tarjeta roja' : 'Tarjeta amarilla',
      });
    }
  }

  return events.sort((a, b) => a.minute - b.minute || (a.extraMinute ?? 0) - (b.extraMinute ?? 0));
}

function parseFlashscoreStatsFeed(stText: string): MatchStatItem[] {
  if (!stText || !stText.includes('~SD÷')) return [];
  const fullPart = stText.split('~SE÷1er Tiempo')[0] ?? stText;
  const stats: MatchStatItem[] = [];
  const seen = new Set<string>();

  for (const chunk of fullPart.split('~SD÷').slice(1)) {
    const fields = parseFlashscoreFields(`SD÷${chunk}`);
    const label = fields.SG?.trim();
    const home = fields.SH?.trim();
    const away = fields.SI?.trim();
    if (!label || home === undefined || away === undefined || seen.has(label)) continue;
    seen.add(label);
    const homeNumeric = parseFloat(home.replace('%', '')) || 0;
    const awayNumeric = parseFloat(away.replace('%', '')) || 0;
    stats.push({
      label,
      homeValue: home,
      awayValue: away,
      homeNumeric,
      awayNumeric,
    });
  }
  return stats;
}

export function isFlashscoreMatchId(matchId: number): boolean {
  return matchId >= 900_000_000 && matchId < 990_000_000;
}

export function isFlashscoreTeamId(teamId: number): boolean {
  return teamId >= 800_000_000 && teamId < 890_000_000;
}

export async function getFlashscoreMoroccoMatchDetail(matchId: number): Promise<Match | null> {
  if (!numericToFsMatch.has(matchId)) {
    await getAllFlashscoreMoroccoMatches();
  }
  const entry = numericToFsMatch.get(matchId);
  if (!entry) return null;

  const { fsId, match } = entry;
  const [dcText, surText, suiText, stText] = await Promise.all([
    fetchTextSafe(`https://www.flashscore.es/x/feed/dc_1_${fsId}`, 6500),
    fetchTextSafe(`https://www.flashscore.es/x/feed/df_sur_1_${fsId}`, 6500),
    fetchTextSafe(`https://www.flashscore.es/x/feed/df_sui_1_${fsId}`, 6500),
    fetchTextSafe(`https://www.flashscore.es/x/feed/df_st_1_${fsId}`, 6500),
  ]);

  const enriched: Match = { ...match };

  if (dcText) {
    const dcFields = parseFlashscoreFields(dcText);
    const st = resolveStatus(dcFields.DA, dcFields.DB);
    enriched.statusShort = st.statusShort;
    enriched.statusLabel = st.statusLabel;
    if (!['NS', 'PST', 'CANC'].includes(st.statusShort)) {
      if (dcFields.DE !== undefined && dcFields.DE !== '') enriched.homeScore = Number(dcFields.DE);
      if (dcFields.DF !== undefined && dcFields.DF !== '') enriched.awayScore = Number(dcFields.DF);
    }
  }

  if (surText) {
    const surFields = parseFlashscoreFields(surText);
    if (surFields.BA !== undefined && surFields.BB !== undefined) {
      const h = Number(surFields.BA);
      const a = Number(surFields.BB);
      if (Number.isFinite(h) && Number.isFinite(a)) {
        enriched.halftimeScore = { home: h, away: a };
      }
    }
    const venMatch = surText.match(/MIT÷VEN¬MIV÷([^¬]+)/);
    const twnMatch = surText.match(/MIT÷TWN¬MIV÷([^¬]+)/);
    const refMatch = surText.match(/MIT÷REF¬MIV÷([^¬]+)/);
    if (venMatch?.[1]) enriched.venue = venMatch[1].trim();
    if (twnMatch?.[1]) enriched.city = twnMatch[1].trim();
    if (refMatch?.[1]) enriched.referee = refMatch[1].trim();
  }

  if (suiText) {
    enriched.events = parseFlashscoreEventsFeed(suiText, enriched);
  }
  if (stText) {
    enriched.stats = parseFlashscoreStatsFeed(stText);
  }

  // Head-to-head among loaded Botola matches
  const allMatches = await getAllFlashscoreMoroccoMatches();
  const h2h = allMatches
    .filter(
      (m) =>
        m.id !== enriched.id &&
        ['FT', 'AET', 'PEN'].includes(m.statusShort) &&
        ((m.homeTeam.id === enriched.homeTeam.id && m.awayTeam.id === enriched.awayTeam.id) ||
          (m.homeTeam.id === enriched.awayTeam.id && m.awayTeam.id === enriched.homeTeam.id)),
    )
    .slice(0, 6);
  if (h2h.length > 0) enriched.h2hMatches = h2h;

  return enriched;
}

export async function getFlashscoreMoroccoTeamDetail(teamId: number): Promise<TeamDetailPayload | null> {
  if (!numericToFsTeam.has(teamId)) {
    await getAllFlashscoreMoroccoMatches();
  }
  const team = numericToFsTeam.get(teamId);
  if (!team) return null;

  const allMatches = await getAllFlashscoreMoroccoMatches();
  const teamMatches = allMatches.filter(
    (m) => m.homeTeam.id === teamId || m.awayTeam.id === teamId,
  );
  const recentMatches = teamMatches
    .filter((m) => ['FT', 'AET', 'PEN', 'LIVE', '1H', 'HT', '2H'].includes(m.statusShort))
    .sort((a, b) => new Date(b.kickoffIso).getTime() - new Date(a.kickoffIso).getTime())
    .slice(0, 10);
  const upcomingMatches = teamMatches
    .filter((m) => m.statusShort === 'NS' || m.statusShort === 'PST')
    .sort((a, b) => new Date(a.kickoffIso).getTime() - new Date(b.kickoffIso).getTime())
    .slice(0, 8);

  let wins = 0;
  let draws = 0;
  let losses = 0;
  let goalsFor = 0;
  let goalsAgainst = 0;
  let cleanSheets = 0;
  const formChars: string[] = [];

  for (const m of recentMatches) {
    if (!['FT', 'AET', 'PEN'].includes(m.statusShort) || m.homeScore === null || m.awayScore === null) continue;
    const isHome = m.homeTeam.id === teamId;
    const gf = isHome ? m.homeScore : m.awayScore;
    const ga = isHome ? m.awayScore : m.homeScore;
    goalsFor += gf;
    goalsAgainst += ga;
    if (ga === 0) cleanSheets++;
    if (gf > ga) {
      wins++;
      formChars.push('W');
    } else if (gf < ga) {
      losses++;
      formChars.push('L');
    } else {
      draws++;
      formChars.push('D');
    }
  }

  const leagueDetail = await getFlashscoreMoroccoLeagueDetail(
    team.leagueId === 201 ? 201 : 200,
  ).catch(() => null);
  const standingsContext = leagueDetail?.standings ?? [];
  const standingRow = standingsContext.find((r) => r.teamId === teamId);

  return {
    team,
    currentRank: standingRow?.rank ?? null,
    points: standingRow?.points ?? null,
    form: standingRow?.form || formChars.slice(0, 5).join(''),
    seasonStats: {
      played: standingRow?.played ?? wins + draws + losses,
      wins: standingRow?.win ?? wins,
      draws: standingRow?.draw ?? draws,
      losses: standingRow?.loss ?? losses,
      goalsFor: standingRow?.goalsFor ?? goalsFor,
      goalsAgainst: standingRow?.goalsAgainst ?? goalsAgainst,
      cleanSheets,
      avgPossession: null,
      shotsPerGame: null,
      passAccuracy: null,
    },
    recentMatches,
    upcomingMatches,
    squad: [],
    standingsContext,
  };
}
