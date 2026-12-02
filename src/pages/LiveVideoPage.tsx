import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Film, Radio, Shield, Tv } from 'lucide-react';
import { DataSourceNotice } from '../components/DataSourceNotice';
import { LiveVideoHub } from '../components/LiveVideoHub';
import { MatchGroupList } from '../components/MatchRow';
import { fetchRobotStatus } from '../lib/api';
import { HYMKOORA_AI_PHOTOS } from '../lib/editorialImages';
import type { DataSourceMode, Match } from '../types/football';

export function LiveVideoPage() {
  const [matches, setMatches] = useState<Match[]>([]);
  const [source, setSource] = useState<DataSourceMode>('unavailable');
  const [notice, setNotice] = useState<string | undefined>();
  const [updatedAt, setUpdatedAt] = useState<string | undefined>();
  const [loading, setLoading] = useState(true);

  const loadMatches = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const snap = await fetchRobotStatus();
      setMatches(snap.matches);
      setSource(snap.source);
      setNotice(snap.notice);
      setUpdatedAt(snap.lastSyncAt ?? new Date().toISOString());
    } catch {
      // keep last loaded matches cleanly without unhandled rejection
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMatches(false);
    const id = setInterval(() => {
      void loadMatches(true);
    }, 15_000);
    return () => clearInterval(id);
  }, [loadMatches]);

  return (
    <div className="space-y-5">
      <section className="relative overflow-hidden rounded-2xl border border-[#0066ff]/40 bg-[#05080f] p-4 sm:p-6">
        <img
          src={HYMKOORA_AI_PHOTOS.live}
          alt="HYMKOORA TV — Vídeos y fútbol en directo"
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
              <Film className="w-4 h-4" />
              <span>HYMKOORA TV · Plataforma audiovisual de fútbol</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-white mt-1">
              HYMKOORA TV
            </h1>
            <p className="text-xs sm:text-sm text-slate-200 mt-1 max-w-2xl">
              Mejores goles, resúmenes oficiales, noticias, entrevistas, vídeos de clubes y jugadas destacadas reproducibles dentro de la web.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              to="/donde-ver"
              className="min-h-[38px] px-3.5 py-2 rounded-lg bg-[#05080f]/90 border border-[#00a3ff]/45 hover:border-[#00a3ff] text-xs font-semibold text-white inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Tv className="w-3.5 h-3.5 text-[#00a3ff]" />
              <span>TV En Directo</span>
            </Link>
            <Link
              to="/directo"
              className="min-h-[38px] px-3.5 py-2 rounded-lg bg-[#05080f]/90 border border-[#0066ff]/40 hover:border-[#00a3ff] text-xs font-medium text-white inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Radio className="w-3.5 h-3.5 text-[#00a3ff]" />
              <span>Marcadores directo</span>
            </Link>
            <Link
              to="/equipos"
              className="min-h-[38px] px-3.5 py-2 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Shield className="w-3.5 h-3.5" />
              <span>Todos los escudos</span>
            </Link>
          </div>
        </div>
      </section>

      <DataSourceNotice
        source={source}
        notice={notice}
        updatedAt={updatedAt}
        onRefresh={() => void loadMatches()}
        refreshing={loading}
      />

      <LiveVideoHub matches={matches} />

      {!loading && (
        <MatchGroupList
          matches={matches.slice(0, 18)}
          emptyTitle="No hay partidos cargados"
          emptyDescription="Pulsa actualizar para consultar los partidos en directo y de hoy."
        />
      )}
    </div>
  );
}
