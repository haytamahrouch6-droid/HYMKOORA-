import { useEffect, useState } from 'react';
import { Shield, Trophy } from 'lucide-react';
import { useLogoOverrides } from '../context/LogoOverridesContext';
import { getCountryFlag } from '../lib/flags';
import { getOfficialLeagueLogo, getOfficialTeamLogo } from '../lib/leagueLogos';

export function BrandLogoMark({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <img
      src="/assets/aistudio/HYMKOORA-icon_46f8b21f.png"
      alt="HYMKOORA"
      className={`${className} object-contain rounded-lg shrink-0 select-none`}
    />
  );
}

export function TeamBadge({
  teamId,
  name,
  shortCode,
  logo,
  primaryColor = '#0066ff',
  size = 'md',
}: {
  teamId?: number;
  name: string;
  shortCode?: string;
  logo?: string;
  primaryColor?: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const { version } = useLogoOverrides();
  const [failed, setFailed] = useState(false);
  const resolvedLogo = getOfficialTeamLogo(teamId, logo, name);

  useEffect(() => {
    setFailed(false);
  }, [resolvedLogo, version]);

  const sizeClass =
    size === 'sm'
      ? 'w-5 h-5 text-[9px]'
      : size === 'lg'
        ? 'w-14 h-14 text-base'
        : 'w-7 h-7 text-[10px]';

  if (resolvedLogo && !failed) {
    return (
      <img
        src={resolvedLogo}
        alt={name}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${sizeClass} object-contain shrink-0 rounded-sm`}
      />
    );
  }

  const label = (shortCode || name.slice(0, 3)).toUpperCase().slice(0, 3);

  return (
    <span
      className={`${sizeClass} inline-flex items-center justify-center rounded-md font-mono font-bold tracking-tight shrink-0 border border-white/10 bg-[#121820] text-slate-100 relative overflow-hidden`}
      title={name}
    >
      <span
        className="absolute inset-x-0 top-0 h-[3px]"
        style={{ backgroundColor: primaryColor }}
      />
      <span className="relative z-10">{label || <Shield className="w-3.5 h-3.5" />}</span>
    </span>
  );
}

export function LeagueBadge({
  leagueId,
  name,
  country,
  countryCode,
  logo,
  size = 'sm',
}: {
  leagueId?: number;
  name: string;
  country?: string;
  countryCode?: string;
  logo?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl' | '2xl';
}) {
  const { version } = useLogoOverrides();
  const [failed, setFailed] = useState(false);
  const resolvedLogo = getOfficialLeagueLogo(leagueId, logo);

  useEffect(() => {
    setFailed(false);
  }, [resolvedLogo, version]);

  const sizeClass =
    size === '2xl'
      ? 'w-20 h-20 sm:w-24 sm:h-24 text-2xl rounded-2xl p-2.5'
      : size === 'xl'
        ? 'w-16 h-16 text-xl rounded-xl p-2'
        : size === 'lg'
          ? 'w-12 h-12 text-lg rounded-lg p-1.5'
          : size === 'md'
            ? 'w-9 h-9 text-sm rounded-lg p-1'
            : 'w-5 h-5 text-xs rounded-sm p-0.5';

  const flag = country || countryCode ? getCountryFlag(country, countryCode) : null;

  if (resolvedLogo && !failed) {
    return (
      <span
        className={`${sizeClass} inline-flex items-center justify-center shrink-0 bg-white/95 shadow-sm ring-1 ring-white/20 overflow-hidden`}
      >
        <img
          src={resolvedLogo}
          alt={`Logo oficial de ${name}`}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-contain select-none"
        />
      </span>
    );
  }

  return (
    <span
      className={`${sizeClass} inline-flex items-center justify-center bg-[#0066ff]/15 border border-[#00a3ff]/35 text-[#f5c451] font-mono font-semibold shrink-0`}
      title={name}
    >
      {flag && flag !== '⚽' ? (
        <span aria-hidden="true" className="leading-none">{flag}</span>
      ) : countryCode ? (
        countryCode.slice(0, 2)
      ) : (
        <Trophy className="w-4 h-4" />
      )}
    </span>
  );
}
