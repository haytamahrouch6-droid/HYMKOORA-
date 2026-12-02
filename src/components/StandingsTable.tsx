import { Link } from 'react-router-dom';
import type { StandingRow } from '../types/football';
import { TeamBadge } from './BrandLogo';

function FormSequence({ form }: { form: string }) {
  if (!form) return <span className="text-slate-600">-</span>;
  return (
    <div className="flex items-center justify-end gap-1">
      {form
        .slice(-5)
        .split('')
        .map((char, idx) => {
          const upper = char.toUpperCase();
          const label = upper === 'W' ? 'G' : upper === 'D' ? 'E' : upper === 'L' ? 'P' : upper;
          const style =
            upper === 'W'
              ? 'bg-[#0066ff]/25 text-[#00a3ff] border-[#00a3ff]/50'
              : upper === 'D'
                ? 'bg-[#f5c451]/15 text-[#f5c451] border-[#f5c451]/45'
                : 'bg-rose-500/15 text-rose-400 border-rose-500/35';
          const title =
            label === 'G' ? 'Victoria (3 pts)' : label === 'E' ? 'Empate (1 pt)' : 'Derrota (0 pts)';
          return (
            <span
              key={idx}
              title={title}
              className={`w-5 h-5 inline-flex items-center justify-center rounded text-[10px] font-mono font-bold border ${style}`}
            >
              {label}
            </span>
          );
        })}
    </div>
  );
}

type StandingsTableRow = StandingRow & { rankDelta?: number };

const ZONE_SHORT_LABEL: Record<string, string> = {
  champions: 'Champions',
  europa: 'Europa',
  conference: 'Conference',
  relegation: 'Descenso',
};

function SingleStandingsTable({
  rows,
  title,
  highlightTeamId,
  showLegend = true,
}: {
  rows: StandingsTableRow[];
  title?: string;
  highlightTeamId?: number;
  showLegend?: boolean;
}) {
  const showDelta = rows.some((r) => typeof r.rankDelta === 'number' && r.rankDelta !== 0);

  return (
    <div className="rounded-[13px] border border-[#1d2c4a] bg-[#0a1222] overflow-hidden">
      {title && (
        <div className="px-4 py-2.5 bg-[#05080f] border-b border-[#1d2c4a] flex items-center justify-between">
          <h3 className="text-xs sm:text-sm font-display font-bold text-[#f5c451]">
            {title}
          </h3>
          <span className="text-[11px] font-mono text-slate-400 tabular-nums">
            {rows.length} equipos
          </span>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[#1d2c4a] bg-[#05080f] text-[11px] font-medium text-slate-400">
              <th className="py-2.5 pl-4 pr-2 w-14 text-center">#</th>
              <th className="py-2.5 px-2 min-w-[140px]">Equipo</th>
              <th className="py-2.5 px-2 text-right font-mono">PJ</th>
              <th className="py-2.5 px-2 text-right font-mono hidden sm:table-cell">G</th>
              <th className="py-2.5 px-2 text-right font-mono hidden sm:table-cell">E</th>
              <th className="py-2.5 px-2 text-right font-mono hidden sm:table-cell">P</th>
              <th className="py-2.5 px-2 text-right font-mono hidden lg:table-cell">GF:GC</th>
              <th className="py-2.5 px-2 text-right font-mono">DG</th>
              <th className="py-2.5 px-3 text-right font-mono text-[#f5c451]">PTS</th>
              <th className="py-2.5 pl-2 pr-4 text-right hidden md:table-cell">Últ. 5</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1d2c4a]/80 text-sm">
            {rows.map((row) => {
              const isHighlighted = highlightTeamId === row.teamId;
              const rankColor =
                row.zone === 'champions'
                  ? 'text-[#00a3ff]'
                  : row.zone === 'europa'
                    ? 'text-[#f5c451]'
                    : row.zone === 'conference'
                      ? 'text-sky-300'
                      : row.zone === 'relegation'
                        ? 'text-rose-400'
                        : 'text-slate-400';
              const zoneTitle = row.zone ? ZONE_SHORT_LABEL[row.zone] : undefined;
              const delta = row.rankDelta ?? 0;

              return (
                <tr
                  key={`${title ?? 'single'}-${row.teamId}-${row.rank}`}
                  className={`transition-colors hover:bg-[#101c33] ${
                    isHighlighted ? 'bg-[#0066ff]/15' : ''
                  }`}
                >
                  <td
                    title={zoneTitle}
                    className={`py-2.5 pl-4 pr-2 text-center font-mono text-xs font-bold tabular-nums whitespace-nowrap ${rankColor}`}
                  >
                    <span>{row.rank}</span>
                    {showDelta && delta !== 0 && (
                      <span
                        className={`ml-1 text-[10px] font-bold ${
                          delta > 0 ? 'text-[#00a3ff]' : 'text-rose-400'
                        }`}
                        title={
                          delta > 0
                            ? `Sube ${delta} ${delta === 1 ? 'puesto' : 'puestos'}`
                            : `Baja ${Math.abs(delta)} ${Math.abs(delta) === 1 ? 'puesto' : 'puestos'}`
                        }
                      >
                        {delta > 0 ? `+${delta}` : delta}
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-2">
                    <Link
                      to={`/equipo/${row.teamId}`}
                      className="flex items-center gap-2.5 min-w-0 hover:text-[#00a3ff] transition-colors"
                    >
                      <TeamBadge
                        name={row.teamName}
                        shortCode={row.teamShortCode}
                        logo={row.teamLogo}
                        primaryColor={row.primaryColor}
                        size="sm"
                      />
                      <span className="font-medium text-slate-100 truncate">{row.teamName}</span>
                      {zoneTitle && (
                        <span className={`hidden xl:inline text-[10px] font-medium shrink-0 ${rankColor}`}>
                          {zoneTitle}
                        </span>
                      )}
                    </Link>
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono text-xs text-slate-300 tabular-nums">
                    {row.played}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono text-xs text-slate-400 tabular-nums hidden sm:table-cell">
                    {row.win}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono text-xs text-slate-400 tabular-nums hidden sm:table-cell">
                    {row.draw}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono text-xs text-slate-400 tabular-nums hidden sm:table-cell">
                    {row.loss}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono text-xs text-slate-400 tabular-nums hidden lg:table-cell">
                    {row.goalsFor}:{row.goalsAgainst}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono text-xs text-slate-300 tabular-nums">
                    {row.goalDiff > 0 ? `+${row.goalDiff}` : row.goalDiff}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-sm font-bold text-white tabular-nums">
                    {row.points}
                  </td>
                  <td className="py-2.5 pl-2 pr-4 hidden md:table-cell">
                    <FormSequence form={row.form} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {showLegend && (
        <div className="px-4 py-2.5 bg-[#05080f] border-t border-[#1d2c4a] flex flex-wrap items-center justify-between gap-x-5 gap-y-1.5 text-xs text-slate-400">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
            <span className="inline-flex items-center gap-1.5">
              <span className="font-mono font-bold text-[#00a3ff]">#</span>
              <span>Champions / Fase final</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="font-mono font-bold text-[#f5c451]">#</span>
              <span>Europa / Repesca</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="font-mono font-bold text-sky-300">#</span>
              <span>Conference</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="font-mono font-bold text-rose-400">#</span>
              <span>Descenso</span>
            </span>
          </div>
          <span className="text-[11px] font-mono text-slate-400">
            Sistema: Victoria 3 pts · Empate 1 pt · Derrota 0 pts
          </span>
        </div>
      )}
    </div>
  );
}

export function StandingsTable({
  standings,
  standingGroups,
  highlightTeamId,
}: {
  standings: StandingsTableRow[];
  standingGroups?: { groupName: string; rows: StandingsTableRow[] }[];
  highlightTeamId?: number;
}) {
  // Derive multi-group buckets automatically if standingGroups isn't passed explicitly
  let groups = standingGroups;
  if (!groups || groups.length === 0) {
    const hasNamedGroups = standings.some((r) => Boolean(r.groupName));
    if (hasNamedGroups) {
      const groupedMap = new Map<string, StandingsTableRow[]>();
      for (const row of standings) {
        const key = row.groupName || 'Clasificación';
        const existing = groupedMap.get(key);
        if (existing) existing.push(row);
        else groupedMap.set(key, [row]);
      }
      groups = Array.from(groupedMap.entries()).map(([groupName, rows]) => ({
        groupName,
        rows,
      }));
    }
  }

  if (groups && groups.length > 1) {
    const isCompactGroups = groups.every((g) => g.rows.length <= 8);
    return (
      <div
        className={
          isCompactGroups
            ? 'grid grid-cols-1 lg:grid-cols-2 gap-4'
            : 'space-y-4'
        }
      >
        {groups.map((grp, idx) => (
          <SingleStandingsTable
            key={grp.groupName}
            title={grp.groupName}
            rows={grp.rows}
            highlightTeamId={highlightTeamId}
            showLegend={idx === groups!.length - 1}
          />
        ))}
      </div>
    );
  }

  if (standings.length === 0) {
    return (
      <div className="py-10 px-6 text-center rounded-[13px] bg-[#0a1222] border border-[#1d2c4a]">
        <p className="text-sm text-slate-400">
          Datos no disponibles para esta competición eliminatoria o fase actual.
        </p>
      </div>
    );
  }

  return (
    <SingleStandingsTable
      rows={groups?.[0]?.rows ?? standings}
      title={groups?.[0]?.groupName}
      highlightTeamId={highlightTeamId}
    />
  );
}
