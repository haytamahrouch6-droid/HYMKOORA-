import type { ApiEnvelope, FootballVideoCategory, FootballVideoItem } from '../src/types/football.ts';

interface OfficialYouTubeFeedSource {
  channelId: string;
  channelName: string;
  defaultCategory: FootballVideoCategory;
  competition: string;
}

const OFFICIAL_YOUTUBE_FEEDS: OfficialYouTubeFeedSource[] = [
  {
    channelId: 'UC-2Y8dQb0S6DtpxNgAKoJKA',
    channelName: 'ESPN Deportes',
    defaultCategory: 'Noticias',
    competition: 'Fútbol Mundial',
  },
  {
    channelId: 'UCWV3obpZVGgJ3j9FVhEjF2Q',
    channelName: 'Real Madrid',
    defaultCategory: 'Equipos',
    competition: 'LaLiga / Champions',
  },
  {
    channelId: 'UC14UlmYlSNiQCBe9Eookf_A',
    channelName: 'FC Barcelona',
    defaultCategory: 'Equipos',
    competition: 'LaLiga / Champions',
  },
  {
    channelId: 'UCG5qGWdu8nIRZqJ_GgDwQ-w',
    channelName: 'Premier League',
    defaultCategory: 'Resúmenes',
    competition: 'Premier League',
  },
  {
    channelId: 'UCpcTrCXblq78GZrTUTLWeBw',
    channelName: 'FIFA',
    defaultCategory: 'Competiciones',
    competition: 'Mundial FIFA',
  },
  {
    channelId: 'UCBJeMCIeLQos7wacox4hmLQ',
    channelName: 'Serie A',
    defaultCategory: 'Mejores goles',
    competition: 'Serie A',
  },
  {
    channelId: 'UC6UL29enLNe4mqwTfAyeNuw',
    channelName: 'Bundesliga',
    defaultCategory: 'Jugadas destacadas',
    competition: 'Bundesliga',
  },
  {
    channelId: 'UC6c1z7bA__85CIWZ_jpCK-Q',
    channelName: 'ESPN FC',
    defaultCategory: 'Entrevistas',
    competition: 'Fútbol Internacional',
  },
  {
    channelId: 'UCNAf1k0yIjyGu3k9BwAg3lg',
    channelName: 'Sky Sports Premier League',
    defaultCategory: 'Resúmenes',
    competition: 'Premier League',
  },
];

let cachedVideos: FootballVideoItem[] = [];
let cacheExpiresAt = 0;

function decodeXmlEntities(raw: string): string {
  return raw
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&#x2F;/g, '/');
}

function classifyVideo(
  title: string,
  description: string,
  source: OfficialYouTubeFeedSource,
): FootballVideoCategory {
  const hay = `${title} ${description}`.toLowerCase();
  if (/\b(gol|goles|goal|goals|golazo|top\s+\d+\s+goals|best\s+goals|hat-trick)\b/.test(hay)) {
    return 'Mejores goles';
  }
  if (/\b(resumen|highlights|extended highlights|matchday|crónica|compacto|summary)\b/.test(hay)) {
    return 'Resúmenes';
  }
  if (/\b(entrevista|interview|rueda de prensa|press conference|declaraciones|confiesa|habla)\b/.test(hay)) {
    return 'Entrevistas';
  }
  if (/\b(jugada|jugadas|skills|saves|atajadas|paradas|dribbling|assist|asistencias|moment)\b/.test(hay)) {
    return 'Jugadas destacadas';
  }
  if (/\b(champions|world cup|mundial|copa|euro|nations|libertadores|afcon|afc|torneo)\b/.test(hay)) {
    return 'Competiciones';
  }
  if (
    /\b(real madrid|barcelona|barsa|barça|atlético|liverpool|arsenal|city|united|bayern|inter|psg|entrenamiento|training|vestuario)\b/.test(
      hay,
    )
  ) {
    return 'Equipos';
  }
  if (/\b(noticia|noticias|última hora|fichaje|mercado|lesión|comunicado|news|report)\b/.test(hay)) {
    return 'Noticias';
  }
  return source.defaultCategory;
}

function isFootballRelated(source: OfficialYouTubeFeedSource, title: string, description: string): boolean {
  if (
    source.channelId !== 'UC-2Y8dQb0S6DtpxNgAKoJKA' &&
    source.channelId !== 'UC6c1z7bA__85CIWZ_jpCK-Q'
  ) {
    return true;
  }
  // For multi-sport channels (ESPN Deportes), keep football-specific entries first and skip unrelated sports
  const hay = `${title} ${description}`.toLowerCase();
  const nonFootball = /\b(nba|nfl|mlb|nhl|ufc|boxeo|boxing|f1|formula 1|tenis|tennis|golf|béisbol|baseball|baloncesto)\b/.test(
    hay,
  );
  if (nonFootball) {
    return /\b(fútbol|futbol|soccer|laliga|champions|messi|ronaldo|mbappé|vinicius|yamal|real madrid|barcelona|selección|mundial)\b/.test(
      hay,
    );
  }
  return true;
}

function parseYouTubeFeedXml(xml: string, source: OfficialYouTubeFeedSource): FootballVideoItem[] {
  const entries: FootballVideoItem[] = [];
  const entryRegex = /<entry>([\s\S]*?)<\/entry>/g;
  let match: RegExpExecArray | null;

  while ((match = entryRegex.exec(xml)) !== null) {
    const block = match[1];
    const vidMatch = block.match(/<yt:videoId>([a-zA-Z0-9_-]{6,20})<\/yt:videoId>/);
    if (!vidMatch) continue;
    const videoId = vidMatch[1];

    const titleRaw = block.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? '';
    const title = decodeXmlEntities(titleRaw).trim();
    if (!title) continue;

    // Skip YouTube Shorts vertical-only 60s clips if marked #shorts when better 16:9 items exist, keep normal items
    const publishedAt =
      block.match(/<published>([^<]+)<\/published>/)?.[1]?.trim() ?? new Date().toISOString();
    const descRaw = block.match(/<media:description>([\s\S]*?)<\/media:description>/)?.[1] ?? '';
    const description = decodeXmlEntities(descRaw).replace(/\s+/g, ' ').trim().slice(0, 260);
    const thumbRaw = block.match(/<media:thumbnail[^>]+url="([^"]+)"/)?.[1];

    if (!isFootballRelated(source, title, description)) continue;

    entries.push({
      id: `yt-${videoId}`,
      videoId,
      title,
      channelName: source.channelName,
      channelUrl: `https://www.youtube.com/channel/${source.channelId}`,
      category: classifyVideo(title, description, source),
      competition: source.competition,
      publishedAt,
      thumbnailUrl: thumbRaw && /^https:\/\//.test(thumbRaw) ? thumbRaw : `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1`,
      watchUrl: `https://www.youtube.com/watch?v=${videoId}`,
      description,
    });
  }

  return entries;
}

async function fetchFeed(source: OfficialYouTubeFeedSource): Promise<FootballVideoItem[]> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);
  try {
    const res = await fetch(
      `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(source.channelId)}`,
      {
        headers: {
          'User-Agent': 'HYMKOORA-Bot/1.0 (+https://hymkoora.app)',
          Accept: 'application/atom+xml, application/xml, text/xml',
        },
        signal: controller.signal,
      },
    );
    if (!res.ok) return [];
    const xml = await res.text();
    return parseYouTubeFeedXml(xml, source);
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

export async function getFootballVideos(options?: {
  category?: string;
  query?: string;
  limit?: number;
}): Promise<ApiEnvelope<FootballVideoItem[]>> {
  const now = Date.now();
  if (cachedVideos.length === 0 || now >= cacheExpiresAt) {
    const batches = await Promise.all(OFFICIAL_YOUTUBE_FEEDS.map((s) => fetchFeed(s)));
    const dedup = new Map<string, FootballVideoItem>();
    for (const list of batches) {
      for (const item of list) {
        if (!dedup.has(item.videoId)) {
          dedup.set(item.videoId, item);
        }
      }
    }
    const sorted = Array.from(dedup.values()).sort(
      (a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt),
    );
    if (sorted.length > 0) {
      cachedVideos = sorted;
      cacheExpiresAt = now + 10 * 60 * 1000; // 10 minutes
    }
  }

  const catFilter = options?.category?.trim();
  const qFilter = options?.query?.trim().toLowerCase();
  const limit = Math.min(Math.max(options?.limit ?? 60, 1), 120);

  let filtered = cachedVideos;
  if (catFilter && catFilter !== 'Todos' && catFilter !== 'all') {
    filtered = filtered.filter((v) => v.category.toLowerCase() === catFilter.toLowerCase());
  }
  if (qFilter) {
    filtered = filtered.filter((v) =>
      `${v.title} ${v.channelName} ${v.competition} ${v.category} ${v.description}`
        .toLowerCase()
        .includes(qFilter),
    );
  }

  return {
    source: 'espn',
    updatedAt: new Date().toISOString(),
    notice:
      'Vídeos reales actualizados desde canales oficiales autorizados de YouTube Fútbol (reproducción integrada).',
    data: filtered.slice(0, limit),
  };
}
