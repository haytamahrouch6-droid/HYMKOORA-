import { Link } from 'react-router-dom';
import { ChevronRight, Trophy } from 'lucide-react';
import { PRINCIPAL_COMPETITION_LOGOS } from '../lib/leagueLogos';
import { getCountryFlag } from '../lib/flags';
import { LeagueBadge } from './BrandLogo';

export function LeagueLogosStrip() {
  return (
    <section
      aria-label="Logos oficiales de todas las ligas"
      className="rounded-xl bg-[#0a1222] border border-[#1d2c4a] p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#00a3ff]">
            <Trophy className="w-4 h-4" />
            <span>Logotipos oficiales · Competiciones principales y ligas mundiales</span>
          </div>
          <h2 className="text-base sm:text-lg font-display font-bold text-white mt-0.5">
            Logos oficiales de las principales ligas del mundo
          </h2>
        </div>

        <Link
          to="/competiciones"
          className="min-h-[38px] px-3.5 py-2 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 w-fit"
        >
          <span>Ver todas las ligas y logos</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-5 gap-2.5 sm:gap-3">
        {PRINCIPAL_COMPETITION_LOGOS.map((comp) => (
          <Link
            key={comp.id}
            to={`/liga/${comp.id}`}
            className="group p-3 rounded-xl bg-[#05080f] hover:bg-[#101c33] border border-[#1d2c4a] hover:border-[#00a3ff] transition-colors flex flex-col items-center text-center gap-2"
          >
            <LeagueBadge
              leagueId={comp.id}
              name={comp.name}
              country={comp.country}
              countryCode={comp.countryCode}
              logo={comp.logo}
              size="lg"
            />
            <div className="min-w-0 w-full">
              <div className="text-xs font-semibold text-white group-hover:text-[#00a3ff] transition-colors line-clamp-2 leading-snug">
                {comp.name}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5 flex items-center justify-center gap-1 truncate">
                <span aria-hidden="true">{getCountryFlag(comp.country, comp.countryCode)}</span>
                <span className="truncate">{comp.country}</span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
