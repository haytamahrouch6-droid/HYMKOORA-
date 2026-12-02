import type { Match } from '../types/football';

function escapeIcsText(raw: string): string {
  return String(raw ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function toIcsUtcStamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${date.getUTCFullYear()}` +
    `${pad(date.getUTCMonth() + 1)}` +
    `${pad(date.getUTCDate())}` +
    `T${pad(date.getUTCHours())}` +
    `${pad(date.getUTCMinutes())}` +
    `${pad(date.getUTCSeconds())}Z`
  );
}

function resolveStartEndDates(match: Match): { start: Date; end: Date } {
  const rawIso = match.kickoffIso || `${match.date}T${match.kickoffTime || '12:00'}:00Z`;
  const parsed = new Date(rawIso);
  const start = Number.isNaN(parsed.getTime()) ? new Date(`${match.date}T12:00:00Z`) : parsed;
  const end = new Date(start.getTime() + 110 * 60_000);
  return { start, end };
}

export function buildMatchIcsContent(matches: Match[]): string {
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//HYMKOORA//Calendario Mundial de Futbol//ES',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ];

  const nowStamp = toIcsUtcStamp(new Date());

  for (const m of matches) {
    const { start, end } = resolveStartEndDates(m);
    const summary = `${m.homeTeam.name} vs ${m.awayTeam.name} (${m.leagueName})`;
    const location = [m.venue, m.city].filter(Boolean).join(', ') || m.leagueCountry;
    const description = `Competición: ${m.leagueName} (${m.round || 'Jornada'})\\nPaís: ${m.leagueCountry}\\nSeguimiento en HYMKOORA`;

    lines.push(
      'BEGIN:VEVENT',
      `UID:hymkoora-match-${m.id}@hymkoora.ai.studio`,
      `DTSTAMP:${nowStamp}`,
      `DTSTART:${toIcsUtcStamp(start)}`,
      `DTEND:${toIcsUtcStamp(end)}`,
      `SUMMARY:${escapeIcsText(summary)}`,
      `DESCRIPTION:${escapeIcsText(description)}`,
      ...(location ? [`LOCATION:${escapeIcsText(location)}`] : []),
      'END:VEVENT',
    );
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export function exportMatchesToIcs(matches: Match[], filename = 'hymkoora-partidos.ics'): void {
  if (typeof window === 'undefined' || matches.length === 0) return;
  const content = buildMatchIcsContent(matches);
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function buildGoogleCalendarUrl(match: Match): string {
  const { start, end } = resolveStartEndDates(match);
  const title = `${match.homeTeam.name} vs ${match.awayTeam.name} · ${match.leagueName}`;
  const location = [match.venue, match.city].filter(Boolean).join(', ') || match.leagueCountry;
  const details = `Partido de ${match.leagueName} (${match.round || 'Jornada'}) — Seguimiento en directo en HYMKOORA.`;
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: `${toIcsUtcStamp(start)}/${toIcsUtcStamp(end)}`,
    details,
    ...(location ? { location } : {}),
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}
