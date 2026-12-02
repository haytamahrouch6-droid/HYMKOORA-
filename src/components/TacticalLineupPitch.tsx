import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  ChevronRight,
  Clock,
  Goal,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useLocale } from '../context/LocaleContext';
import type {
  LineupStatus,
  MatchTeamRef,
  PlayerLineup,
  TeamLineup,
} from '../types/football';
import { TeamBadge } from './BrandLogo';
import { PlayerAvatar } from './PlayerAvatar';

interface TacticalLineupPitchProps {
  homeTeam: MatchTeamRef;
  awayTeam: MatchTeamRef;
  homeLineup: TeamLineup;
  awayLineup: TeamLineup;
  lineupStatus?: LineupStatus;
  confirmedAt?: string | null;
  confirmedTimeSpain?: string | null;
  lineupNote?: string;
}

function getLateralScore(player: PlayerLineup, fallbackIdx: number): number {
  const abbr = (player.positionAbbr || '').toUpperCase();
  if (/^(LB|LWB|LM|LW|LF|LCB|L)/.test(abbr) || abbr.endsWith('-L')) return -2 + fallbackIdx * 0.01;
  if (/^(RB|RWB|RM|RW|RF|RCB|R)/.test(abbr) || abbr.endsWith('-R')) return 2 + fallbackIdx * 0.01;
  if (/CD-L/.test(abbr)) return -0.7 + fallbackIdx * 0.01;
  if (/CD-R/.test(abbr)) return 0.7 + fallbackIdx * 0.01;
  if (/AM-L/.test(abbr)) return -1.5 + fallbackIdx * 0.01;
  if (/AM-R/.test(abbr)) return 1.5 + fallbackIdx * 0.01;
  return (fallbackIdx - 1) * 0.1;
}

function splitIntoFormationRows(lineup: TeamLineup): PlayerLineup[][] {
  const xi = [...lineup.startXI].sort(
    (a, b) => (a.formationPlace ?? 99) - (b.formationPlace ?? 99),
  );
  if (xi.length === 0) return [];

  const gkIndex = xi.findIndex((p) => p.pos === 'G' || p.formationPlace === 1);
  const gk = gkIndex >= 0 ? xi[gkIndex] : xi[0];
  const outfield = xi.filter((_, idx) => idx !== (gkIndex >= 0 ? gkIndex : 0));

  const parsedLines = lineup.formation
    .split(/[-–\s]+/)
    .map((n) => Number.parseInt(n, 10))
    .filter((n) => Number.isFinite(n) && n > 0);

  const linesSum = parsedLines.reduce((acc, n) => acc + n, 0);

  if (parsedLines.length > 0 && linesSum === outfield.length) {
    const rows: PlayerLineup[][] = [[gk]];
    let cursor = 0;
    for (const count of parsedLines) {
      const slice = outfield.slice(cursor, cursor + count);
      slice.sort(
        (a, b) => getLateralScore(a, slice.indexOf(a)) - getLateralScore(b, slice.indexOf(b)),
      );
      rows.push(slice);
      cursor += count;
    }
    return rows;
  }

  const defs = outfield.filter((p) => p.pos === 'D');
  const mids = outfield.filter((p) => p.pos === 'M');
  const fwds = outfield.filter((p) => p.pos === 'F');
  return [[gk], defs, mids, fwds].filter((r) => r.length > 0);
}

function formatPositionEs(pos: PlayerLineup['pos'], abbr?: string): string {
  if (abbr && /^(POR|DEF|MED|DEL)$/i.test(abbr)) return abbr.toUpperCase();
  switch (pos) {
    case 'G':
      return abbr ? `POR (${abbr})` : 'Portero';
    case 'D':
      return abbr ? `DEF (${abbr})` : 'Defensa';
    case 'M':
      return abbr ? `MED (${abbr})` : 'Centrocampista';
    case 'F':
      return abbr ? `DEL (${abbr})` : 'Delantero';
  }
}

interface PositionedNode {
  player: PlayerLineup;
  xPct: number;
  yPct: number;
  side: 'home' | 'away';
  teamId: number;
  kitColor: string;
}

export function TacticalLineupPitch({
  homeTeam,
  awayTeam,
  homeLineup,
  awayLineup,
  lineupStatus,
  confirmedAt,
  confirmedTimeSpain,
  lineupNote,
}: TacticalLineupPitchProps) {
  const { formatMatchTime } = useLocale();
  const [selectedPlayer, setSelectedPlayer] = useState<{
    player: PlayerLineup;
    teamId: number;
    teamName: string;
    teamLogo?: string;
  } | null>(null);

  const localConfirmedTime = confirmedAt
    ? formatMatchTime(confirmedAt, confirmedTimeSpain ?? '')
    : confirmedTimeSpain ?? null;

  const homeKit = '#0066ff';
  const awayKit = '#ffffff';

  const resolvedStatus: LineupStatus =
    lineupStatus ??
    (homeLineup.confirmed || awayLineup.confirmed
      ? 'CONFIRMED'
      : homeLineup.status ?? awayLineup.status ?? 'PROBABLE');

  const nodes = useMemo<PositionedNode[]>(() => {
    const out: PositionedNode[] = [];

    // Home occupies top half (y: 8% .. 44%)
    const homeRows = splitIntoFormationRows(homeLineup);
    homeRows.forEach((row, rIdx) => {
      const yPct =
        homeRows.length <= 1 ? 24 : 8 + (rIdx / (homeRows.length - 1)) * 35;
      row.forEach((p, cIdx) => {
        const xPct = row.length === 1 ? 50 : 13 + (cIdx / (row.length - 1)) * 74;
        out.push({
          player: p,
          xPct,
          yPct,
          side: 'home',
          teamId: homeTeam.id,
          kitColor: homeKit,
        });
      });
    });

    // Away occupies bottom half mirrored (y: 92% .. 56%)
    const awayRows = splitIntoFormationRows(awayLineup);
    awayRows.forEach((row, rIdx) => {
      const yPct =
        awayRows.length <= 1 ? 76 : 92 - (rIdx / (awayRows.length - 1)) * 35;
      const reversedRow = [...row].reverse();
      reversedRow.forEach((p, cIdx) => {
        const xPct =
          reversedRow.length === 1 ? 50 : 13 + (cIdx / (reversedRow.length - 1)) * 74;
        out.push({
          player: p,
          xPct,
          yPct,
          side: 'away',
          teamId: awayTeam.id,
          kitColor: awayKit,
        });
      });
    });

    return out;
  }, [homeLineup, awayLineup, homeTeam.id, awayTeam.id]);

  return (
    <div className="space-y-4">
      {/* Status & Tactical Overview Strip (unboxed clean metadata + explicit text state) */}
      <div className="rounded-xl bg-[#0a1222] border border-[#0066ff]/35 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
          {resolvedStatus === 'CONFIRMED' ? (
            <span className="inline-flex items-center gap-1.5 font-extrabold tracking-wide text-[#00a3ff]">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>ALINEACIÓN CONFIRMADA</span>
            </span>
          ) : resolvedStatus === 'PROBABLE' ? (
            <span className="inline-flex items-center gap-1.5 font-extrabold tracking-wide text-amber-300">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>ALINEACIÓN PROBABLE</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 font-extrabold tracking-wide text-slate-300">
              <Clock className="w-4 h-4 shrink-0 text-[#00a3ff]" />
              <span>PENDIENTE DE CONFIRMACIÓN</span>
            </span>
          )}

          <span aria-hidden="true" className="text-slate-600">
            ·
          </span>
          <span className="font-mono text-slate-200 tabular-nums">
            {homeTeam.shortCode} {homeLineup.formation} / {awayLineup.formation} {awayTeam.shortCode}
          </span>

          {localConfirmedTime && (
            <>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <span className="font-mono text-slate-300 tabular-nums">
                Confirmada a las {localConfirmedTime} (hora local)
              </span>
            </>
          )}
        </div>

        {lineupNote && (
          <p className="text-[11px] text-slate-400 leading-snug sm:text-right">{lineupNote}</p>
        )}
      </div>

      {/* 2D Football Pitch with Player Photos */}
      <div className="rounded-xl bg-[#05080f] border border-[#0066ff]/40 overflow-hidden">
        {/* Top Home Header */}
        <div className="px-4 py-2.5 bg-[#0a1222] border-b border-[#0066ff]/30 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <TeamBadge
              name={homeTeam.name}
              shortCode={homeTeam.shortCode}
              logo={homeTeam.logo}
              primaryColor={homeTeam.primaryColor}
              size="sm"
            />
            <span className="text-xs sm:text-sm font-bold text-white truncate">
              {homeTeam.name}
            </span>
          </div>
          <div className="flex items-center gap-2.5 shrink-0 text-xs">
            <span className="text-slate-300 hidden sm:inline">
              DT: {homeLineup.coach}
            </span>
            <span className="px-2 py-0.5 rounded bg-[#0066ff] text-white font-mono font-bold tabular-nums">
              {homeLineup.formation}
            </span>
          </div>
        </div>

        {/* 2D Pitch Field (Electric Blue, Black & White) */}
        <div className="relative w-full h-[690px] sm:h-[780px] bg-gradient-to-b from-[#050b18] via-[#081a38] to-[#050b18] select-none overflow-hidden">
          {/* Subtle Pitch Mowing Bands */}
          <div
            className="absolute inset-0 opacity-30 pointer-events-none"
            style={{
              backgroundImage:
                'repeating-linear-gradient(to bottom, rgba(0,102,255,0.14) 0px, rgba(0,102,255,0.14) 48px, transparent 48px, transparent 96px)',
            }}
          />

          {/* Crisp White 2D Pitch Lines */}
          <div className="absolute inset-3 border-2 border-white/30 rounded-sm pointer-events-none">
            {/* Top Penalty Box */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[54%] h-[15%] border-b-2 border-x-2 border-white/30" />
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[26%] h-[6.5%] border-b-2 border-x-2 border-white/30" />
            <div className="absolute top-[11%] left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-white/50" />

            {/* Halfway Line & Center Circle */}
            <div className="absolute top-1/2 left-0 right-0 h-[2px] bg-white/30" />
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-24 h-24 sm:w-28 sm:h-28 rounded-full border-2 border-white/30" />
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-white/60" />

            {/* Bottom Penalty Box */}
            <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[54%] h-[15%] border-t-2 border-x-2 border-white/30" />
            <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[26%] h-[6.5%] border-t-2 border-x-2 border-white/30" />
            <div className="absolute bottom-[11%] left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-white/50" />
          </div>

          {/* 22 Players on the 2D Pitch with Photographs */}
          {nodes.map((node) => {
            const p = node.player;
            const teamName = node.side === 'home' ? homeTeam.name : awayTeam.name;
            const teamLogo = node.side === 'home' ? homeTeam.logo : awayTeam.logo;
            const isSelected =
              selectedPlayer?.player.id === p.id && selectedPlayer.teamId === node.teamId;
            const displayName = p.shortName || p.name.split(' ').slice(-1)[0] || p.name;

            return (
              <button
                key={`${node.side}-${p.id}-${p.formationPlace ?? p.number}-${p.name}`}
                type="button"
                onClick={() =>
                  setSelectedPlayer({
                    player: p,
                    teamId: node.teamId,
                    teamName,
                    teamLogo,
                  })
                }
                style={{
                  left: `${node.xPct}%`,
                  top: `${node.yPct}%`,
                }}
                className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center group focus:outline-none z-10 min-w-[54px]"
              >
                <div className="relative">
                  <PlayerAvatar
                    photo={p.photo}
                    name={p.name}
                    jerseyNumber={p.number || null}
                    primaryColor={node.side === 'home' ? '#0066ff' : '#ffffff'}
                    size="sm"
                    className={`!w-10 !h-10 sm:!w-12 sm:!h-12 !rounded-full transition-transform duration-150 group-hover:scale-110 shadow-[0_4px_14px_rgba(0,0,0,0.75)] ${
                      node.side === 'home'
                        ? 'border-2 border-[#00a3ff]'
                        : 'border-2 border-white'
                    } ${isSelected ? 'ring-2 ring-white scale-110' : ''}`}
                  />

                  {/* Jersey Number Chip */}
                  <span
                    className={`absolute -bottom-1 -left-1.5 min-w-[19px] h-[18px] px-1 rounded-full font-mono text-[10px] font-extrabold tabular-nums flex items-center justify-center border shadow ${
                      node.side === 'home'
                        ? 'bg-[#0066ff] text-white border-[#05080f]'
                        : 'bg-white text-[#05080f] border-[#05080f]'
                    }`}
                  >
                    {p.number || '·'}
                  </span>

                  {/* Goal Badge */}
                  {(p.goals ?? 0) > 0 && (
                    <span
                      title={`${p.goals} gol(es)`}
                      className="absolute -top-1.5 -right-2 px-1 min-w-[17px] h-4 rounded-full bg-[#00a3ff] text-[#05080f] border border-[#05080f] text-[9px] font-mono font-extrabold flex items-center justify-center gap-0.5 shadow"
                    >
                      <Goal className="w-2.5 h-2.5" />
                      {(p.goals ?? 0) > 1 ? `×${p.goals}` : ''}
                    </span>
                  )}

                  {/* Card Badge */}
                  {((p.redCards ?? 0) > 0 || (p.yellowCards ?? 0) > 0) && (
                    <span
                      title={(p.redCards ?? 0) > 0 ? 'Tarjeta roja' : 'Tarjeta amarilla'}
                      className={`absolute -top-1 -left-1 w-2.5 h-3.5 rounded-[2px] border border-[#05080f] shadow ${
                        (p.redCards ?? 0) > 0 ? 'bg-red-500' : 'bg-amber-400'
                      }`}
                    />
                  )}

                  {/* Assist Badge */}
                  {(p.assists ?? 0) > 0 && (
                    <span
                      title={`${p.assists} asistencia(s)`}
                      className="absolute -bottom-1 -right-2 px-1 h-4 rounded-full bg-white text-[#05080f] border border-[#05080f] text-[9px] font-mono font-extrabold flex items-center justify-center shadow"
                    >
                      A
                    </span>
                  )}

                  {/* Subbed Out Badge */}
                  {p.subbedOut && (
                    <span
                      title="Sustituido"
                      className="absolute -bottom-1.5 right-2.5 w-4 h-4 rounded-full bg-[#05080f] border border-rose-400 text-rose-400 flex items-center justify-center shadow"
                    >
                      <ArrowDownLeft className="w-2.5 h-2.5" />
                    </span>
                  )}
                </div>

                <span className="mt-1 px-1.5 py-0.5 rounded bg-[#05080f]/90 border border-[#0066ff]/35 text-[10px] sm:text-[11px] font-semibold text-white max-w-[82px] sm:max-w-[104px] truncate shadow">
                  {displayName}
                </span>
              </button>
            );
          })}
        </div>

        {/* Bottom Away Header */}
        <div className="px-4 py-2.5 bg-[#0a1222] border-t border-[#0066ff]/30 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <TeamBadge
              name={awayTeam.name}
              shortCode={awayTeam.shortCode}
              logo={awayTeam.logo}
              primaryColor={awayTeam.primaryColor}
              size="sm"
            />
            <span className="text-xs sm:text-sm font-bold text-white truncate">
              {awayTeam.name}
            </span>
          </div>
          <div className="flex items-center gap-2.5 shrink-0 text-xs">
            <span className="text-slate-300 hidden sm:inline">
              DT: {awayLineup.coach}
            </span>
            <span className="px-2 py-0.5 rounded bg-white text-[#05080f] font-mono font-bold tabular-nums">
              {awayLineup.formation}
            </span>
          </div>
        </div>
      </div>

      {/* Selected Player Quick Inspector */}
      {selectedPlayer && (
        <div className="rounded-xl bg-[#0a1222] border border-[#00a3ff]/60 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <PlayerAvatar
              photo={selectedPlayer.player.photo}
              name={selectedPlayer.player.name}
              jerseyNumber={selectedPlayer.player.number}
              size="sm"
            />
            <div className="min-w-0">
              <div className="text-sm font-bold text-white truncate">
                #{selectedPlayer.player.number || '-'} · {selectedPlayer.player.name}
              </div>
              <div className="text-xs text-slate-300 truncate">
                {selectedPlayer.teamName} · {formatPositionEs(selectedPlayer.player.pos, selectedPlayer.player.positionAbbr)}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
            {(selectedPlayer.player.goals ?? 0) > 0 && (
              <span className="text-[#00a3ff] font-bold">Goles: {selectedPlayer.player.goals}</span>
            )}
            {(selectedPlayer.player.assists ?? 0) > 0 && (
              <span className="text-white font-bold">Asist: {selectedPlayer.player.assists}</span>
            )}
            {(selectedPlayer.player.saves ?? 0) > 0 && (
              <span className="text-slate-200">Paradas: {selectedPlayer.player.saves}</span>
            )}
            {(selectedPlayer.player.yellowCards ?? 0) > 0 && (
              <span className="text-amber-300">Amarilla</span>
            )}
            {(selectedPlayer.player.redCards ?? 0) > 0 && (
              <span className="text-red-400 font-bold">Roja</span>
            )}
            {selectedPlayer.player.id > 0 && (
              <Link
                to={`/jugador/${selectedPlayer.player.id}?team=${selectedPlayer.teamId}`}
                className="min-h-[34px] px-3 py-1 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] text-white font-sans font-semibold inline-flex items-center gap-1 transition-colors"
              >
                <span>Ver ficha</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>
        </div>
      )}

      {/* Separated 11 Starters & Substitutes Rosters with Photos */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[
          { team: homeTeam, lineup: homeLineup, isHome: true },
          { team: awayTeam, lineup: awayLineup, isHome: false },
        ].map(({ team, lineup, isHome }) => (
          <div
            key={team.id}
            className="rounded-xl bg-[#0a1222] border border-[#0066ff]/35 overflow-hidden"
          >
            {/* Team + Coach + Formation Header */}
            <div className="px-4 py-3 bg-[#05080f] border-b border-[#0066ff]/25 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <TeamBadge
                  name={team.name}
                  shortCode={team.shortCode}
                  logo={team.logo}
                  primaryColor={team.primaryColor}
                  size="sm"
                />
                <div className="min-w-0">
                  <div className="font-bold text-sm text-white truncate">{team.name}</div>
                  <div className="text-[11px] text-slate-400 flex items-center gap-1 truncate">
                    <User className="w-3 h-3 text-[#00a3ff] shrink-0" />
                    <span className="truncate">Entrenador: {lineup.coach}</span>
                  </div>
                </div>
              </div>
              <span
                className={`px-2 py-0.5 rounded font-mono text-xs font-bold tabular-nums shrink-0 ${
                  isHome ? 'bg-[#0066ff] text-white' : 'bg-white text-[#05080f]'
                }`}
              >
                {lineup.formation}
              </span>
            </div>

            <div className="p-4 space-y-5">
              {/* 11 Titulares */}
              <div>
                <div className="flex items-center justify-between text-xs font-bold text-[#00a3ff] pb-2 border-b border-[#0066ff]/20">
                  <span>Once titular ({lineup.startXI.length})</span>
                  <span className="text-[11px] text-slate-400 font-normal">Dorsal · Posición</span>
                </div>
                <div className="divide-y divide-white/[0.06]">
                  {lineup.startXI.map((p) => (
                    <Link
                      key={`xi-${team.id}-${p.id}-${p.name}`}
                      to={p.id > 0 ? `/jugador/${p.id}?team=${team.id}` : `/equipo/${team.id}`}
                      className="py-2 flex items-center justify-between gap-2.5 text-xs sm:text-sm hover:bg-[#101c33]/70 px-1.5 -mx-1.5 rounded-lg transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-6 font-mono text-xs font-bold text-[#00a3ff] tabular-nums shrink-0">
                          {p.number || '-'}
                        </span>
                        <PlayerAvatar
                          photo={p.photo}
                          name={p.name}
                          jerseyNumber={p.number}
                          size="sm"
                          className="!w-8 !h-8 !rounded-full"
                        />
                        <span className="text-white font-medium truncate">{p.name}</span>
                        {(p.goals ?? 0) > 0 && (
                          <span className="text-[11px] font-mono text-[#00a3ff] font-bold shrink-0">
                            ⚽{(p.goals ?? 0) > 1 ? `×${p.goals}` : ''}
                          </span>
                        )}
                        {(p.assists ?? 0) > 0 && (
                          <span className="text-[11px] font-mono text-slate-200 shrink-0">A</span>
                        )}
                        {p.subbedOut && (
                          <ArrowDownLeft className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                        )}
                      </div>
                      <span className="font-mono text-[11px] text-slate-400 shrink-0">
                        {formatPositionEs(p.pos, p.positionAbbr)}
                      </span>
                    </Link>
                  ))}
                </div>
              </div>

              {/* Suplentes */}
              <div>
                <div className="flex items-center justify-between text-xs font-bold text-slate-200 pb-2 border-b border-white/10">
                  <span>Suplentes ({lineup.substitutes.length})</span>
                  <span className="text-[11px] text-slate-400 font-normal">Banquillo</span>
                </div>
                {lineup.substitutes.length === 0 ? (
                  <p className="pt-2.5 text-xs text-slate-400">
                    Sin suplentes reportados todavía para este encuentro.
                  </p>
                ) : (
                  <div className="divide-y divide-white/[0.06]">
                    {lineup.substitutes.map((p) => (
                      <Link
                        key={`sub-${team.id}-${p.id}-${p.name}`}
                        to={p.id > 0 ? `/jugador/${p.id}?team=${team.id}` : `/equipo/${team.id}`}
                        className="py-2 flex items-center justify-between gap-2.5 text-xs text-slate-300 hover:bg-[#101c33]/70 px-1.5 -mx-1.5 rounded-lg transition-colors"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-6 font-mono text-slate-400 tabular-nums shrink-0">
                            {p.number || '-'}
                          </span>
                          <PlayerAvatar
                            photo={p.photo}
                            name={p.name}
                            jerseyNumber={p.number}
                            size="sm"
                            className="!w-7 !h-7 !rounded-full"
                          />
                          <span className="truncate text-slate-100">{p.name}</span>
                          {p.subbedIn && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-mono text-[#00a3ff] font-bold shrink-0">
                              <ArrowUpRight className="w-3 h-3" />
                              Entró
                            </span>
                          )}
                          {(p.goals ?? 0) > 0 && (
                            <span className="text-[11px] font-mono text-[#00a3ff] shrink-0">
                              ⚽{(p.goals ?? 0) > 1 ? `×${p.goals}` : ''}
                            </span>
                          )}
                        </div>
                        <span className="font-mono text-[11px] text-slate-400 shrink-0">
                          {formatPositionEs(p.pos, p.positionAbbr)}
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              {/* Bajas confirmadas: lesionados / sancionados / no disponibles */}
              <div>
                <div className="flex items-center justify-between text-xs font-bold text-rose-300 pb-2 border-b border-rose-500/20">
                  <span className="inline-flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      Bajas confirmadas ({lineup.unavailablePlayers?.length ?? 0})
                    </span>
                  </span>
                  <span className="text-[11px] text-slate-400 font-normal">Lesión / Sanción</span>
                </div>
                {!lineup.unavailablePlayers || lineup.unavailablePlayers.length === 0 ? (
                  <p className="pt-2.5 text-xs text-slate-400">
                    Sin bajas confirmadas reportadas por la API para este encuentro.
                  </p>
                ) : (
                  <div className="divide-y divide-white/[0.06]">
                    {lineup.unavailablePlayers.map((inj, idx) => (
                      <div
                        key={`inj-${team.id}-${inj.id ?? idx}-${inj.name}`}
                        className="py-2 flex items-center justify-between gap-2.5 text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <PlayerAvatar
                            photo={inj.photo}
                            name={inj.name}
                            size="sm"
                            className="!w-7 !h-7 !rounded-full opacity-85"
                          />
                          <div className="min-w-0">
                            {inj.id && inj.id > 0 ? (
                              <Link
                                to={`/jugador/${inj.id}?team=${team.id}`}
                                className="font-medium text-slate-100 hover:text-[#00a3ff] truncate block"
                              >
                                {inj.name}
                              </Link>
                            ) : (
                              <span className="font-medium text-slate-100 truncate block">
                                {inj.name}
                              </span>
                            )}
                            <span className="text-[11px] text-slate-400 truncate block">
                              {inj.reason || inj.status || 'No disponible'}
                            </span>
                          </div>
                        </div>
                        {inj.status && (
                          <span className="text-[11px] font-mono text-rose-300 shrink-0">
                            {inj.status}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
