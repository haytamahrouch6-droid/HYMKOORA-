import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, ExternalLink, Goal } from 'lucide-react';
import { formatMatchMinuteLabel } from '../lib/liveClock';
import type { Match } from '../types/football';
import { TeamBadge } from './BrandLogo';
import { isMatchLive } from './MatchRow';

interface WorldGoalItem {
  id: string;
  matchId: number;
  minute: number;
  extraMinute?: number;
  detail: string;
  player: string;
  scoringTeamId: number;
  scoringTeamName: string;
  scoringTeamShort: string;
  scoringTeamLogo?: string;
  scoringTeamColor: string;
  homeName: string;
  awayName: string;
  homeScore: number | null;
  awayScore: number | null;
  leagueId: number;
  leagueName: string;
  leagueCountry: string;
  isLive: boolean;
  isFinished: boolean;
  statusLabel: string;
  kickoffIso: string;
}

type GoalScopeFilter = 'all' | 'live' | 'finished';

interface WorldGoalsFeedProps {
  matches: Match[];
  maxVisible?: number;
  title?: string;
}

export function WorldGoalsFeed({
  matches,
  maxVisible = 12,
  title = 'Goles y final del partido en todas las ligas del mundo',
}: WorldGoalsFeedProps) {
  const [goalFilter, setGoalFilter] = useState<GoalScopeFilter>('all');
  const [expanded, setExpanded] = useState(false);

  const goals = useMemo<WorldGoalItem[]>(() => {
    const list: WorldGoalItem[] = [];
    for (const m of matches) {
      if (!Array.isArray(m.events) || m.events.length === 0) continue;
      const live = isMatchLive(m);
      const finished = ['FT', 'AET', 'PEN'].includes(m.statusShort);
      for (const ev of m.events) {
        if (ev.type !== 'Goal') continue;
        const isHome = ev.teamId === m.homeTeam.id;
        const scoringTeam = isHome ? m.homeTeam : m.awayTeam;
        list.push({
          id: `${m.id}-${ev.id}`,
          matchId: m.id,
          minute: ev.minute,
          extraMinute: ev.extraMinute,
          detail: ev.detail,
          player: ev.player,
          scoringTeamId: scoringTeam.id,
          scoringTeamName: scoringTeam.name,
          scoringTeamShort: scoringTeam.shortCode,
          scoringTeamLogo: scoringTeam.logo,
          scoringTeamColor: scoringTeam.primaryColor,
          homeName: m.homeTeam.name,
          awayName: m.awayTeam.name,
          homeScore: m.homeScore,
          awayScore: m.awayScore,
          leagueId: m.leagueId,
          leagueName: m.leagueName,
          leagueCountry: m.leagueCountry,
          isLive: live,
          isFinished: finished,
          statusLabel: m.statusLabel,
          kickoffIso: m.kickoffIso,
        });
      }
    }

    list.sort((a, b) => {
      if (a.isLive !== b.isLive) return a.isLive ? -1 : 1;
      const timeDiff = new Date(b.kickoffIso).getTime() - new Date(a.kickoffIso).getTime();
      if (timeDiff !== 0) return timeDiff;
      return b.minute - a.minute;
    });

    return list;
  }, [matches]);

  const liveGoalsCount = useMemo(() => goals.filter((g) => g.isLive).length, [goals]);
  const finishedGoalsCount = useMemo(() => goals.filter((g) => g.isFinished).length, [goals]);

  const filteredGoals = useMemo(() => {
    if (goalFilter === 'live') return goals.filter((g) => g.isLive);
    if (goalFilter === 'finished') return goals.filter((g) => g.isFinished);
    return goals;
  }, [goals, goalFilter]);

  const visibleGoals = expanded ? filteredGoals : filteredGoals.slice(0, maxVisible);

  return (
    <section
      className="rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] overflow-hidden"
      aria-labelledby="world-goals-heading"
    >
      <div className="px-4 py-3 bg-[#05080f] border-b border-[#1d2c4a] flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <Goal className="w-4 h-4 text-[#f5c451] shrink-0" />
          <h2
            id="world-goals-heading"
            className="text-sm sm:text-base font-display font-bold text-white truncate"
          >
            {title}
          </h2>
          <span className="font-mono text-xs text-[#00a3ff] tabular-nums shrink-0">
            ({filteredGoals.length})
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 overflow-x-auto">
            {(
              [
                ['all', `Todos (${goals.length})`],
                ['live', `En directo (${liveGoalsCount})`],
                ['finished', `Final del partido (${finishedGoalsCount})`],
              ] as [GoalScopeFilter, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setGoalFilter(key)}
                className={`min-h-[32px] px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                  goalFilter === key
                    ? 'bg-[#0066ff] text-white font-semibold'
                    : 'bg-[#101c33] text-slate-300 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <a
            href="https://futbolhorarios.com/donde-ver/"
            target="_blank"
            rel="noreferrer"
            className="min-h-[32px] px-2.5 py-1 rounded-md bg-[#101c33] border border-[#1d2c4a] hover:border-[#f5c451]/60 text-xs font-semibold text-[#f5c451] inline-flex items-center gap-1 transition-colors whitespace-nowrap"
          >
            <span>futbolhorarios.com</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>

      {visibleGoals.length === 0 ? (
        <div className="p-6 text-center text-xs text-slate-400">
          {goalFilter === 'live'
            ? 'No hay goles registrados en partidos en directo en este momento.'
            : goalFilter === 'finished'
              ? 'No hay goles registrados en partidos finalizados en la selección actual.'
              : 'Los goles aparecerán automáticamente en cuanto comiencen los partidos de la jornada.'}
        </div>
      ) : (
        <div className="divide-y divide-[#1d2c4a]/80">
          {visibleGoals.map((g) => (
            <Link
              key={g.id}
              to={`/partido/${g.matchId}`}
              className="flex items-center justify-between gap-3 px-3 sm:px-4 py-2.5 hover:bg-[#101c33] transition-colors group"
            >
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                <span
                  className={`font-mono text-xs font-bold tabular-nums w-9 shrink-0 ${
                    g.isLive ? 'text-[#00a3ff]' : 'text-slate-300'
                  }`}
                >
                  {g.minute > 0
                    ? formatMatchMinuteLabel(g.minute, g.extraMinute) || `${g.minute}'`
                    : 'GOL'}
                </span>

                <TeamBadge
                  name={g.scoringTeamName}
                  shortCode={g.scoringTeamShort}
                  logo={g.scoringTeamLogo}
                  primaryColor={g.scoringTeamColor}
                  size="sm"
                />

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-xs sm:text-[13px] truncate">
                    <span className="font-semibold text-white truncate">{g.player}</span>
                    {g.detail !== 'Gol' && (
                      <span className="text-[11px] text-[#f5c451] shrink-0">· {g.detail}</span>
                    )}
                    <span className="text-xs text-slate-400 hidden sm:inline truncate">
                      · {g.scoringTeamName}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400 truncate mt-0.5">
                    {g.homeName}{' '}
                    <span className="font-mono font-semibold text-slate-200 tabular-nums">
                      {g.homeScore ?? 0}-{g.awayScore ?? 0}
                    </span>{' '}
                    {g.awayName} · <span className="text-[#00a3ff]/90">{g.leagueName}</span>{' '}
                    ·{' '}
                    <span className={g.isLive ? 'text-[#00a3ff]' : 'text-slate-300'}>
                      {g.isLive ? 'En directo' : g.isFinished ? 'Final del partido' : g.statusLabel}
                    </span>
                  </div>
                </div>
              </div>

              <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-[#00a3ff] shrink-0 transition-colors" />
            </Link>
          ))}
        </div>
      )}

      {filteredGoals.length > maxVisible && (
        <div className="px-4 py-2.5 bg-[#05080f] border-t border-[#1d2c4a] flex items-center justify-between">
          <span className="text-xs text-slate-400 tabular-nums">
            Mostrando {visibleGoals.length} de {filteredGoals.length} goles
          </span>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="text-xs font-semibold text-[#f5c451] hover:underline"
          >
            {expanded ? 'Mostrar menos' : `Ver todos los goles (${filteredGoals.length})`}
          </button>
        </div>
      )}
    </section>
  );
}
