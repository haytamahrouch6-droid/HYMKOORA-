import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, ExternalLink, Globe2, ShieldCheck, Tv } from 'lucide-react';
import { useLocale } from '../context/LocaleContext';
import {
  COUNTRY_BROADCAST_ZONES,
  formatMatchTimeForZone,
  getMatchBroadcast,
  OFFICIAL_PLATFORMS,
} from '../lib/broadcast';
import { getLiveMatchClock, useLiveClockNow } from '../lib/liveClock';
import type { Match } from '../types/football';
import { TeamBadge } from './BrandLogo';
import { isMatchLive } from './MatchRow';

interface WhereToWatchSectionProps {
  matches: Match[];
  maxItems?: number;
  showFullPageLink?: boolean;
  title?: string;
}

export function WhereToWatchSection({
  matches,
  maxItems = 8,
  showFullPageLink = true,
  title = 'TV EN DIRECTO · CANALES OFICIALES Y HORARIOS',
}: WhereToWatchSectionProps) {
  const { broadcastCountryCode, intlLocale, timeFormat, t } = useLocale();
  const [selectedZoneId, setSelectedZoneId] = useState<string>(broadcastCountryCode || 'ES');

  useEffect(() => {
    if (COUNTRY_BROADCAST_ZONES.some((z) => z.id === broadcastCountryCode)) {
      setSelectedZoneId(broadcastCountryCode);
    }
  }, [broadcastCountryCode]);

  const activeZone = useMemo(
    () =>
      COUNTRY_BROADCAST_ZONES.find((z) => z.id === selectedZoneId) ??
      COUNTRY_BROADCAST_ZONES[0],
    [selectedZoneId],
  );

  // Prioritize live matches, then upcoming today, then finished
  const ordered = [...matches].sort((a, b) => {
    const aLive = isMatchLive(a) ? 0 : a.statusShort === 'NS' ? 1 : 2;
    const bLive = isMatchLive(b) ? 0 : b.statusShort === 'NS' ? 1 : 2;
    if (aLive !== bLive) return aLive - bLive;
    return a.kickoffIso.localeCompare(b.kickoffIso);
  });

  const visible = maxItems > 0 ? ordered.slice(0, maxItems) : ordered;
  const hasLive = useMemo(() => visible.some(isMatchLive), [visible]);
  const nowMs = useLiveClockNow(hasLive);

  return (
    <section className="space-y-3.5" aria-labelledby="donde-ver-heading">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Tv className="w-4 h-4 text-[#00a3ff] shrink-0" />
          <h2 id="donde-ver-heading" className="text-base sm:text-lg font-display font-extrabold text-white tracking-tight">
            {title}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-300">
            <ShieldCheck className="w-3.5 h-3.5 text-[#00a3ff]" />
            <span>Solo retransmisiones legales y oficiales</span>
          </span>
          {showFullPageLink && (
            <Link
              to="/donde-ver"
              className="text-xs font-semibold text-[#00a3ff] hover:underline inline-flex items-center gap-1"
            >
              <span>Abrir TV En Directo</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>
      </div>

      {/* Country Broadcast Schedule Selector */}
      <div className="rounded-xl bg-[#0a1222] border border-[#0066ff]/30 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 text-xs text-slate-200">
          <Globe2 className="w-4 h-4 text-[#00a3ff] shrink-0" />
          <span>
            Horario y canales de emisión para{' '}
            <strong className="text-white">
              {activeZone.flag} {activeZone.label}
            </strong>
            <span className="hidden md:inline text-slate-400"> · {activeZone.primaryChannels}</span>
          </span>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {COUNTRY_BROADCAST_ZONES.map((zone) => {
            const active = zone.id === selectedZoneId;
            return (
              <button
                key={zone.id}
                type="button"
                onClick={() => setSelectedZoneId(zone.id)}
                className={`min-h-[30px] px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-[#0066ff] text-white'
                    : 'bg-[#05080f] border border-[#0066ff]/25 text-slate-300 hover:text-white hover:border-[#00a3ff]'
                }`}
              >
                {zone.flag} {zone.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Official Broadcasters Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {OFFICIAL_PLATFORMS.map((platform) => (
          <div
            key={platform.id}
            className="rounded-xl bg-[#0a1222] border border-[#0066ff]/30 p-4 flex flex-col justify-between gap-3"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-display font-bold text-white">{platform.name}</h3>
                <span className="text-[11px] font-semibold text-[#00a3ff]">
                  {platform.badgeText}
                </span>
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">{platform.country}</div>
              <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                {platform.description}
              </p>
            </div>

            <a
              href={platform.url}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[38px] px-3.5 py-2 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 transition-colors w-full sm:w-fit"
            >
              <span>{platform.ctaLabel}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        ))}
      </div>

      {/* Desktop Schedule Table + Mobile Cards */}
      {visible.length === 0 ? (
        <div className="p-6 rounded-xl bg-[#0a1222] border border-[#0066ff]/30 text-center text-xs text-slate-400">
          No hay partidos en la selección actual para mostrar su programación oficial.
        </div>
      ) : (
        <>
          <div className="hidden md:block rounded-xl border border-[#0066ff]/30 bg-[#0a1222] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#0066ff]/25 bg-[#05080f] text-[11px] font-semibold text-slate-300">
                    <th className="py-2.5 pl-4 pr-2">Partido</th>
                    <th className="py-2.5 px-2 whitespace-nowrap">
                      Hora ({activeZone.label})
                    </th>
                    <th className="py-2.5 px-2">Competición</th>
                    <th className="py-2.5 px-2">Canal oficial</th>
                    <th className="py-2.5 pl-2 pr-4 text-right whitespace-nowrap">Emisión legal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#0066ff]/15 text-xs sm:text-[13px]">
                  {visible.map((match) => {
                    const live = isMatchLive(match);
                    const finished = ['FT', 'AET', 'PEN'].includes(match.statusShort);
                    const broadcast = getMatchBroadcast(match, selectedZoneId);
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
                      <tr key={match.id} className="hover:bg-[#101c33] transition-colors">
                        <td className="py-2.5 pl-4 pr-2">
                          <Link
                            to={`/partido/${match.id}`}
                            className="flex items-center gap-2 min-w-0 hover:text-[#00a3ff] transition-colors"
                          >
                            <TeamBadge
                              name={match.homeTeam.name}
                              shortCode={match.homeTeam.shortCode}
                              logo={match.homeTeam.logo}
                              primaryColor={match.homeTeam.primaryColor}
                              size="sm"
                            />
                            <span className="font-medium text-white truncate">
                              {match.homeTeam.name}
                            </span>
                            <span className="font-mono text-slate-400 shrink-0 tabular-nums">
                              {match.homeScore !== null && match.awayScore !== null
                                ? `${match.homeScore}-${match.awayScore}`
                                : 'vs'}
                            </span>
                            <TeamBadge
                              name={match.awayTeam.name}
                              shortCode={match.awayTeam.shortCode}
                              logo={match.awayTeam.logo}
                              primaryColor={match.awayTeam.primaryColor}
                              size="sm"
                            />
                            <span className="font-medium text-white truncate">
                              {match.awayTeam.name}
                            </span>
                          </Link>
                        </td>
                        <td className="py-2.5 px-2 font-mono tabular-nums whitespace-nowrap">
                          <span className={live ? 'text-[#00a3ff] font-bold' : 'text-slate-200'}>
                            {timeDisplay}
                          </span>
                        </td>
                        <td className="py-2.5 px-2 text-slate-300 truncate max-w-[180px]">
                          <Link to={`/liga/${match.leagueId}`} className="hover:text-[#00a3ff]">
                            {match.leagueName}
                          </Link>
                        </td>
                        <td className="py-2.5 px-2">
                          <span className="font-medium text-white">{broadcast.channel}</span>
                        </td>
                        <td className="py-2.5 pl-2 pr-4 text-right whitespace-nowrap">
                          <a
                            href={broadcast.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#05080f] hover:bg-[#0066ff] text-[#00a3ff] hover:text-white border border-[#0066ff]/40 text-xs font-semibold transition-colors"
                          >
                            <span>{broadcast.ctaLabel}</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5 md:hidden">
            {visible.map((match) => {
              const live = isMatchLive(match);
              const finished = ['FT', 'AET', 'PEN'].includes(match.statusShort);
              const broadcast = getMatchBroadcast(match, selectedZoneId);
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
                <div
                  key={match.id}
                  className="rounded-xl bg-[#0a1222] border border-[#0066ff]/30 p-3.5 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[#00a3ff] truncate">{match.leagueName}</span>
                    <span className={`font-mono tabular-nums shrink-0 ${live ? 'text-[#00a3ff] font-bold' : 'text-slate-200'}`}>
                      {timeDisplay}
                    </span>
                  </div>

                  <Link
                    to={`/partido/${match.id}`}
                    className="flex items-center justify-between gap-2 text-sm font-semibold text-white"
                  >
                    <span className="truncate">{match.homeTeam.name}</span>
                    <span className="font-mono text-[#00a3ff] tabular-nums shrink-0">
                      {match.homeScore !== null && match.awayScore !== null
                        ? `${match.homeScore} - ${match.awayScore}`
                        : 'vs'}
                    </span>
                    <span className="truncate text-right">{match.awayTeam.name}</span>
                  </Link>

                  <div className="pt-2 border-t border-[#0066ff]/20 flex items-center justify-between gap-2">
                    <span className="text-xs text-slate-300 truncate">{broadcast.channel}</span>
                    <a
                      href={broadcast.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[34px] px-3 py-1 rounded-lg bg-[#0066ff] text-white font-semibold text-xs inline-flex items-center gap-1 shrink-0"
                    >
                      <span>{broadcast.ctaLabel}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
