import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronRight,
  ExternalLink,
  Film,
  Maximize2,
  Minimize2,
  Play,
  Radio,
  RefreshCw,
  Search,
  Tv,
  Youtube,
} from 'lucide-react';
import { fetchFootballVideos } from '../lib/api';
import { getMatchBroadcast } from '../lib/broadcast';
import { HYMKOORA_AI_PHOTOS } from '../lib/editorialImages';
import {
  formatMatchMinuteLabel,
  getLiveMatchClock,
  useLiveClockNow,
} from '../lib/liveClock';
import type { FootballVideoCategory, FootballVideoItem, Match } from '../types/football';
import { LeagueBadge, TeamBadge } from './BrandLogo';
import { isMatchLive } from './MatchRow';

interface LiveVideoHubProps {
  matches: Match[];
  compact?: boolean;
}

interface VideoChannel {
  id: string;
  name: string;
  country: string;
  category: string;
  description: string;
  url: string;
  cta: string;
  freeToAir?: boolean;
}

const VIDEO_CATEGORIES: Array<'Todos' | FootballVideoCategory> = [
  'Todos',
  'Mejores goles',
  'Resúmenes',
  'Noticias',
  'Entrevistas',
  'Equipos',
  'Competiciones',
  'Jugadas destacadas',
];

const OFFICIAL_VIDEO_CHANNELS: VideoChannel[] = [
  {
    id: 'rtve',
    name: 'RTVE Play · Teledeporte En Vivo',
    country: 'España',
    category: 'En abierto gratis',
    description:
      'Emisión en directo gratuita y legal de Selección Española, Copa del Rey y programas deportivos.',
    url: 'https://www.rtve.es/play/videos/directo/tdp/',
    cta: 'Ver señal Teledeporte',
    freeToAir: true,
  },
  {
    id: 'fifaplus',
    name: 'FIFA+ · Fútbol Mundial En Directo',
    country: 'Mundial',
    category: 'Streaming oficial gratis',
    description:
      'Partidos en vivo autorizados de selecciones, ligas internacionales y archivo oficial de Copas del Mundo.',
    url: 'https://www.plus.fifa.com/',
    cta: 'Abrir FIFA+ En Vivo',
    freeToAir: true,
  },
  {
    id: 'uefatv',
    name: 'UEFA.tv · Champions y Europa',
    country: 'Europa',
    category: 'Resúmenes y directos',
    description:
      'Vídeos oficiales de goles, resúmenes extendidos, fútbol juvenil y especiales de UEFA Champions League.',
    url: 'https://www.uefa.tv/',
    cta: 'Abrir UEFA.tv',
    freeToAir: true,
  },
  {
    id: 'movistar',
    name: 'Movistar Plus+ · LaLiga y Champions',
    country: 'España',
    category: 'TV Oficial España',
    description:
      'Retransmisión oficial en directo de LaLiga EA Sports, UEFA Champions League y Europa League.',
    url: 'https://ver.movistarplus.es/',
    cta: 'Ir a Movistar Plus+',
  },
  {
    id: 'dazn',
    name: 'DAZN · Premier League y Europa',
    country: 'España / Europa',
    category: 'TV Oficial Streaming',
    description:
      'Señal oficial en directo HD de Premier League, partidos de LaLiga, Bundesliga, Serie A y Liga F.',
    url: 'https://www.dazn.com/es-ES/',
    cta: 'Ir a DAZN España',
  },
  {
    id: 'arryadia',
    name: 'Arryadia TV (SNRT) · Botola Pro',
    country: 'Marruecos',
    category: 'En abierto Marruecos',
    description:
      'Televisión pública deportiva oficial de Marruecos con cobertura de Botola Pro, Botola 2 y Copa del Trono.',
    url: 'https://snrtlive.ma/arryadia',
    cta: 'Abrir Arryadia oficial',
    freeToAir: true,
  },
];

function formatVideoDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Reciente';
  return d.toLocaleDateString('es-ES', {
    day: '2-digit',
    month: 'short',
  });
}

export function LiveVideoHub({ matches, compact = false }: LiveVideoHubProps) {
  const [hubTab, setHubTab] = useState<'videos' | 'studio' | 'channels'>('videos');
  const [videos, setVideos] = useState<FootballVideoItem[]>([]);
  const [videosLoading, setVideosLoading] = useState(true);
  const [videosError, setVideosError] = useState<string | null>(null);
  const [videoCategory, setVideoCategory] = useState<'Todos' | FootballVideoCategory>('Todos');
  const [videoSearch, setVideoSearch] = useState('');
  const [selectedVideoId, setSelectedVideoId] = useState<string | null>(null);

  const [selectedMatchId, setSelectedMatchId] = useState<number | null>(null);
  const [selectedChannelId, setSelectedChannelId] = useState<string>('rtve');
  const [cinemaMode, setCinemaMode] = useState(false);

  const loadVideos = useCallback(async () => {
    setVideosLoading(true);
    setVideosError(null);
    try {
      const res = await fetchFootballVideos({ limit: 80 });
      setVideos(res.data);
    } catch (err) {
      setVideosError(
        err instanceof Error ? err.message : 'No se pudieron cargar los vídeos de fútbol.',
      );
    } finally {
      setVideosLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadVideos();
  }, [loadVideos]);

  const filteredVideos = useMemo(() => {
    const q = videoSearch.trim().toLowerCase();
    return videos.filter((v) => {
      if (videoCategory !== 'Todos' && v.category !== videoCategory) return false;
      if (q) {
        const hay = `${v.title} ${v.channelName} ${v.competition} ${v.category} ${v.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [videos, videoCategory, videoSearch]);

  const activeVideo = useMemo(() => {
    if (filteredVideos.length === 0) return videos[0] ?? null;
    if (selectedVideoId) {
      const found = filteredVideos.find((v) => v.videoId === selectedVideoId);
      if (found) return found;
    }
    return filteredVideos[0];
  }, [filteredVideos, videos, selectedVideoId]);

  const featuredList = useMemo(() => {
    const live = matches.filter(isMatchLive);
    if (live.length > 0) return live.slice(0, 12);
    return matches.slice(0, 12);
  }, [matches]);

  const activeMatch = useMemo(() => {
    if (featuredList.length === 0) return null;
    if (selectedMatchId) {
      const found = featuredList.find((m) => m.id === selectedMatchId);
      if (found) return found;
    }
    return featuredList[0];
  }, [featuredList, selectedMatchId]);

  const activeChannel = useMemo(
    () =>
      OFFICIAL_VIDEO_CHANNELS.find((c) => c.id === selectedChannelId) ??
      OFFICIAL_VIDEO_CHANNELS[0],
    [selectedChannelId],
  );

  const broadcast = activeMatch ? getMatchBroadcast(activeMatch) : null;
  const activeIsLive = activeMatch ? isMatchLive(activeMatch) : false;
  const anyLive = useMemo(() => featuredList.some(isMatchLive), [featuredList]);
  const nowMs = useLiveClockNow(anyLive);
  const activeClock = activeMatch ? getLiveMatchClock(activeMatch, nowMs) : null;

  const recentEvents = useMemo(() => {
    if (!activeMatch?.events?.length) return [];
    return [...activeMatch.events].slice(-4).reverse();
  }, [activeMatch]);

  const visibleVideoCards = compact ? filteredVideos.slice(0, 8) : filteredVideos.slice(0, 24);

  return (
    <section
      aria-label="HYMKOORA TV — Vídeos de fútbol y TV en directo"
      className="rounded-xl bg-[#0a1222] border border-[#0066ff]/35 overflow-hidden"
    >
      {/* Top Bar of HYMKOORA TV */}
      <div className="px-4 py-3 border-b border-[#0066ff]/25 bg-[#05080f]/80 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Film className="w-4 h-4 text-[#00a3ff] shrink-0" />
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-display font-extrabold text-white truncate">
              HYMKOORA TV · Vídeos de Fútbol y TV En Directo
            </h2>
            <p className="text-[11px] text-slate-400 truncate">
              Reproductor oficial integrado · Mejores goles, resúmenes, noticias, entrevistas y canales legales
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#05080f] border border-[#0066ff]/35">
            <button
              type="button"
              onClick={() => setHubTab('videos')}
              className={`min-h-[32px] px-3 py-1 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                hubTab === 'videos'
                  ? 'bg-[#0066ff] text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              HYMKOORA TV ({videos.length})
            </button>
            <button
              type="button"
              onClick={() => setHubTab('studio')}
              className={`min-h-[32px] px-3 py-1 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                hubTab === 'studio'
                  ? 'bg-[#0066ff] text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Estadio 16:9
            </button>
            <button
              type="button"
              onClick={() => setHubTab('channels')}
              className={`min-h-[32px] px-3 py-1 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                hubTab === 'channels'
                  ? 'bg-[#0066ff] text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              TV En Directo
            </button>
          </div>

          <button
            type="button"
            onClick={() => setCinemaMode((v) => !v)}
            className="hidden sm:inline-flex min-h-[34px] min-w-[34px] px-2.5 items-center justify-center rounded-lg bg-[#05080f] hover:bg-[#0f1f3d] border border-[#0066ff]/35 text-slate-200 hover:text-[#00a3ff] transition-colors"
            title={cinemaMode ? 'Vista estándar' : 'Modo Cine 16:9'}
            aria-label={cinemaMode ? 'Vista estándar' : 'Modo Cine 16:9'}
          >
            {cinemaMode ? (
              <Minimize2 className="w-4 h-4" />
            ) : (
              <Maximize2 className="w-4 h-4" />
            )}
          </button>

          {compact && (
            <Link
              to="/video"
              className="min-h-[34px] px-3 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] text-white text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
            >
              <span>Abrir HYMKOORA TV</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>
      </div>

      {hubTab === 'videos' ? (
        <div className="p-4 space-y-4">
          {/* Category Filters + Video Search */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {VIDEO_CATEGORIES.map((cat) => {
                const active = videoCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setVideoCategory(cat)}
                    className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? 'bg-[#0066ff] text-white'
                        : 'bg-[#05080f] border border-[#0066ff]/30 text-slate-300 hover:text-white hover:border-[#00a3ff]'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1 sm:w-64">
                <Search className="w-3.5 h-3.5 text-[#00a3ff] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={videoSearch}
                  onChange={(e) => setVideoSearch(e.target.value)}
                  placeholder="Buscar goles, equipos o resúmenes..."
                  className="w-full min-h-[36px] pl-8 pr-3 rounded-lg bg-[#05080f] border border-[#0066ff]/35 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-[#00a3ff]"
                />
              </div>
              <button
                type="button"
                onClick={() => void loadVideos()}
                disabled={videosLoading}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg bg-[#05080f] border border-[#0066ff]/35 text-slate-200 hover:text-[#00a3ff] disabled:opacity-50"
                aria-label="Actualizar vídeos"
                title="Actualizar vídeos"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${videosLoading ? 'animate-spin' : ''}`} />
              </button>
              <a
                href="https://youtube.com/@hym_yt"
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[36px] px-3 rounded-lg bg-[#05080f] hover:bg-[#0f1f3d] border border-[#0066ff]/40 text-xs font-semibold text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Youtube className="w-3.5 h-3.5 text-[#00a3ff]" />
                <span className="hidden sm:inline">YouTube HYM_YT</span>
                <ExternalLink className="w-3 h-3 text-slate-400" />
              </a>
            </div>
          </div>

          {videosLoading && videos.length === 0 ? (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2 aspect-video rounded-xl bg-[#05080f] border border-[#0066ff]/25 animate-pulse" />
              <div className="space-y-2">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-20 rounded-xl bg-[#05080f] border border-[#0066ff]/25 animate-pulse" />
                ))}
              </div>
            </div>
          ) : videosError && videos.length === 0 ? (
            <div className="p-6 rounded-xl bg-[#05080f] border border-red-500/35 text-xs text-red-300 flex flex-wrap items-center justify-between gap-3">
              <span>{videosError}</span>
              <button
                type="button"
                onClick={() => void loadVideos()}
                className="px-3 py-1.5 rounded-lg bg-[#0066ff] text-white font-semibold"
              >
                Reintentar
              </button>
            </div>
          ) : activeVideo ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {/* Embedded Official YouTube Video Player */}
              <div className={`${cinemaMode ? 'lg:col-span-12' : 'lg:col-span-7 xl:col-span-8'} space-y-3`}>
                <div className="relative w-full aspect-video rounded-xl overflow-hidden bg-black border border-[#00a3ff]/45 shadow-xl">
                  <iframe
                    key={activeVideo.videoId}
                    src={activeVideo.embedUrl}
                    title={activeVideo.title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    referrerPolicy="strict-origin-when-cross-origin"
                    allowFullScreen
                    className="w-full h-full border-0"
                  />
                </div>

                <div className="p-3.5 rounded-xl bg-[#05080f] border border-[#0066ff]/30 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                      <span className="text-[#00a3ff]">{activeVideo.category}</span>
                      <span aria-hidden="true" className="text-slate-600">·</span>
                      <span className="text-white">{activeVideo.channelName}</span>
                      <span aria-hidden="true" className="text-slate-600">·</span>
                      <span className="text-slate-400">{activeVideo.competition}</span>
                      <span aria-hidden="true" className="text-slate-600">·</span>
                      <span className="font-mono text-slate-400">
                        {formatVideoDate(activeVideo.publishedAt)}
                      </span>
                    </div>
                    <h3 className="text-sm sm:text-base font-display font-bold text-white leading-snug">
                      {activeVideo.title}
                    </h3>
                    {activeVideo.description && (
                      <p className="text-xs text-slate-300 line-clamp-2">
                        {activeVideo.description}
                      </p>
                    )}
                  </div>

                  <a
                    href={activeVideo.watchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                  >
                    <Youtube className="w-3.5 h-3.5" />
                    <span>Abrir en YouTube</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>

              {/* Video Queue & Cards */}
              <div
                className={`${
                  cinemaMode ? 'lg:col-span-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5' : 'lg:col-span-5 xl:col-span-4 flex flex-col gap-2 max-h-[520px] overflow-y-auto pr-1'
                }`}
              >
                {visibleVideoCards.length === 0 ? (
                  <div className="p-5 rounded-xl bg-[#05080f] border border-[#0066ff]/25 text-xs text-slate-400 text-center">
                    No hay vídeos para esa categoría o búsqueda.
                  </div>
                ) : (
                  visibleVideoCards.map((vid) => {
                    const isSelected = activeVideo.videoId === vid.videoId;
                    return (
                      <button
                        key={vid.videoId}
                        type="button"
                        onClick={() => setSelectedVideoId(vid.videoId)}
                        className={`w-full p-2 rounded-xl border text-left transition-colors flex items-center gap-3 ${
                          isSelected
                            ? 'bg-[#0066ff]/20 border-[#00a3ff]'
                            : 'bg-[#05080f] border-[#0066ff]/25 hover:border-[#00a3ff]/70'
                        }`}
                      >
                        <div className="relative w-28 sm:w-32 aspect-video rounded-lg overflow-hidden bg-black shrink-0 border border-white/10">
                          <img
                            src={vid.thumbnailUrl}
                            alt={vid.title}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                          <span className="absolute inset-0 bg-black/30 flex items-center justify-center">
                            <span
                              className={`w-7 h-7 rounded-full flex items-center justify-center ${
                                isSelected ? 'bg-[#00a3ff] text-[#05080f]' : 'bg-[#05080f]/80 text-white'
                              }`}
                            >
                              <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                            </span>
                          </span>
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center justify-between gap-1 text-[10px] font-semibold">
                            <span className="text-[#00a3ff] truncate">{vid.category}</span>
                            <span className="text-slate-400 font-mono shrink-0">
                              {formatVideoDate(vid.publishedAt)}
                            </span>
                          </div>
                          <div className="text-xs font-semibold text-white line-clamp-2 leading-snug">
                            {vid.title}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {vid.channelName}
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          ) : null}
        </div>
      ) : hubTab === 'studio' ? (
        <div className="p-4 space-y-3.5">
          {/* 16:9 Broadcast Canvas */}
          <div
            className={`relative w-full overflow-hidden rounded-xl border border-[#0066ff]/35 bg-[#05080f] ${
              cinemaMode ? 'aspect-[16/9]' : 'min-h-[260px] sm:aspect-[16/9] sm:max-h-[420px]'
            }`}
          >
            <img
              src={HYMKOORA_AI_PHOTOS.live}
              alt="Estadio de fútbol iluminado en emisión nocturna en directo"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover opacity-55"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#05080f] via-[#05080f]/65 to-[#05080f]/75" />

            <div className="relative z-10 h-full flex flex-col justify-between p-4 sm:p-6 gap-4">
              {/* Top Broadcast Metadata Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  {activeMatch ? (
                    <>
                      <LeagueBadge
                        name={activeMatch.leagueName}
                        logo={activeMatch.leagueLogo}
                        size="sm"
                      />
                      <span className="font-semibold text-white truncate">
                        {activeMatch.leagueName}
                      </span>
                      <span aria-hidden="true" className="text-slate-500">
                        ·
                      </span>
                      <span className="text-slate-300 truncate">
                        {activeMatch.venue || activeMatch.leagueCountry}
                      </span>
                    </>
                  ) : (
                    <span className="font-semibold text-white">
                      Programación oficial en directo
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 font-mono text-xs tabular-nums shrink-0">
                  <Radio
                    className={`w-3.5 h-3.5 ${
                      activeIsLive ? 'text-[#00a3ff]' : 'text-slate-400'
                    }`}
                  />
                  <span className={activeIsLive ? 'text-[#00a3ff] font-bold' : 'text-slate-300'}>
                    {activeMatch && activeClock
                      ? activeIsLive
                        ? `EN VIVO · ${activeClock.shortText}${activeClock.digitalClock ? ` (${activeClock.digitalClock})` : ''}`
                        : `${activeMatch.statusLabel} · ${activeMatch.kickoffTime}`
                      : 'SEÑAL PREPARADA'}
                  </span>
                </div>
              </div>

              {/* Center Scoreboard & Big Club Crests */}
              {activeMatch ? (
                <div className="grid grid-cols-3 items-center gap-3 sm:gap-6 my-auto py-2">
                  <Link
                    to={`/equipo/${activeMatch.homeTeam.id}`}
                    className="flex flex-col items-center text-center gap-2 group"
                  >
                    <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-[#0a1222]/90 border border-[#00a3ff]/30 p-2.5 flex items-center justify-center shadow-lg group-hover:border-[#00a3ff] transition-colors">
                      <TeamBadge
                        name={activeMatch.homeTeam.name}
                        shortCode={activeMatch.homeTeam.shortCode}
                        logo={activeMatch.homeTeam.logo}
                        primaryColor={activeMatch.homeTeam.primaryColor}
                        size="lg"
                      />
                    </div>
                    <span className="text-xs sm:text-base font-display font-bold text-white group-hover:text-[#00a3ff] transition-colors line-clamp-2">
                      {activeMatch.homeTeam.name}
                    </span>
                  </Link>

                  <div className="flex flex-col items-center text-center gap-2">
                    <div className="px-4 py-2 rounded-xl bg-[#05080f]/90 border border-[#00a3ff]/35 shadow-lg">
                      <div className="text-2xl sm:text-4xl font-mono font-extrabold text-white tabular-nums tracking-tight">
                        {activeMatch.homeScore !== null && activeMatch.awayScore !== null
                          ? `${activeMatch.homeScore} : ${activeMatch.awayScore}`
                          : activeMatch.kickoffTime}
                      </div>
                    </div>

                    {broadcast && (
                      <a
                        href={broadcast.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[38px] px-4 py-2 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shadow-md"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>{broadcast.ctaLabel}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>

                  <Link
                    to={`/equipo/${activeMatch.awayTeam.id}`}
                    className="flex flex-col items-center text-center gap-2 group"
                  >
                    <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-[#0a1222]/90 border border-[#00a3ff]/30 p-2.5 flex items-center justify-center shadow-lg group-hover:border-[#00a3ff] transition-colors">
                      <TeamBadge
                        name={activeMatch.awayTeam.name}
                        shortCode={activeMatch.awayTeam.shortCode}
                        logo={activeMatch.awayTeam.logo}
                        primaryColor={activeMatch.awayTeam.primaryColor}
                        size="lg"
                      />
                    </div>
                    <span className="text-xs sm:text-base font-display font-bold text-white group-hover:text-[#00a3ff] transition-colors line-clamp-2">
                      {activeMatch.awayTeam.name}
                    </span>
                  </Link>
                </div>
              ) : (
                <div className="my-auto text-center space-y-2 py-6">
                  <p className="text-sm font-semibold text-white">
                    Selecciona un canal oficial o vídeo de HYMKOORA TV
                  </p>
                  <button
                    type="button"
                    onClick={() => setHubTab('videos')}
                    className="min-h-[38px] px-4 py-2 rounded-lg bg-[#0066ff] text-white text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>Ver vídeos de fútbol</span>
                  </button>
                </div>
              )}

              {/* Bottom Events Ticker & Match Link */}
              {activeMatch && (
                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/10 text-xs">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-200 min-w-0">
                    {recentEvents.length > 0 ? (
                      recentEvents.map((ev, idx) => (
                        <span key={idx} className="inline-flex items-center gap-1 font-mono text-[11px] tabular-nums">
                          <span className="text-[#00a3ff] font-bold">
                            {formatMatchMinuteLabel(ev.minute, ev.extraMinute) || `${ev.minute}'`}
                          </span>
                          <span className="font-sans text-slate-200">
                            {ev.type === 'Goal' ? 'Gol' : ev.detail}: {ev.player}
                          </span>
                        </span>
                      ))
                    ) : (
                      <span className="text-slate-300">
                        Emisión legal: {broadcast?.channel ?? 'Guía oficial TV'}
                      </span>
                    )}
                  </div>

                  <Link
                    to={`/partido/${activeMatch.id}`}
                    className="text-xs font-semibold text-[#00a3ff] hover:underline whitespace-nowrap shrink-0 inline-flex items-center gap-1"
                  >
                    <span>Estadísticas y minuto a minuto</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              )}
            </div>
          </div>

          {/* Match Selector Carousel with Team Crests */}
          {featuredList.length > 0 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {featuredList.map((m) => {
                const selected = activeMatch?.id === m.id;
                const live = isMatchLive(m);
                const mClock = getLiveMatchClock(m, nowMs);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedMatchId(m.id)}
                    className={`min-w-[185px] max-w-[220px] p-2.5 rounded-lg border text-left transition-colors shrink-0 ${
                      selected
                        ? 'bg-[#0066ff]/20 border-[#00a3ff]'
                        : 'bg-[#05080f] border-[#0066ff]/25 hover:border-[#00a3ff]/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[10px] font-mono tabular-nums mb-1.5">
                      <span className="text-slate-400 truncate">{m.leagueName}</span>
                      <span className={live ? 'text-[#00a3ff] font-bold' : 'text-slate-400'}>
                        {live ? mClock.shortText : m.kickoffTime}
                      </span>
                    </div>
                    <div className="space-y-1 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 min-w-0">
                          <TeamBadge
                            name={m.homeTeam.name}
                            shortCode={m.homeTeam.shortCode}
                            logo={m.homeTeam.logo}
                            primaryColor={m.homeTeam.primaryColor}
                            size="sm"
                          />
                          <span className="text-white font-medium truncate">
                            {m.homeTeam.shortCode || m.homeTeam.name}
                          </span>
                        </span>
                        <span className="font-mono font-bold text-white tabular-nums">
                          {m.homeScore ?? '-'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 min-w-0">
                          <TeamBadge
                            name={m.awayTeam.name}
                            shortCode={m.awayTeam.shortCode}
                            logo={m.awayTeam.logo}
                            primaryColor={m.awayTeam.primaryColor}
                            size="sm"
                          />
                          <span className="text-white font-medium truncate">
                            {m.awayTeam.shortCode || m.awayTeam.name}
                          </span>
                        </span>
                        <span className="font-mono font-bold text-white tabular-nums">
                          {m.awayScore ?? '-'}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* Official Legal Live TV Channels Switcher */
        <div className="p-4 space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch">
            <div className="lg:col-span-2 relative overflow-hidden rounded-xl border border-[#0066ff]/35 bg-[#05080f] min-h-[240px] flex flex-col justify-between p-5">
              <img
                src={HYMKOORA_AI_PHOTOS.live}
                alt={activeChannel.name}
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover opacity-40"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#05080f] via-[#05080f]/75 to-[#05080f]/60" />

              <div className="relative z-10 flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#00a3ff]">
                  {activeChannel.country} · {activeChannel.category}
                </span>
                <span className="font-mono text-slate-300">Retransmisión oficial legal</span>
              </div>

              <div className="relative z-10 my-auto py-4 space-y-2">
                <h3 className="text-lg sm:text-xl font-display font-bold text-white">
                  {activeChannel.name}
                </h3>
                <p className="text-xs sm:text-sm text-slate-200 max-w-xl leading-relaxed">
                  {activeChannel.description}
                </p>
              </div>

              <div className="relative z-10 flex flex-wrap items-center gap-3">
                <a
                  href={activeChannel.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[40px] px-4 py-2 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] text-white text-xs font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>{activeChannel.cta}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <Link
                  to="/donde-ver"
                  className="min-h-[40px] px-4 py-2 rounded-lg bg-[#05080f] hover:bg-[#0f1f3d] border border-[#0066ff]/40 text-xs font-semibold text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <Tv className="w-3.5 h-3.5 text-[#00a3ff]" />
                  <span>Abrir TV EN DIRECTO</span>
                </Link>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              {OFFICIAL_VIDEO_CHANNELS.map((ch) => {
                const active = ch.id === activeChannel.id;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setSelectedChannelId(ch.id)}
                    className={`w-full px-3 py-2.5 rounded-lg border text-left transition-colors flex items-center justify-between gap-2 ${
                      active
                        ? 'bg-[#0066ff]/20 border-[#00a3ff]'
                        : 'bg-[#05080f] border-[#0066ff]/25 hover:border-[#00a3ff]/60'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate">
                        {ch.name}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {ch.country} · {ch.category}
                      </div>
                    </div>
                    <Play
                      className={`w-3.5 h-3.5 shrink-0 ${
                        active ? 'text-[#00a3ff]' : 'text-slate-500'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
