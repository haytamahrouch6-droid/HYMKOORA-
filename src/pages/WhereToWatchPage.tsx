import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Film, Search, ShieldCheck, Tv } from 'lucide-react';
import { DataSourceNotice } from '../components/DataSourceNotice';
import { WhereToWatchSection } from '../components/WhereToWatchSection';
import { fetchRobotStatus } from '../lib/api';
import { getMatchBroadcast } from '../lib/broadcast';
import { HYMKOORA_AI_PHOTOS } from '../lib/editorialImages';
import type { DataSourceMode, Match } from '../types/football';

type ChannelFilter = 'all' | 'movistar' | 'rtve' | 'dazn' | 'arryadia' | 'world';

export function WhereToWatchPage() {
  const [matches, setMatches] = useState<Match[]>([]);
  const [source, setSource] = useState<DataSourceMode>('unavailable');
  const [notice, setNotice] = useState<string | undefined>();
  const [updatedAt, setUpdatedAt] = useState<string | undefined>();
  const [filter, setFilter] = useState<ChannelFilter>('all');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);

  const loadSchedule = useCallback(async () => {
    setLoading(true);
    try {
      const snap = await fetchRobotStatus();
      setMatches(snap.matches);
      setSource(snap.source);
      setNotice(snap.notice);
      setUpdatedAt(snap.lastSyncAt ?? new Date().toISOString());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSchedule();
  }, [loadSchedule]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return matches.filter((m) => {
      const b = getMatchBroadcast(m);
      if (filter === 'movistar' && !/movistar/i.test(b.channel)) return false;
      if (filter === 'rtve' && !/rtve|fifa/i.test(b.channel)) return false;
      if (filter === 'dazn' && !/dazn/i.test(b.channel)) return false;
      if (filter === 'arryadia' && !/arryadia/i.test(b.channel)) return false;
      if (filter === 'world' && !/fifa|apple|espn|plataforma/i.test(b.channel)) return false;
      if (q) {
        const hay = `${m.homeTeam.name} ${m.awayTeam.name} ${m.leagueName} ${m.leagueCountry} ${b.channel}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [matches, filter, query]);

  return (
    <div className="space-y-5">
      <section className="relative overflow-hidden rounded-2xl border border-[#0066ff]/40 bg-[#05080f] p-4 sm:p-6">
        <img
          src={HYMKOORA_AI_PHOTOS.live}
          alt="TV En Directo — Canales oficiales de fútbol"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-35 pointer-events-none select-none"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#05080f]/95 via-[#05080f]/80 to-[#002b73]/70 pointer-events-none"
        />

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-[#00a3ff]">
              <Tv className="w-4 h-4" />
              <span>Programación legal y horarios de emisión por país</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-white mt-1">
              TV EN DIRECTO
            </h1>
            <p className="text-xs sm:text-sm text-slate-200 mt-1 max-w-2xl">
              Canales oficiales de fútbol, horarios locales por país y enlaces exclusivos a plataformas legales autorizadas (sin señales piratas).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              to="/ver-en-directo-gratis"
              className="min-h-[38px] px-4 py-2 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Tv className="w-3.5 h-3.5" />
              <span>VER EN DIRECTO GRATIS</span>
            </Link>
            <Link
              to="/hymkoora-tv"
              className="min-h-[38px] px-4 py-2 rounded-lg bg-[#0a1222] hover:bg-[#14233d] border border-[#00a3ff]/40 text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Film className="w-3.5 h-3.5 text-[#00a3ff]" />
              <span>HYMKOORA TV</span>
            </Link>
            <div className="min-h-[38px] px-3 py-2 rounded-lg bg-[#05080f]/90 border border-[#00a3ff]/35 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#00a3ff]" />
              <span>100% Oficial</span>
            </div>
          </div>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {(
            [
              ['all', 'Todos los canales'],
              ['movistar', 'Movistar Plus+'],
              ['rtve', 'RTVE / FIFA+ (Abierto)'],
              ['dazn', 'DAZN España'],
              ['arryadia', 'Arryadia Marruecos'],
              ['world', 'Internacional'],
            ] as [ChannelFilter, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                filter === key
                  ? 'bg-[#0066ff] text-white'
                  : 'bg-[#0a1222] border border-[#0066ff]/30 text-slate-200 hover:text-white hover:border-[#00a3ff]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#00a3ff] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar partido, liga, país o canal..."
            className="w-full min-h-[38px] pl-9 pr-3 rounded-[9px] bg-[#0a1222] border border-[#0066ff]/35 text-xs sm:text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#00a3ff]"
          />
        </div>
      </div>

      <DataSourceNotice
        source={source}
        notice={notice}
        updatedAt={updatedAt}
        onRefresh={loadSchedule}
        refreshing={loading}
      />

      {loading ? (
        <div className="h-64 rounded-xl bg-[#0a1222] border border-[#0066ff]/30 animate-pulse" />
      ) : (
        <WhereToWatchSection
          matches={filtered}
          maxItems={0}
          showFullPageLink={false}
          title={`Programación TV EN DIRECTO (${filtered.length} partidos)`}
        />
      )}
    </div>
  );
}
