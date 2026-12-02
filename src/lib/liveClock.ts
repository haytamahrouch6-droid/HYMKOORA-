import { useEffect, useState } from 'react';
import type { Match } from '../types/football';

const LIVE_STATUS_SET = new Set(['LIVE', '1H', 'HT', '2H', 'ET', 'P']);
const FINISHED_STATUS_SET = new Set(['FT', 'AET', 'PEN']);

export function isMatchLiveStatus(statusShort: string): boolean {
  return LIVE_STATUS_SET.has(statusShort);
}

export function formatMatchMinuteLabel(
  minute: number | null | undefined,
  extraMinute?: number | null,
): string {
  if (typeof minute !== 'number' || !Number.isFinite(minute) || minute <= 0) {
    return '';
  }
  if (typeof extraMinute === 'number' && Number.isFinite(extraMinute) && extraMinute > 0) {
    return `${minute}+${extraMinute}'`;
  }
  return `${minute}'`;
}

export interface LiveClockDisplay {
  isLive: boolean;
  isFinished: boolean;
  isHalftime: boolean;
  /** Compact Flashscore minute or status string (e.g. "68'", "45+2'", "Desc.", "Final", "21:00") */
  shortText: string;
  /** Descriptive status string (e.g. "En directo · 68'", "45+2' · 1.ª Parte", "DESCANSO") */
  detailText: string;
  /** Real-time digital mm:ss string while ball is in play (e.g. "68:14" or "45+2:19") */
  digitalClock: string | null;
  /** Half label ("1.ª Parte", "2.ª Parte", "Descanso", "Prórroga", "Penaltis") */
  periodLabel: string;
}

export function getLiveMatchClock(match: Match, nowMs: number = Date.now()): LiveClockDisplay {
  const live = isMatchLiveStatus(match.statusShort);
  const finished = FINISHED_STATUS_SET.has(match.statusShort);

  if (!live) {
    if (finished) {
      const shortText =
        match.statusShort === 'AET'
          ? 'Fin Prór.'
          : match.statusShort === 'PEN'
            ? 'Fin Pen.'
            : 'Final';
      const detailText =
        match.statusShort === 'AET'
          ? 'FINAL · PRÓRROGA'
          : match.statusShort === 'PEN'
            ? 'FINAL · PENALTIS'
            : 'FINAL DEL PARTIDO';
      return {
        isLive: false,
        isFinished: true,
        isHalftime: false,
        shortText,
        detailText,
        digitalClock: null,
        periodLabel: match.statusLabel,
      };
    }

    const upcomingShort =
      match.statusShort === 'PST'
        ? 'Aplaz.'
        : match.statusShort === 'CANC'
          ? 'Canc.'
          : match.kickoffTime;
    return {
      isLive: false,
      isFinished: false,
      isHalftime: false,
      shortText: upcomingShort,
      detailText: `${match.kickoffTime} (ESP)`,
      digitalClock: null,
      periodLabel: match.statusLabel,
    };
  }

  if (match.statusShort === 'HT') {
    return {
      isLive: true,
      isFinished: false,
      isHalftime: true,
      shortText: 'Desc.',
      detailText: 'DESCANSO',
      digitalClock: '45:00',
      periodLabel: 'Descanso',
    };
  }

  if (match.statusShort === 'P') {
    return {
      isLive: true,
      isFinished: false,
      isHalftime: false,
      shortText: 'Pen.',
      detailText: 'TANDA DE PENALTIS',
      digitalClock: null,
      periodLabel: 'Penaltis',
    };
  }

  const baseMin = match.elapsed ?? 0;
  const baseExtra = match.elapsedExtra ?? 0;

  let deltaSec = 0;
  if (match.clockUpdatedAt) {
    const updatedMs = Date.parse(match.clockUpdatedAt);
    if (Number.isFinite(updatedMs)) {
      deltaSec = Math.max(0, Math.min(89, Math.floor((nowMs - updatedMs) / 1000)));
    }
  }

  const extraWholeMins = Math.floor(deltaSec / 60);
  const secondsPart = deltaSec % 60;
  const secStr = String(secondsPart).padStart(2, '0');

  let displayMin = baseMin;
  let displayExtra: number | null = baseExtra > 0 ? baseExtra : null;

  if (baseExtra > 0) {
    displayExtra = baseExtra + Math.min(1, extraWholeMins);
  } else if (baseMin > 0) {
    if (match.statusShort === '1H') {
      displayMin = Math.min(45, baseMin + extraWholeMins);
    } else if (match.statusShort === '2H') {
      displayMin = Math.min(90, baseMin + extraWholeMins);
    } else if (match.statusShort === 'ET') {
      displayMin = Math.min(120, baseMin + extraWholeMins);
    } else {
      displayMin = baseMin + Math.min(1, extraWholeMins);
    }
  }

  const minuteFormatted = formatMatchMinuteLabel(displayMin, displayExtra) || 'Vivo';
  const digitalClock =
    displayMin > 0
      ? displayExtra
        ? `${displayMin}+${displayExtra}:${secStr}`
        : `${String(displayMin).padStart(2, '0')}:${secStr}`
      : null;

  const periodLabel =
    match.statusShort === '1H'
      ? '1.ª Parte'
      : match.statusShort === '2H'
        ? '2.ª Parte'
        : match.statusShort === 'ET'
          ? 'Prórroga'
          : match.statusLabel || 'En directo';

  return {
    isLive: true,
    isFinished: false,
    isHalftime: false,
    shortText: minuteFormatted,
    detailText: `EN DIRECTO · ${minuteFormatted}`,
    digitalClock,
    periodLabel,
  };
}

/**
 * Shared 1-second tick hook that runs ONLY while at least one live match is visible.
 */
export function useLiveClockNow(active: boolean, intervalMs = 1000): number {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!active) return;
    setNowMs(Date.now());
    const id = setInterval(() => {
      setNowMs(Date.now());
    }, intervalMs);
    return () => clearInterval(id);
  }, [active, intervalMs]);

  return nowMs;
}
