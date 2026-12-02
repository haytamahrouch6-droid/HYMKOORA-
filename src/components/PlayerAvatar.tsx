import { useEffect, useState } from 'react';

interface PlayerAvatarProps {
  name: string;
  photo: string | null | undefined;
  jerseyNumber?: number | null;
  primaryColor?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

export function PlayerAvatar({
  name,
  photo,
  jerseyNumber,
  primaryColor = '#0066ff',
  size = 'md',
  className = '',
}: PlayerAvatarProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [photo]);

  const sizeClass =
    size === 'sm'
      ? 'w-10 h-10 rounded-lg'
      : size === 'md'
        ? 'w-16 h-16 rounded-xl'
        : size === 'lg'
          ? 'w-24 h-24 rounded-xl'
          : 'w-28 h-28 sm:w-36 sm:h-36 rounded-2xl';

  if (photo && !failed) {
    return (
      <div
        className={`${sizeClass} relative overflow-hidden bg-[#060d1c] border border-[#1d3054] shrink-0 ${className}`}
      >
        <img
          src={photo}
          alt={`Fotografía de ${name}`}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover object-top"
        />
      </div>
    );
  }

  return (
    <div
      className={`${sizeClass} relative overflow-hidden bg-gradient-to-b from-[#0b1830] to-[#05080f] border border-[#1d3054] flex items-end justify-center shrink-0 select-none ${className}`}
      aria-label={`Silueta de ${name}`}
    >
      <div
        className="absolute inset-x-0 top-0 h-1"
        style={{ backgroundColor: primaryColor }}
      />
      <svg
        viewBox="0 0 80 80"
        className="w-[82%] h-[82%] text-[#1d3560]"
        fill="currentColor"
        aria-hidden="true"
      >
        <circle cx="40" cy="25" r="14" className="text-[#27467a]" fill="currentColor" />
        <path
          d="M14 78c1-18 12-27 26-27s25 9 26 27H14z"
          className="text-[#1a3158]"
          fill="currentColor"
        />
      </svg>
      {jerseyNumber !== null && jerseyNumber !== undefined && size !== 'sm' && (
        <span className="absolute bottom-1 right-1.5 font-mono text-[11px] font-bold text-[#00a3ff]/90 tabular-nums">
          #{jerseyNumber}
        </span>
      )}
    </div>
  );
}
