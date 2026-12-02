import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Globe2, MapPin, Search, ShieldCheck, Tv } from 'lucide-react';
import { LeagueBadge, TeamBadge } from '../components/BrandLogo';
import { DataSourceNotice } from '../components/DataSourceNotice';
import { isMatchLive } from '../components/MatchRow';
import { ShareMatchButton } from '../components/ShareMatchButton';
import { useLocale } from '../context/LocaleContext';
import { fetchRobotStatus } from '../lib/api';
import {
  COUNTRY_BROADCAST_ZONES,
  FREE_LEGAL_PLATFORMS,
  formatMatchTimeForZone,
  getFreeOnlyMatchBroadcast,
} from '../lib/broadcast';
import { HYMKOORA_AI_PHOTOS } from '../lib/editorialImages';
import { getCountryFlag } from '../lib/flags';
import { getLiveMatchClock, useLiveClockNow } from '../lib/liveClock';
import type { DataSourceMode, Match } from '../types/football';

export function FreeWatchPage() {
  const { broadcastCountryCode, intlLocale, timeFormat, t } = useLocale();
  const [selectedCountry, setSelectedCountry] = useState<string>(broadcastCountryCode || 'ES');
  const [matches, setMatches] = useState<Match[]>([]);
  const [source, setSource] = useState<DataSourceMode>('unavailable');
  const [notice, setNotice] = useState<string | undefined>();
  const [updatedAt, setUpdatedAt] = useState<string | undefined>();
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setSelectedCountry(broadcastCountryCode || 'ES');
  }, [broadcastCountryCode]);

  const loadMatches = useCallback(async () => {
    setLoading(true);
    try {
      const snap = await fetchRobotStatus();
      setMatches(snap.matches);
      setSource(snap.source);
      setNotice(snap.notice);
      setUpdatedAt(snap.lastSyncAt ?? new Date().toISOString());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMatches();
  }, [loadMatches]);

  const activeZone = useMemo(
    () =>
      COUNTRY_BROADCAST_ZONES.find((z) => z.id === selectedCountry) ?? COUNTRY_BROADCAST_ZONES[0],
    [selectedCountry],
  );

  const freeMatches = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list: Array<{ match: Match; freeChannel: NonNullable<ReturnType<typeof getFreeOnlyMatchBroadcast>> }> = [];
    for (const match of matches) {
      const freeChannel = getFreeOnlyMatchBroadcast(match, selectedCountry);
      if (!freeChannel) continue;
      if (q) {
        const hay = `${match.homeTeam.name} ${match.awayTeam.name} ${match.leagueName} ${match.leagueCountry} ${freeChannel.channel}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }
      list.push({ match, freeChannel });
    }
    return list.sort((a, b) => {
      const aScore = isMatchLive(a.match) ? 0 : a.match.statusShort === 'NS' ? 1 : 2;
      const bScore = isMatchLive(b.match) ? 0 : b.match.statusShort === 'NS' ? 1 : 2;
      if (aScore !== bScore) return aScore - bScore;
      return a.match.kickoffIso.localeCompare(b.match.kickoffIso);
    });
  }, [matches, selectedCountry, query]);

  const platformsForCountry = useMemo(() => {
    const local = FREE_LEGAL_PLATFORMS.filter((p) => p.countryCodes.includes(selectedCountry));
    const global = FREE_LEGAL_PLATFORMS.filter((p) => p.countryCodes.includes('ALL'));
    return [...local, ...global];
  }, [selectedCountry]);

  const hasLive = useMemo(() => freeMatches.some((item) => isMatchLive(item.match)), [freeMatches]);
  const nowMs = useLiveClockNow(hasLive);

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-2xl border border-[#00a3ff]/40 bg-[#05080f] p-5 sm:p-6">
        <img
          src={HYMKOORA_AI_PHOTOS.live}
          alt={t('freeWatchTitle')}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-35 pointer-events-none select-none"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#05080f]/95 via-[#05080f]/85 to-[#002b73]/75 pointer-events-none"
        />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#00a3ff]">
              <Tv className="w-4 h-4 shrink-0" />
              <span>{t('freeWatchBadge')}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-white tracking-tight text-balance">
              {t('freeWatchTitle')}
            </h1>
            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
              {t('freeWatchSubtitle')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#05080f]/90 border border-[#00a3ff]/40 text-xs font-semibold text-slate-100 inline-flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#00a3ff] shrink-0" />
              <span>{t('freeWatchLegalGuarantee')}</span>
            </div>
            <Link
              to="/donde-ver"
              className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#0a1222] hover:bg-[#14233d] border border-[#1d2c4a] text-xs font-semibold text-slate-200 hover:text-white inline-flex items-center gap-1.5 transition-colors"
            >
              <span>Guía completa TV</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Country selector + search */}
      <section className="rounded-xl bg-[#0a1222] border border-[#0066ff]/30 p-4 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-200">
            <Globe2 className="w-4 h-4 text-[#00a3ff] shrink-0" />
            <span>
              {t('freeWatchCountryLabel')}:{' '}
              <strong className="text-white">
                {activeZone.flag} {activeZone.label}
              </strong>
              <span className="text-slate-400"> · {activeZone.timeZone}</span>
            </span>
          </div>

          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-[#00a3ff] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar partido, selección o canal gratuito..."
              className="w-full min-h-[40px] pl-9 pr-3 rounded-lg bg-[#05080f] border border-[#1d2c4a] text-xs sm:text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#00a3ff]"
            />
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {COUNTRY_BROADCAST_ZONES.map((zone) => {
            const active = zone.id === selectedCountry;
            return (
              <button
                key={zone.id}
                type="button"
                onClick={() => setSelectedCountry(zone.id)}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-[#0066ff] text-white'
                    : 'bg-[#05080f] border border-[#1d2c4a] text-slate-300 hover:text-white hover:border-[#00a3ff]'
                }`}
              >
                {zone.flag} {zone.label}
              </button>
            );
          })}
        </div>
      </section>

      <DataSourceNotice
        source={source}
        notice={notice}
        updatedAt={updatedAt}
        onRefresh={loadMatches}
        refreshing={loading}
      />

      {/* Verified free-to-air platforms for selected country */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base sm:text-lg font-display font-bold text-white">
            Plataformas gratuitas oficiales en {activeZone.flag} {activeZone.label}
          </h2>
          <span className="text-xs text-slate-400">
            Enlaces externos autorizados sin cobros ni registros piratas
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {platformsForCountry.map((platform) => (
            <div
              key={platform.id}
              className="rounded-xl bg-[#0a1222] border border-[#1d2c4a] p-4 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-display font-bold text-white">{platform.name}</h3>
                  <span className="text-[11px] font-semibold text-[#00a3ff]">En abierto</span>
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">{platform.country}</div>
                <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">{platform.coverage}</p>
              </div>
              <a
                href={platform.url}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors w-full sm:w-fit"
              >
                <span>{platform.ctaLabel}</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              </a>
            </div>
          ))}
        </div>
      </section>

      {/* Live & Today matches with confirmed free-to-air legal links */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base sm:text-lg font-display font-bold text-white">
            Partidos de hoy con emisión gratuita autorizada ({freeMatches.length})
          </h2>
          <span className="text-xs text-slate-400">
            Hora local de {activeZone.label}
          </span>
        </div>

        {loading ? (
          <div className="h-56 rounded-xl bg-[#0a1222] border border-[#1d2c4a] animate-pulse" />
        ) : freeMatches.length === 0 ? (
          <div className="p-6 rounded-xl bg-[#0a1222] border border-[#1d2c4a] text-center space-y-2">
            <p className="text-sm font-semibold text-slate-200">{t('freeWatchNoMatches')}</p>
            <p className="text-xs text-slate-400">
              HYMKOORA no muestra enlaces piratas cuando una liga se emite exclusivamente en plataformas con derechos privados en este país.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {freeMatches.map(({ match, freeChannel }) => {
              const live = isMatchLive(match);
              const finished = ['FT', 'AET', 'PEN'].includes(match.statusShort);
              const clock = getLiveMatchClock(match, nowMs);
              const localTime = formatMatchTimeForZone(
                match.kickoffIso,
                match.kickoffTime,
                activeZone.timeZone,
                intlLocale,
                timeFormat,
              );
              const timeDisplay = live
                ? `${t('liveNow')} · ${clock.shortText}`
                : finished
                  ? `${t('finished')} · ${localTime}`
                  : `${localTime}`;

              return (
                <article
                  key={match.id}
                  className="rounded-xl bg-[#0a1222] border border-[#1d2c4a] hover:border-[#00a3ff]/60 p-4 flex flex-col justify-between gap-3 transition-colors"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <Link
                        to={`/liga/${match.leagueId}`}
                        className="flex items-center gap-2 min-w-0 font-semibold text-[#00a3ff] hover:underline"
                      >
                        <LeagueBadge
                          name={match.leagueName}
                          country={match.leagueCountry}
                          logo={match.leagueLogo}
                          size="sm"
                        />
                        <span aria-hidden="true">{getCountryFlag(match.leagueCountry)}</span>
                        <span className="truncate">{match.leagueName}</span>
                      </Link>
                      <span
                        className={`font-mono tabular-nums shrink-0 font-semibold ${
                          live ? 'text-[#00a3ff]' : 'text-slate-300'
                        }`}
                      >
                        {timeDisplay}
                      </span>
                    </div>

                    <Link
                      to={`/partido/${match.id}`}
                      className="flex items-center justify-between gap-3 py-1 group"
                    >
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <TeamBadge
                          name={match.homeTeam.name}
                          shortCode={match.homeTeam.shortCode}
                          logo={match.homeTeam.logo}
                          primaryColor={match.homeTeam.primaryColor}
                          size="md"
                        />
                        <span className="text-sm font-semibold text-white group-hover:text-[#00a3ff] truncate transition-colors">
                          {match.homeTeam.name}
                        </span>
                      </div>

                      <span className="font-mono text-base font-bold text-white tabular-nums shrink-0 px-2">
                        {match.homeScore !== null && match.awayScore !== null
                          ? `${match.homeScore} : ${match.awayScore}`
                          : 'vs'}
                      </span>

                      <div className="flex items-center justify-end gap-2 min-w-0 flex-1">
                        <span className="text-sm font-semibold text-white group-hover:text-[#00a3ff] truncate text-right transition-colors">
                          {match.awayTeam.name}
                        </span>
                        <TeamBadge
                          name={match.awayTeam.name}
                          shortCode={match.awayTeam.shortCode}
                          logo={match.awayTeam.logo}
                          primaryColor={match.awayTeam.primaryColor}
                          size="md"
                        />
                      </div>
                    </Link>

                    <div className="text-xs text-slate-400 flex flex-wrap items-center gap-2">
                      {match.venue && (
                        <span className="inline-flex items-center gap-1 truncate max-w-[260px]">
                          <MapPin className="w-3 h-3 text-slate-500 shrink-0" />
                          <span className="truncate">{match.venue}</span>
                        </span>
                      )}
                      {freeChannel.note && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{freeChannel.note}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="pt-2.5 border-t border-[#1d2c4a] flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">{freeChannel.channel}</div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {freeChannel.countryScope} · Señal legal gratuita
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <ShareMatchButton match={match} compact />
                      <a
                        href={freeChannel.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                      >
                        <span>{freeChannel.ctaLabel}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
