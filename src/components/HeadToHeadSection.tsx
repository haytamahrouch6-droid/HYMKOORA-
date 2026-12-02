import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calendar, Swords } from 'lucide-react';
import type { Match, MatchTeamRef, TeamFormEntry } from '../types/football';
import { TeamBadge } from './BrandLogo';

type H2HFilter = 'all' | 'same-venue';

function FormResultSquare({ result }: { result: 'W' | 'D' | 'L' }) {
  const label = result === 'W' ? 'G' : result === 'D' ? 'E' : 'P';
  const style =
    result === 'W'
      ? 'bg-[#0066ff]/20 text-[#00a3ff] border-[#00a3ff]/40'
      : result === 'D'
        ? 'bg-[#f5c451]/15 text-[#f5c451] border-[#f5c451]/35'
        : 'bg-rose-500/15 text-rose-400 border-rose-500/30';

  return (
    <span
      className={`w-6 h-6 inline-flex items-center justify-center rounded text-[11px] font-mono font-bold border shrink-0 ${style}`}
    >
      {label}
    </span>
  );
}

function TeamRecentFormColumn({
  team,
  entries,
}: {
  team: MatchTeamRef;
  entries: TeamFormEntry[];
}) {
  const wins = entries.filter((e) => e.result === 'W').length;
  const draws = entries.filter((e) => e.result === 'D').length;
  const losses = entries.filter((e) => e.result === 'L').length;

  return (
    <div className="rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] overflow-hidden">
      <div className="px-4 py-3 bg-[#05080f] border-b border-[#1d2c4a] flex items-center justify-between gap-2">
        <Link
          to={`/equipo/${team.id}`}
          className="flex items-center gap-2 min-w-0 hover:text-[#00a3ff] transition-colors"
        >
          <TeamBadge
            name={team.name}
            shortCode={team.shortCode}
            logo={team.logo}
            primaryColor={team.primaryColor}
            size="sm"
          />
          <span className="text-sm font-semibold text-white truncate">{team.name}</span>
        </Link>
        <div className="text-[11px] font-mono text-slate-300 tabular-nums shrink-0">
          <span className="text-[#00a3ff]">{wins}G</span>
          <span aria-hidden="true" className="mx-1 text-slate-600">
            ·
          </span>
          <span className="text-[#f5c451]">{draws}E</span>
          <span aria-hidden="true" className="mx-1 text-slate-600">
            ·
          </span>
          <span className="text-rose-400">{losses}P</span>
        </div>
      </div>

      {entries.length === 0 ? (
        <div className="p-4 text-xs text-slate-400">Sin partidos recientes disponibles.</div>
      ) : (
        <div className="divide-y divide-[#1d2c4a]/80">
          {entries.map((ev) => (
            <Link
              key={ev.id}
              to={`/partido/${ev.id}`}
              className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-[#101c33] transition-colors text-xs"
            >
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <FormResultSquare result={ev.result} />
                <TeamBadge
                  name={ev.opponentName}
                  shortCode={ev.opponentShortCode}
                  logo={ev.opponentLogo}
                  size="sm"
                />
                <div className="min-w-0">
                  <div className="text-slate-100 font-medium truncate">
                    <span className="text-slate-400 mr-1.5 font-mono text-[10px]">
                      {ev.isHome ? 'L' : 'V'}
                    </span>
                    {ev.opponentName}
                  </div>
                  <div className="text-[11px] text-slate-400 truncate">
                    {ev.date} · {ev.competitionName}
                  </div>
                </div>
              </div>

              <div className="font-mono text-xs font-bold text-white tabular-nums shrink-0">
                {ev.score}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export function HeadToHeadSection({ match }: { match: Match }) {
  const [filter, setFilter] = useState<H2HFilter>('all');

  const allH2H = useMemo(() => match.h2hMatches ?? [], [match.h2hMatches]);
  const visibleH2H = useMemo(() => {
    if (filter === 'same-venue') {
      return allH2H.filter((h) => h.homeTeam.id === match.homeTeam.id);
    }
    return allH2H;
  }, [allH2H, filter, match.homeTeam.id]);

  const stats = useMemo(() => {
    let homeWins = 0;
    let awayWins = 0;
    let draws = 0;
    let homeGoals = 0;
    let awayGoals = 0;

    for (const h of visibleH2H) {
      if (h.homeScore === null || h.awayScore === null) continue;
      const matchHomeIsCurrentHome = h.homeTeam.id === match.homeTeam.id;
      const curHomeScored = matchHomeIsCurrentHome ? h.homeScore : h.awayScore;
      const curAwayScored = matchHomeIsCurrentHome ? h.awayScore : h.homeScore;

      homeGoals += curHomeScored;
      awayGoals += curAwayScored;

      if (curHomeScored > curAwayScored) homeWins += 1;
      else if (curAwayScored > curHomeScored) awayWins += 1;
      else draws += 1;
    }

    const total = homeWins + draws + awayWins;
    const avgGoals = total > 0 ? ((homeGoals + awayGoals) / total).toFixed(1) : '0.0';
    return { homeWins, draws, awayWins, homeGoals, awayGoals, total, avgGoals };
  }, [visibleH2H, match.homeTeam.id]);

  const homePct = stats.total > 0 ? Math.round((stats.homeWins / stats.total) * 100) : 0;
  const drawPct = stats.total > 0 ? Math.round((stats.draws / stats.total) * 100) : 0;
  const awayPct = stats.total > 0 ? Math.max(0, 100 - homePct - drawPct) : 0;

  return (
    <div className="space-y-4">
      {/* H2H Summary & Balance Card */}
      <section className="rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] overflow-hidden">
        <div className="px-4 py-3 bg-[#05080f] border-b border-[#1d2c4a] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Swords className="w-4 h-4 text-[#f5c451] shrink-0" />
            <h2 className="text-sm font-semibold text-white">
              Comparativa Cara a Cara (H2H)
            </h2>
          </div>

          {allH2H.length > 0 && (
            <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[#101c33] border border-[#1d2c4a]">
              <button
                type="button"
                onClick={() => setFilter('all')}
                className={`min-h-[28px] px-2.5 py-1 rounded text-[11px] font-medium whitespace-nowrap transition-colors ${
                  filter === 'all'
                    ? 'bg-[#0066ff] text-white font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Todos ({allH2H.length})
              </button>
              <button
                type="button"
                onClick={() => setFilter('same-venue')}
                className={`min-h-[28px] px-2.5 py-1 rounded text-[11px] font-medium whitespace-nowrap transition-colors ${
                  filter === 'same-venue'
                    ? 'bg-[#0066ff] text-white font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {match.homeTeam.shortCode} local
              </button>
            </div>
          )}
        </div>

        {visibleH2H.length === 0 ? (
          <div className="p-6 text-sm text-slate-400">
            No hay precedentes directos recientes para este filtro o enfrentamiento.
          </div>
        ) : (
          <div className="p-4 sm:p-5 space-y-4">
            {/* Win / Draw / Loss Counter Row */}
            <div className="grid grid-cols-3 items-center gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <TeamBadge
                  name={match.homeTeam.name}
                  shortCode={match.homeTeam.shortCode}
                  logo={match.homeTeam.logo}
                  primaryColor={match.homeTeam.primaryColor}
                  size="md"
                />
                <div className="min-w-0">
                  <div className="text-xl sm:text-2xl font-mono font-bold text-[#00a3ff] tabular-nums leading-none">
                    {stats.homeWins}
                  </div>
                  <div className="text-[11px] text-slate-300 truncate mt-1">
                    Victorias {match.homeTeam.shortCode}
                  </div>
                </div>
              </div>

              <div className="text-center">
                <div className="text-xl sm:text-2xl font-mono font-bold text-slate-200 tabular-nums leading-none">
                  {stats.draws}
                </div>
                <div className="text-[11px] text-slate-400 mt-1">Empates</div>
              </div>

              <div className="flex items-center justify-end gap-2.5 min-w-0 text-right">
                <div className="min-w-0">
                  <div className="text-xl sm:text-2xl font-mono font-bold text-[#f5c451] tabular-nums leading-none">
                    {stats.awayWins}
                  </div>
                  <div className="text-[11px] text-slate-300 truncate mt-1">
                    Victorias {match.awayTeam.shortCode}
                  </div>
                </div>
                <TeamBadge
                  name={match.awayTeam.name}
                  shortCode={match.awayTeam.shortCode}
                  logo={match.awayTeam.logo}
                  primaryColor={match.awayTeam.primaryColor}
                  size="md"
                />
              </div>
            </div>

            {/* Proportion Bar */}
            <div className="space-y-2">
              <div className="flex h-2.5 rounded-full overflow-hidden bg-[#05080f] gap-0.5">
                {homePct > 0 && (
                  <div
                    className="bg-[#0066ff] transition-all"
                    style={{ width: `${homePct}%` }}
                  />
                )}
                {drawPct > 0 && (
                  <div
                    className="bg-slate-500 transition-all"
                    style={{ width: `${drawPct}%` }}
                  />
                )}
                {awayPct > 0 && (
                  <div
                    className="bg-[#f5c451] transition-all"
                    style={{ width: `${awayPct}%` }}
                  />
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 font-mono tabular-nums">
                <span>
                  {stats.total} {stats.total === 1 ? 'partido' : 'partidos'} analizados
                </span>
                <span>
                  Goles H2H: {match.homeTeam.shortCode} {stats.homeGoals} - {stats.awayGoals}{' '}
                  {match.awayTeam.shortCode} · Promedio {stats.avgGoals} goles/partido
                </span>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Chronological H2H Match List */}
      {visibleH2H.length > 0 && (
        <section className="rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] overflow-hidden">
          <div className="px-4 py-3 bg-[#05080f] border-b border-[#1d2c4a] flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-white">
              Últimos enfrentamientos directos ({visibleH2H.length})
            </span>
            <span className="text-[11px] text-slate-400">Pulsa un partido para ver su ficha</span>
          </div>

          <div className="divide-y divide-[#1d2c4a]/80">
            {visibleH2H.map((h) => {
              const hs = h.homeScore ?? 0;
              const as = h.awayScore ?? 0;
              const homeWon = h.homeScore !== null && h.awayScore !== null && hs > as;
              const awayWon = h.homeScore !== null && h.awayScore !== null && as > hs;

              return (
                <Link
                  key={h.id}
                  to={`/partido/${h.id}`}
                  className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-[#101c33] transition-colors group"
                >
                  <div className="w-24 sm:w-32 shrink-0 min-w-0">
                    <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-300 tabular-nums">
                      <Calendar className="w-3 h-3 text-slate-500 shrink-0" />
                      <span>{h.date}</span>
                    </div>
                    <div className="text-[11px] text-slate-400 truncate mt-0.5">
                      {h.leagueName}
                    </div>
                  </div>

                  <div className="flex-1 min-w-0 grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-3">
                    <div className="flex items-center justify-end gap-2 min-w-0 text-right">
                      <span
                        className={`text-xs sm:text-sm truncate ${
                          homeWon ? 'font-bold text-white' : 'font-medium text-slate-300'
                        }`}
                      >
                        {h.homeTeam.name}
                      </span>
                      <TeamBadge
                        name={h.homeTeam.name}
                        shortCode={h.homeTeam.shortCode}
                        logo={h.homeTeam.logo}
                        primaryColor={h.homeTeam.primaryColor}
                        size="sm"
                      />
                    </div>

                    <div className="px-2.5 py-1 rounded bg-[#05080f] border border-[#1d2c4a] font-mono text-xs sm:text-sm font-bold text-[#f5c451] tabular-nums whitespace-nowrap">
                      {h.homeScore !== null && h.awayScore !== null
                        ? `${h.homeScore} - ${h.awayScore}`
                        : h.kickoffTime}
                    </div>

                    <div className="flex items-center gap-2 min-w-0">
                      <TeamBadge
                        name={h.awayTeam.name}
                        shortCode={h.awayTeam.shortCode}
                        logo={h.awayTeam.logo}
                        primaryColor={h.awayTeam.primaryColor}
                        size="sm"
                      />
                      <span
                        className={`text-xs sm:text-sm truncate ${
                          awayWon ? 'font-bold text-white' : 'font-medium text-slate-300'
                        }`}
                      >
                        {h.awayTeam.name}
                      </span>
                    </div>
                  </div>

                  <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-[#00a3ff] transition-colors shrink-0 hidden sm:block" />
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Side-by-Side Recent Form Comparison (Last 5 Games per Team) */}
      {match.teamForm && (match.teamForm.home.length > 0 || match.teamForm.away.length > 0) && (
        <div className="space-y-2.5">
          <h3 className="text-xs sm:text-sm font-semibold text-slate-300 px-1">
            Racha reciente de cada equipo (últimos 5 partidos)
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <TeamRecentFormColumn team={match.homeTeam} entries={match.teamForm.home} />
            <TeamRecentFormColumn team={match.awayTeam} entries={match.teamForm.away} />
          </div>
        </div>
      )}
    </div>
  );
}
