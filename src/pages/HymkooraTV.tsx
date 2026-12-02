import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Clock, ExternalLink, Film, Globe2, ShieldCheck, SlidersHorizontal, Star, Tv } from 'lucide-react';
import { TeamBadge } from '../components/BrandLogo';
import { DataSourceNotice } from '../components/DataSourceNotice';
import { isMatchLive } from '../components/MatchRow';
import { useLocale } from '../context/LocaleContext';
import { useSettings } from '../context/SettingsContext';
import { fetchFixtures, fetchRobotStatus } from '../lib/api';
import {
  fetchAuthorizedBroadcastFeed,
  formatMatchTimeForZone,
  getCountryBroadcastChannels,
  OFFICIAL_PLATFORMS,
  TV_GUIDE_COUNTRIES,
  type AuthorizedBroadcastChannel,
  type AuthorizedBroadcastFeedItem,
} from '../lib/broadcast';
import { getLiveMatchClock, useLiveClockNow } from '../lib/liveClock';
import type { DataSourceMode, Match } from '../types/football';
import './HymkooraTV.css';

interface TvGuideItem {
  id: string;
  matchId?: number;
  home: string;
  away: string;
  homeLogo?: string;
  homeShortCode?: string;
  homeColor?: string;
  awayLogo?: string;
  awayShortCode?: string;
  awayColor?: string;
  competition: string;
  leagueId?: number;
  date: string;
  timeDisplay: string;
  countryName: string;
  countryCode: string;
  isLive: boolean;
  isDemoExample: boolean;
  channels: AuthorizedBroadcastChannel[];
}

const FEATURED_COMPETITIONS = [
  'Todas',
  'LaLiga',
  'Premier League',
  'Champions League',
  'Bundesliga',
  'Serie A',
  'Ligue 1',
];

function getIsoDay(timeZone: string, offsetDays = 0): string {
  const base = new Date(Date.now() + offsetDays * 86_400_000);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(base);
}

export default function HymkooraTV() {
  const { broadcastCountryCode, resolvedTimeZone, intlLocale, timeFormat } = useLocale();
  const { settings } = useSettings();

  const effectivePrefCountryCode = settings.tvCountryCode || broadcastCountryCode;

  const initialCountryName = useMemo(() => {
    const matched = TV_GUIDE_COUNTRIES.find((c) => c.code === effectivePrefCountryCode);
    return matched ? matched.name : 'España';
  }, [effectivePrefCountryCode]);

  const [country, setCountry] = useState<string>(initialCountryName);
  const [search, setSearch] = useState<string>('');
  const [competition, setCompetition] = useState<string>('Todas');
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [onlyFavoriteChannels, setOnlyFavoriteChannels] = useState<boolean>(false);

  useEffect(() => {
    setCountry(initialCountryName);
  }, [initialCountryName]);

  const [realMatches, setRealMatches] = useState<Match[]>([]);
  const [feedItems, setFeedItems] = useState<AuthorizedBroadcastFeedItem[]>([]);
  const [feedProvider, setFeedProvider] = useState<string>('Reglas oficiales por territorio (HYMKOORA)');
  const [feedConnected, setFeedConnected] = useState<boolean>(false);
  const [source, setSource] = useState<DataSourceMode>('unavailable');
  const [notice, setNotice] = useState<string | undefined>();
  const [updatedAt, setUpdatedAt] = useState<string | undefined>();
  const [loading, setLoading] = useState<boolean>(true);

  const selectedCountryMeta = useMemo(
    () => TV_GUIDE_COUNTRIES.find((c) => c.name === country) ?? null,
    [country],
  );

  const effectiveTimeZone = selectedCountryMeta ? selectedCountryMeta.timeZone : resolvedTimeZone;
  const effectiveCountryCode = selectedCountryMeta
    ? selectedCountryMeta.code
    : effectivePrefCountryCode || 'ES';

  const todayIso = useMemo(() => getIsoDay(effectiveTimeZone, 0), [effectiveTimeZone]);
  const tomorrowIso = useMemo(() => getIsoDay(effectiveTimeZone, 1), [effectiveTimeZone]);

  const loadGuideData = useCallback(async () => {
    setLoading(true);
    try {
      if (selectedDate && selectedDate !== todayIso) {
        const [fixturesRes, epgRes] = await Promise.all([
          fetchFixtures({ date: selectedDate }),
          fetchAuthorizedBroadcastFeed(effectiveCountryCode, selectedDate),
        ]);
        setRealMatches(fixturesRes.data ?? []);
        setSource(fixturesRes.source);
        setNotice(fixturesRes.notice);
        setUpdatedAt(fixturesRes.updatedAt ?? new Date().toISOString());
        setFeedItems(epgRes.items);
        setFeedProvider(epgRes.provider);
        setFeedConnected(epgRes.available);
      } else {
        const [todaySnap, tomorrowRes, epgRes] = await Promise.all([
          fetchRobotStatus(),
          fetchFixtures({ date: tomorrowIso }).catch(() => null),
          fetchAuthorizedBroadcastFeed(effectiveCountryCode, todayIso),
        ]);
        const merged = new Map<number, Match>();
        for (const m of todaySnap.matches ?? []) {
          merged.set(m.id, m);
        }
        for (const m of tomorrowRes?.data ?? []) {
          if (!merged.has(m.id)) {
            merged.set(m.id, m);
          }
        }
        setRealMatches(Array.from(merged.values()));
        setSource(todaySnap.source);
        setNotice(todaySnap.notice);
        setUpdatedAt(todaySnap.lastSyncAt ?? new Date().toISOString());
        setFeedItems(epgRes.items);
        setFeedProvider(epgRes.provider);
        setFeedConnected(epgRes.available);
      }
    } catch {
      setRealMatches([]);
    } finally {
      setLoading(false);
    }
  }, [selectedDate, todayIso, tomorrowIso, effectiveCountryCode]);

  useEffect(() => {
    void loadGuideData();
  }, [loadGuideData]);

  const hasLiveReal = useMemo(() => realMatches.some(isMatchLive), [realMatches]);
  const nowMs = useLiveClockNow(hasLiveReal);

  const feedMap = useMemo(() => {
    const map = new Map<number, AuthorizedBroadcastChannel[]>();
    for (const item of feedItems) {
      map.set(item.matchId, item.channels);
    }
    return map;
  }, [feedItems]);

  const guideItems = useMemo<TvGuideItem[]>(() => {
    return realMatches.map((m) => {
      const live = isMatchLive(m);
      const finished = ['FT', 'AET', 'PEN'].includes(m.statusShort);
      const clock = getLiveMatchClock(m, nowMs);
      const localTime = formatMatchTimeForZone(
        m.kickoffIso,
        m.kickoffTime,
        effectiveTimeZone,
        intlLocale,
        timeFormat,
      );
      const timeDisplay = live
        ? `En directo · ${clock.shortText}`
        : finished
          ? `Final · ${localTime}`
          : localTime;

      const targetCode = effectiveCountryCode;
      const targetName =
        country === 'Todos los países'
          ? (TV_GUIDE_COUNTRIES.find((c) => c.code === targetCode)?.name ?? 'Internacional')
          : country;

      const externalChannels = feedMap.get(m.id);
      const channels =
        externalChannels && externalChannels.length > 0
          ? externalChannels
          : getCountryBroadcastChannels(m, targetCode);

      return {
        id: `match-${m.id}`,
        matchId: m.id,
        home: m.homeTeam.name,
        away: m.awayTeam.name,
        homeLogo: m.homeTeam.logo,
        homeShortCode: m.homeTeam.shortCode,
        homeColor: m.homeTeam.primaryColor,
        awayLogo: m.awayTeam.logo,
        awayShortCode: m.awayTeam.shortCode,
        awayColor: m.awayTeam.primaryColor,
        competition: m.leagueName,
        leagueId: m.leagueId,
        date: m.date,
        timeDisplay,
        countryName: targetName,
        countryCode: targetCode,
        isLive: live,
        isDemoExample: false,
        channels,
      };
    });
  }, [
    realMatches,
    country,
    effectiveCountryCode,
    effectiveTimeZone,
    intlLocale,
    timeFormat,
    nowMs,
    feedMap,
  ]);

  const competitions = useMemo(() => {
    const dynamicNames = Array.from(new Set(guideItems.map((m) => m.competition)));
    const combined = [...FEATURED_COMPETITIONS];
    for (const name of dynamicNames) {
      if (!combined.includes(name)) combined.push(name);
    }
    return combined;
  }, [guideItems]);

  const favoriteChannelTokens = useMemo(
    () =>
      settings.favoriteTvChannels
        .map((c) => c.trim().toLowerCase())
        .filter(Boolean),
    [settings.favoriteTvChannels],
  );

  const isFavoriteChannel = useCallback(
    (channelName: string) => {
      if (favoriteChannelTokens.length === 0) return false;
      const lower = channelName.toLowerCase();
      return favoriteChannelTokens.some(
        (token) => lower.includes(token) || token.includes(lower) || lower.split(/[\s/]+/)[0] === token.split(/[\s/]+/)[0],
      );
    },
    [favoriteChannelTokens],
  );

  const filteredMatches = useMemo(() => {
    const q = search.trim().toLowerCase();
    return guideItems.filter((match) => {
      if (q) {
        const channelText = match.channels.map((c) => c.name).join(' ');
        const text = `${match.home} ${match.away} ${match.competition} ${channelText}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      if (competition !== 'Todas') {
        const compLower = match.competition.toLowerCase();
        const targetLower = competition.toLowerCase();
        if (!compLower.includes(targetLower)) return false;
      }
      if (selectedDate && match.date !== selectedDate) return false;
      if (onlyFavoriteChannels && favoriteChannelTokens.length > 0) {
        const hasFav = match.channels.some((c) => isFavoriteChannel(c.name));
        if (!hasFav) return false;
      }
      return true;
    });
  }, [guideItems, search, competition, selectedDate, onlyFavoriteChannels, favoriteChannelTokens, isFavoriteChannel]);

  return (
    <main className="hymtv space-y-5">
      <section className="hymtv-hero">
        <div className="hymtv-tag">HYMKOORA PRESENTA</div>
        <h1>
          HYMKOORA <span>TV</span>
        </h1>
        <p>Descubre dónde ver el fútbol mundial en canales y plataformas oficiales.</p>
        <div className="hymtv-live-label">
          <Tv className="w-4 h-4 text-[#00a3ff]" />
          <span>GUÍA OFICIAL DE FÚTBOL Y TELEVISIÓN · SIN RETRANSMISIONES NO AUTORIZADAS</span>
        </div>
      </section>

      <div className="hymtv-quick-bar">
        <div className="hymtv-quick-tabs">
          <button
            type="button"
            onClick={() => setSelectedDate('')}
            className={`hymtv-tab-btn ${!selectedDate ? 'is-active' : ''}`}
          >
            Hoy y próximos partidos
          </button>
          <button
            type="button"
            onClick={() => setSelectedDate(todayIso)}
            className={`hymtv-tab-btn ${selectedDate === todayIso ? 'is-active' : ''}`}
          >
            Hoy ({todayIso})
          </button>
          <button
            type="button"
            onClick={() => setSelectedDate(tomorrowIso)}
            className={`hymtv-tab-btn ${selectedDate === tomorrowIso ? 'is-active' : ''}`}
          >
            Mañana ({tomorrowIso})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
          {favoriteChannelTokens.length > 0 && (
            <button
              type="button"
              onClick={() => setOnlyFavoriteChannels((prev) => !prev)}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg border font-semibold inline-flex items-center gap-1.5 transition-colors ${
                onlyFavoriteChannels
                  ? 'bg-[#0066ff] border-[#00a3ff] text-white'
                  : 'bg-[#0a1222] border-[#1d2c4a] hover:border-[#00a3ff] text-slate-200'
              }`}
              aria-pressed={onlyFavoriteChannels}
            >
              <Star className={`w-3.5 h-3.5 ${onlyFavoriteChannels ? 'fill-[#f5c451] text-[#f5c451]' : 'text-[#f5c451]'}`} />
              <span>Canales favoritos ({favoriteChannelTokens.length})</span>
            </button>
          )}
          <Link
            to="/configuracion#hymkoora-tv"
            className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#0a1222] border border-[#1d2c4a] hover:border-[#00a3ff] text-slate-200 font-semibold inline-flex items-center gap-1.5"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#00a3ff]" />
            <span>Configurar canales</span>
          </Link>
          <Link
            to="/ver-en-directo-gratis"
            className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#0a1222] border border-[#0066ff]/50 hover:border-[#00a3ff] text-[#00a3ff] font-semibold inline-flex items-center gap-1.5"
          >
            <Tv className="w-3.5 h-3.5" />
            <span>Ver Gratis Legal</span>
          </Link>
          <Link
            to="/video"
            className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#0a1222] border border-[#1d2c4a] hover:border-[#00a3ff] text-slate-200 font-semibold inline-flex items-center gap-1.5"
          >
            <Film className="w-3.5 h-3.5 text-[#00a3ff]" />
            <span>Vídeos</span>
          </Link>
        </div>
      </div>

      <section className="hymtv-filters" aria-label="Filtros de programación TV">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar equipo, competición o canal..."
          aria-label="Buscar partido"
        />

        <select
          value={country}
          onChange={(e) => setCountry(e.target.value)}
          aria-label="Filtrar por país"
        >
          <option value="Todos los países">🌍 Todos los países ({effectiveTimeZone})</option>
          {TV_GUIDE_COUNTRIES.map((item) => (
            <option key={item.code} value={item.name}>
              {item.flag} {item.name}
            </option>
          ))}
        </select>

        <select
          value={competition}
          onChange={(e) => setCompetition(e.target.value)}
          aria-label="Filtrar por competición"
        >
          {competitions.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>

        <input
          type="date"
          value={selectedDate}
          onChange={(e) => setSelectedDate(e.target.value)}
          aria-label="Filtrar por fecha"
        />

        <button
          type="button"
          onClick={() => {
            setSearch('');
            setCountry(initialCountryName);
            setCompetition('Todas');
            setSelectedDate('');
            setOnlyFavoriteChannels(false);
          }}
        >
          Limpiar filtros
        </button>
      </section>

      <DataSourceNotice
        source={source}
        notice={notice}
        updatedAt={updatedAt}
        onRefresh={() => void loadGuideData()}
        refreshing={loading}
      />

      <div className="hymtv-source-banner">
        <div className="flex items-center gap-2 min-w-0">
          <Globe2 className="w-4 h-4 text-[#00a3ff] shrink-0" />
          <span>
            País seleccionado: <strong>{country}</strong> · Horario adaptado a{' '}
            <strong className="font-mono">{effectiveTimeZone}</strong> ({timeFormat})
          </span>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <ShieldCheck className="w-4 h-4 text-[#00a3ff] shrink-0" />
          <span>
            Fuente de derechos: <strong>{feedConnected ? feedProvider : 'Guía oficial por territorio'}</strong>
          </span>
        </div>
      </div>

      <section className="hymtv-content">
        <div className="hymtv-heading">
          <div>
            <span className="hymtv-tag">AGENDA DE RETRANSMISIONES</span>
            <h2>¿Dónde ver los partidos?</h2>
          </div>
          <span className="hymtv-count">{filteredMatches.length} partidos</span>
        </div>

        {loading ? (
          <div className="hymtv-grid">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-64 rounded-2xl bg-[#0a1222] border border-[#1d2c4a] animate-pulse"
              />
            ))}
          </div>
        ) : filteredMatches.length === 0 ? (
          <div className="hymtv-empty">
            <h3>No hay partidos disponibles</h3>
            <p>
              No figuran partidos programados para los filtros actuales. Prueba seleccionando otro país, competición o fecha.
            </p>
          </div>
        ) : (
          <div className="hymtv-grid">
            {filteredMatches.map((match) => (
              <article className="hymtv-card" key={match.id}>
                <div>
                  <div className="hymtv-card-top">
                    <span className="truncate">{match.competition}</span>
                    <span className="shrink-0">{match.countryName}</span>
                  </div>

                  {match.isDemoExample && (
                    <div className="hymtv-demo-notice">Ejemplo de demostración</div>
                  )}

                  <div className="hymtv-teams">
                    <div className="hymtv-team-col">
                      {match.homeLogo && (
                        <TeamBadge
                          name={match.home}
                          shortCode={match.homeShortCode}
                          logo={match.homeLogo}
                          primaryColor={match.homeColor}
                          size="md"
                        />
                      )}
                      <h3>{match.home}</h3>
                    </div>
                    <span className="hymtv-vs">VS</span>
                    <div className="hymtv-team-col">
                      {match.awayLogo && (
                        <TeamBadge
                          name={match.away}
                          shortCode={match.awayShortCode}
                          logo={match.awayLogo}
                          primaryColor={match.awayColor}
                          size="md"
                        />
                      )}
                      <h3>{match.away}</h3>
                    </div>
                  </div>

                  <div className="hymtv-date">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-[#00a3ff]" />
                      <span>{match.date}</span>
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 font-mono ${
                        match.isLive ? 'text-[#00a3ff] font-bold' : ''
                      }`}
                    >
                      <Clock className="w-3.5 h-3.5 text-[#00a3ff]" />
                      <span>{match.timeDisplay}</span>
                    </span>
                  </div>

                  <div className="hymtv-channel-title">DÓNDE VERLO</div>

                  {match.channels.map((channel, index) => {
                    const fav = isFavoriteChannel(channel.name);
                    return (
                      <a
                        className={`hymtv-channel ${fav ? '!border-[#00a3ff] !bg-[#0066ff]/15' : ''}`}
                        href={channel.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        key={`${match.id}-ch-${index}`}
                      >
                        <span className="inline-flex items-center gap-2 min-w-0 truncate">
                          <Tv className="w-3.5 h-3.5 text-[#00a3ff] shrink-0" />
                          <span className="truncate">{channel.name}</span>
                          {fav && (
                            <span className="text-[10px] font-bold text-[#f5c451] shrink-0">
                              ★ Favorito
                            </span>
                          )}
                        </span>
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                      </a>
                    );
                  })}
                </div>

                <div className="mt-3 pt-2 border-t border-[#1d2c4a]/60 flex items-center justify-between gap-2">
                  <p className="hymtv-disclaimer m-0">
                    Comprueba la programación en la plataforma oficial. Los derechos varían por país.
                  </p>
                  {match.matchId && (
                    <Link
                      to={`/partido/${match.matchId}`}
                      className="text-[11px] font-bold text-[#00a3ff] hover:underline whitespace-nowrap shrink-0"
                    >
                      Ficha
                    </Link>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}

        <div className="hymtv-note">
          <strong>HYMKOORA TV · PLATAFORMAS OFICIALES</strong>
          <p>
            Consulta la programación oficial autorizada. HYMKOORA TV no aloja ni retransmite señales protegidas sin licencia y enlaza únicamente con operadores oficiales según cada territorio.
          </p>
          <div className="hymtv-platforms-grid">
            {OFFICIAL_PLATFORMS.map((plat) => (
              <div key={plat.id} className="hymtv-platform-card">
                <div>
                  <div className="text-xs font-bold text-white">{plat.name}</div>
                  <div className="text-[11px] text-[#00a3ff] mt-0.5">{plat.country}</div>
                  <p className="text-[11px] text-slate-400 mt-1">{plat.description}</p>
                </div>
                <a href={plat.url} target="_blank" rel="noopener noreferrer">
                  {plat.ctaLabel} ↗
                </a>
              </div>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
