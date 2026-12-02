import { useState, type MouseEvent } from 'react';
import { Check, Share2 } from 'lucide-react';
import { useLocale } from '../context/LocaleContext';
import type { Match } from '../types/football';

interface ShareMatchButtonProps {
  match: Match;
  compact?: boolean;
}

export function ShareMatchButton({ match, compact = false }: ShareMatchButtonProps) {
  const { t, formatMatchTime } = useLocale();
  const [copied, setCopied] = useState(false);

  const hasScore = match.homeScore !== null && match.awayScore !== null;
  const isFinished = ['FT', 'AET', 'PEN'].includes(match.statusShort);
  const isLive = ['LIVE', '1H', 'HT', '2H', 'ET', 'P'].includes(match.statusShort);
  const label = isFinished || hasScore ? t('shareResult') : t('shareMatch');

  const handleShare = async (e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.preventDefault();

    const origin =
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : 'https://hymkoora.ai.studio';
    const matchUrl = `${origin}/partido/${match.id}`;
    const localTime = formatMatchTime(match.kickoffIso, match.kickoffTime);

    const scoreLine = hasScore
      ? `${match.homeTeam.name} ${match.homeScore} - ${match.awayScore} ${match.awayTeam.name}`
      : `${match.homeTeam.name} vs ${match.awayTeam.name} (${localTime})`;

    const stateTag = isLive
      ? `En directo (${match.elapsed ?? ''}')`
      : isFinished
        ? match.statusLabel || 'Final'
        : `${match.date} · ${localTime}`;

    const goalSummary = (match.events ?? [])
      .filter((ev) => ev.type === 'Goal')
      .slice(0, 4)
      .map((g) => `${g.minute}' ${g.player}`)
      .join(', ');

    const shareText = [
      `HYMKOORA · ${match.leagueName}`,
      scoreLine,
      stateTag,
      goalSummary ? `Goles: ${goalSummary}` : '',
      match.venue ? `Estadio: ${match.venue}` : '',
      matchUrl,
    ]
      .filter(Boolean)
      .join('\n');

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: scoreLine,
          text: shareText,
          url: matchUrl,
        });
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
        return;
      } catch {
        // user cancelled or share unavailable; fallback to clipboard copy
      }
    }

    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard blocked
    }
  };

  return (
    <button
      type="button"
      onClick={(e) => void handleShare(e)}
      className={
        compact
          ? 'min-h-[34px] px-2.5 py-1 rounded-lg bg-[#05080f] hover:bg-[#0066ff]/20 border border-[#1d2c4a] hover:border-[#00a3ff]/60 text-xs font-medium text-slate-200 hover:text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0'
          : 'min-h-[36px] px-3 py-1.5 rounded-lg bg-[#0a1222] hover:bg-[#0066ff]/20 border border-[#1d2c4a] hover:border-[#00a3ff]/60 text-xs font-semibold text-slate-200 hover:text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0'
      }
      aria-label={label}
      title={label}
    >
      {copied ? (
        <>
          <Check className="w-3.5 h-3.5 text-[#00a3ff] shrink-0" />
          <span className="text-[#00a3ff]">{t('sharedCopied')}</span>
        </>
      ) : (
        <>
          <Share2 className="w-3.5 h-3.5 text-[#00a3ff] shrink-0" />
          <span>{label}</span>
        </>
      )}
    </button>
  );
}
