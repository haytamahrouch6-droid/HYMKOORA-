import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ExternalLink, MapPin, Newspaper, Star, User } from 'lucide-react';
import { TeamBadge } from '../components/BrandLogo';
import { DataSourceNotice } from '../components/DataSourceNotice';
import { MatchGroupList } from '../components/MatchRow';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { StandingsTable } from '../components/StandingsTable';
import { useAuth } from '../context/AuthContext';
import { useFavorites } from '../context/FavoritesContext';
import { fetchNews, fetchTeamDetail, fetchTeamSquad, fetchTransfers } from '../lib/api';
import { recordQueryHistory } from '../lib/queryHistory';
import type { DataSourceMode, NewsArticleItem, TeamDetailPayload, WorldPlayerItem } from '../types/football';

type TeamTab = 'overview' | 'squad' | 'standings' | 'news';

export function TeamDetailPage() {
  const { id } = useParams();
  const teamId = Number(id);
  const [tab, setTab] = useState<TeamTab>('overview');
  const [payload, setPayload] = useState<TeamDetailPayload | null>(null);
  const [source, setSource] = useState<DataSourceMode>('unavailable');
  const [notice, setNotice] = useState<string | undefined>();
  const [updatedAt, setUpdatedAt] = useState<string | undefined>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [realSquad, setRealSquad] = useState<WorldPlayerItem[]>([]);
  const [squadLoading, setSquadLoading] = useState(false);
  const [teamNews, setTeamNews] = useState<NewsArticleItem[]>([]);
  const [teamNewsLoading, setTeamNewsLoading] = useState(false);

  const { user } = useAuth();
  const { isFavoriteTeam, toggleFavoriteTeam } = useFavorites();

  const loadTeam = useCallback(async () => {
    if (!Number.isInteger(teamId) || teamId <= 0) {
      setError('Equipo no válido.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetchTeamDetail(teamId);
      setPayload(res.data);
      setSource(res.source);
      setNotice(res.notice);
      setUpdatedAt(res.updatedAt);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar el equipo.');
    } finally {
      setLoading(false);
    }
  }, [teamId]);

  useEffect(() => {
    loadTeam();
  }, [loadTeam]);

  useEffect(() => {
    if (tab !== 'squad' || !Number.isInteger(teamId) || teamId <= 0) return;
    let cancelled = false;
    setSquadLoading(true);
    fetchTeamSquad(teamId)
      .then((res) => {
        if (!cancelled) {
          setRealSquad(res.data?.players ?? []);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setSquadLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [tab, teamId]);

  useEffect(() => {
    if (!payload?.team) return;
    recordQueryHistory(user?.uid, {
      type: 'team',
      title: payload.team.name,
      subtitle: `${payload.team.leagueName} · ${payload.team.country}`,
      url: `/equipo/${payload.team.id}`,
    });
  }, [payload?.team?.id, user?.uid]);

  useEffect(() => {
    if (tab !== 'news' || !payload?.team) return;
    let cancelled = false;
    setTeamNewsLoading(true);
    const clubName = payload.team.name.toLowerCase();
    const clubWords = clubName
      .split(/\s+/)
      .filter((w) => w.length >= 4 && !['club', 'real', 'athletic', 'united', 'city', 'sporting'].includes(w));

    Promise.all([fetchNews().catch(() => null), fetchTransfers().catch(() => null)])
      .then(([newsRes, transfersRes]) => {
        if (cancelled) return;
        const rawNews = newsRes?.data ?? [];
        const rawTransfers: NewsArticleItem[] = (transfersRes?.data?.items ?? []).map((tr) => ({
          id: `team-tr-${tr.id}`,
          title: tr.title || `${tr.playerName}: ${tr.fromTeam ?? ''} → ${tr.toTeam ?? ''}`,
          summary: tr.summary || tr.feeOrDetail || '',
          category: 'Fichajes',
          imageUrl: tr.imageUrl || tr.playerPhoto || undefined,
          externalUrl: tr.externalUrl || undefined,
          publishedAt: tr.transferDate,
          sourceName: tr.sourceName,
        }));
        const matched = [...rawNews, ...rawTransfers].filter((item) => {
          const hay = `${item.title} ${item.summary}`.toLowerCase();
          if (hay.includes(clubName)) return true;
          return clubWords.some((w) => hay.includes(w));
        });
        setTeamNews(matched);
      })
      .finally(() => {
        if (!cancelled) setTeamNewsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [tab, payload?.team]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-32 rounded-[13px] bg-[#141e30] border border-[#29374c] animate-pulse" />
        <div className="h-64 rounded-[13px] bg-[#141e30] border border-[#29374c] animate-pulse" />
      </div>
    );
  }

  if (error || !payload) {
    return (
      <div className="p-6 rounded-[13px] bg-[#141e30] border border-red-500/30 text-sm text-red-300">
        {error ?? 'No se encontró el equipo solicitado.'}
      </div>
    );
  }

  const { team, currentRank, points, form, seasonStats, recentMatches, upcomingMatches, squad, standingsContext } = payload;
  const fav = isFavoriteTeam(team.id);

  const derivedRecentForm = recentMatches
    .filter((m) => m.homeScore !== null && m.awayScore !== null)
    .slice(0, 5)
    .map((m) => {
      const isHome = m.homeTeam.id === team.id;
      const gf = isHome ? (m.homeScore ?? 0) : (m.awayScore ?? 0);
      const ga = isHome ? (m.awayScore ?? 0) : (m.homeScore ?? 0);
      const code = gf > ga ? 'W' : gf < ga ? 'L' : 'D';
      const opp = isHome ? m.awayTeam.shortCode : m.homeTeam.shortCode;
      return {
        id: m.id,
        code,
        label: code === 'W' ? 'G' : code === 'D' ? 'E' : 'P',
        tooltip: `${isHome ? 'vs' : '@'} ${opp} (${m.homeScore}-${m.awayScore})`,
      };
    });

  const lastFiveBadges =
    derivedRecentForm.length > 0
      ? derivedRecentForm
      : (form || '')
          .slice(-5)
          .split('')
          .filter(Boolean)
          .map((ch, idx) => {
            const up = ch.toUpperCase();
            return {
              id: idx,
              code: up,
              label: up === 'W' ? 'G' : up === 'D' ? 'E' : up === 'L' ? 'P' : up,
              tooltip: up === 'W' ? 'Victoria' : up === 'D' ? 'Empate' : 'Derrota',
            };
          });

  return (
    <div className="space-y-5">
      {/* Team Hero */}
      <section className="hym-hero-panel p-5 sm:p-6 rounded-[13px] bg-gradient-to-br from-[#08152b] via-[#0a1222] to-[#05080f] border border-[#1d2c4a] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <TeamBadge
            name={team.name}
            shortCode={team.shortCode}
            logo={team.logo}
            primaryColor={team.primaryColor}
            size="lg"
          />
          <div className="min-w-0">
            <div className="text-xs text-slate-400">
              <Link to={`/liga/${team.leagueId}`} className="text-[#00a3ff] hover:underline font-semibold">
                {team.leagueName}
              </Link>
              <span> · {team.country}</span>
              {currentRank !== null && (
                <span className="font-mono tabular-nums text-[#f5c451]"> · Posición #{currentRank}</span>
              )}
              {points !== null && (
                <span className="font-mono tabular-nums text-white"> · {points} pts</span>
              )}
            </div>
            <h1 className="text-2xl font-display font-bold text-white truncate mt-0.5">
              {team.name}
            </h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
              {(team.venue || team.city) && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-[#00a3ff]" />
                  <span>
                    {team.venue || 'Estadio'}
                    {team.city ? ` · ${team.city}` : ''}
                  </span>
                </span>
              )}
              {team.coach && (
                <span className="inline-flex items-center gap-1">
                  <User className="w-3.5 h-3.5 text-[#f5c451]" />
                  {team.coach}
                </span>
              )}
            </div>

            {lastFiveBadges.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Últimos 5 resultados:
                </span>
                <div className="flex items-center gap-1.5">
                  {lastFiveBadges.map((item) => {
                    const pillCls =
                      item.code === 'W'
                        ? 'bg-[#0066ff]/25 text-[#00a3ff] border-[#00a3ff]/50'
                        : item.code === 'D'
                          ? 'bg-[#f5c451]/15 text-[#f5c451] border-[#f5c451]/45'
                          : 'bg-rose-500/15 text-rose-400 border-rose-500/35';
                    return (
                      <span
                        key={item.id}
                        title={item.tooltip}
                        className={`w-6 h-6 inline-flex items-center justify-center rounded-md text-[11px] font-mono font-bold border ${pillCls}`}
                      >
                        {item.label}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => toggleFavoriteTeam(team.id)}
          className={`min-h-[42px] px-4 py-2 rounded-lg border text-xs font-medium inline-flex items-center gap-2 transition-colors shrink-0 ${
            fav
              ? 'bg-[#f5c451]/15 border-[#f5c451]/60 text-[#f5c451]'
              : 'bg-[#05080f] border-[#1d2c4a] text-slate-300 hover:text-white'
          }`}
        >
          <Star className={`w-4 h-4 ${fav ? 'fill-[#f5c451] text-[#f5c451]' : ''}`} />
          <span>{fav ? 'En favoritos' : 'Añadir a favoritos'}</span>
        </button>
      </section>

      <DataSourceNotice
        source={source}
        notice={notice}
        updatedAt={updatedAt}
        onRefresh={loadTeam}
        refreshing={loading}
      />

      {/* Season Stats Strip */}
      <section className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5">
        {[
          { label: 'Partidos', val: seasonStats.played, available: true },
          { label: 'Victorias', val: seasonStats.wins, available: true },
          { label: 'Goles a favor', val: seasonStats.goalsFor, available: true },
          { label: 'Goles en contra', val: seasonStats.goalsAgainst, available: true },
          {
            label: 'Posesión media',
            val: seasonStats.avgPossession !== null ? `${seasonStats.avgPossession}%` : 'Datos no disponibles',
            available: seasonStats.avgPossession !== null,
          },
          {
            label: 'Tiros / partido',
            val: seasonStats.shotsPerGame !== null ? seasonStats.shotsPerGame : 'Datos no disponibles',
            available: seasonStats.shotsPerGame !== null,
          },
        ].map((item) => (
          <div
            key={item.label}
            className="p-3.5 rounded-[13px] bg-[#0a1222] border border-[#1d2c4a]"
          >
            <div className="text-xs text-slate-400">{item.label}</div>
            <div
              className={`mt-1 ${
                item.available
                  ? 'text-xl font-mono font-bold text-white tabular-nums'
                  : 'text-xs font-medium text-amber-300/90'
              }`}
            >
              {item.val}
            </div>
          </div>
        ))}
      </section>

      {/* Tabs */}
      <div className="flex items-center gap-1 p-1 rounded-lg bg-[#05080f] border border-[#1d2c4a] overflow-x-auto w-fit max-w-full">
        {(
          [
            ['overview', 'Partidos y Últimos 5'],
            ['squad', 'Plantilla y Rendimiento'],
            ['standings', 'Clasificación'],
            ['news', 'Noticias del equipo'],
          ] as [TeamTab, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`min-h-[36px] px-3.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
              tab === key
                ? 'bg-[#0066ff] text-white font-semibold'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="space-y-6">
          {derivedRecentForm.length > 0 && (
            <div className="rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-display font-semibold text-white">
                  Últimos cinco resultados de {team.shortCode || team.name}
                </h2>
                <span className="text-[11px] font-mono text-slate-400">G = 3 pts · E = 1 pt · P = 0 pts</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {derivedRecentForm.map((item) => {
                  const pillCls =
                    item.code === 'W'
                      ? 'bg-[#0066ff]/20 text-[#00a3ff] border-[#00a3ff]/45'
                      : item.code === 'D'
                        ? 'bg-[#f5c451]/15 text-[#f5c451] border-[#f5c451]/45'
                        : 'bg-rose-500/15 text-rose-400 border-rose-500/35';
                  return (
                    <Link
                      key={item.id}
                      to={`/partido/${item.id}`}
                      className={`px-2.5 py-1.5 rounded-lg border text-xs font-mono font-semibold inline-flex items-center gap-1.5 hover:opacity-90 ${pillCls}`}
                    >
                      <span className="font-bold">{item.label}</span>
                      <span className="text-slate-200">{item.tooltip}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}

          <div className="space-y-3">
            <h2 className="text-base font-display font-semibold text-white">
              Próximos partidos ({upcomingMatches.length})
            </h2>
            <MatchGroupList
              matches={upcomingMatches}
              emptyTitle="Sin próximos compromisos registrados"
            />
          </div>

          <div className="space-y-3">
            <h2 className="text-base font-display font-semibold text-white">
              Resultados recientes ({recentMatches.length})
            </h2>
            <MatchGroupList
              matches={recentMatches}
              emptyTitle="Sin resultados recientes disponibles"
            />
          </div>
        </div>
      )}

      {tab === 'squad' && (
        <div className="rounded-[13px] border border-[#29374c] bg-[#141e30] overflow-hidden">
          <div className="px-4 py-3 bg-[#101a2b] border-b border-[#29374c] flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-white">
              Plantilla oficial ({realSquad.length > 0 ? realSquad.length : squad.length})
            </h2>
            <Link
              to="/jugadores"
              className="text-xs font-semibold text-[#00a3ff] hover:underline"
            >
              Explorar Jugadores del Mundo
            </Link>
          </div>
          {squadLoading && realSquad.length === 0 ? (
            <div className="p-6 space-y-2.5">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-12 rounded-lg bg-[#101a2b] animate-pulse" />
              ))}
            </div>
          ) : realSquad.length > 0 ? (
            <div className="divide-y divide-[#29374c]">
              {(
                ['Porteros', 'Defensas', 'Centrocampistas', 'Delanteros'] as const
              ).map((groupLabel) => {
                const groupPlayers = realSquad.filter(
                  (p) => p.positionGroup === groupLabel,
                );
                if (groupPlayers.length === 0) return null;
                return (
                  <div key={groupLabel}>
                    <div className="px-4 py-2 bg-[#0b1526] border-b border-[#29374c] flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-[#00a3ff]">
                        {groupLabel}
                      </span>
                      <span className="font-mono text-[11px] font-semibold text-slate-400 tabular-nums">
                        {groupPlayers.length}
                      </span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-[#29374c] text-[11px] font-medium text-slate-400">
                            <th className="py-2 pl-4 pr-2 w-10 font-mono">#</th>
                            <th className="py-2 px-2">Jugador</th>
                            <th className="py-2 px-2">Posición</th>
                            <th className="py-2 px-2 hidden sm:table-cell">País / Edad</th>
                            <th className="py-2 px-2 text-right font-mono">PJ</th>
                            <th className="py-2 px-2 text-right font-mono">Goles</th>
                            <th className="py-2 px-2 text-right font-mono">Asist.</th>
                            <th className="py-2 pl-2 pr-4 text-right font-mono">TA / TR</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#29374c]/80 text-sm">
                          {groupPlayers.map((p) => (
                            <tr key={p.id} className="hover:bg-[#182338]">
                              <td className="py-2.5 pl-4 pr-2 font-mono text-xs text-slate-400 tabular-nums">
                                {p.jerseyNumber ?? '—'}
                              </td>
                              <td className="py-2.5 px-2">
                                <Link
                                  to={`/jugador/${p.playerId}?team=${team.id}&league=${team.leagueId}&season=${p.season}`}
                                  className="inline-flex items-center gap-2.5 group"
                                >
                                  <PlayerAvatar
                                    name={p.name}
                                    photo={p.photo}
                                    jerseyNumber={p.jerseyNumber}
                                    size="sm"
                                  />
                                  <span className="font-medium text-white group-hover:text-[#00a3ff] transition-colors">
                                    {p.name}
                                  </span>
                                </Link>
                              </td>
                              <td className="py-2.5 px-2 text-xs text-slate-300">{p.position}</td>
                              <td className="py-2.5 px-2 text-xs text-slate-400 hidden sm:table-cell">
                                {p.nationality ?? '—'}
                                {p.age !== null ? ` · ${p.age}` : ''}
                              </td>
                              <td className="py-2.5 px-2 text-right font-mono text-xs text-slate-300 tabular-nums">
                                {p.appearances ?? '—'}
                              </td>
                              <td className="py-2.5 px-2 text-right font-mono text-xs text-[#00a3ff] font-semibold tabular-nums">
                                {p.goals ?? '—'}
                              </td>
                              <td className="py-2.5 px-2 text-right font-mono text-xs text-slate-300 tabular-nums">
                                {p.assists ?? '—'}
                              </td>
                              <td className="py-2.5 pl-2 pr-4 text-right font-mono text-xs tabular-nums">
                                <span className="text-amber-400">{p.yellowCards ?? '—'}</span>
                                <span className="text-slate-600 mx-1">/</span>
                                <span className="text-red-400">{p.redCards ?? '—'}</span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : squad.length === 0 ? (
            <div className="p-6 text-sm text-slate-400">
              Estadísticas individuales de plantilla no disponibles en esta consulta.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#29374c] text-[11px] font-medium text-slate-400">
                    <th className="py-2.5 pl-4 pr-2 w-10 font-mono">#</th>
                    <th className="py-2.5 px-2">Jugador</th>
                    <th className="py-2.5 px-2">Posición</th>
                    <th className="py-2.5 px-2 text-right font-mono">PJ</th>
                    <th className="py-2.5 px-2 text-right font-mono">Goles</th>
                    <th className="py-2.5 px-2 text-right font-mono">Asist.</th>
                    <th className="py-2.5 pl-2 pr-4 text-right font-mono text-[#f5c451]">Nota</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#29374c]/80 text-sm">
                  {squad.map((p) => (
                    <tr key={p.id} className="hover:bg-[#182338]">
                      <td className="py-2.5 pl-4 pr-2 font-mono text-xs text-slate-400 tabular-nums">
                        {p.number}
                      </td>
                      <td className="py-2.5 px-2 font-medium text-white">{p.name}</td>
                      <td className="py-2.5 px-2 text-xs text-slate-400">{p.position}</td>
                      <td className="py-2.5 px-2 text-right font-mono text-xs text-slate-300 tabular-nums">
                        {p.appearances}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono text-xs text-white font-semibold tabular-nums">
                        {p.goals}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono text-xs text-slate-300 tabular-nums">
                        {p.assists}
                      </td>
                      <td className="py-2.5 pl-2 pr-4 text-right font-mono text-xs font-bold text-[#f5c451] tabular-nums">
                        {p.rating}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'standings' && (
        <StandingsTable standings={standingsContext} highlightTeamId={team.id} />
      )}

      {tab === 'news' && (
        <section className="space-y-3">
          {teamNewsLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-32 rounded-xl bg-[#0a1222] border border-[#1d2c4a] animate-pulse" />
              ))}
            </div>
          ) : teamNews.length === 0 ? (
            <div className="p-6 rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] text-sm text-slate-400 flex items-center gap-3">
              <Newspaper className="w-5 h-5 text-[#00a3ff] shrink-0" />
              <span>
                No hay noticias recientes registradas para {team.name} en este momento. Puedes consultar todas las noticias mundiales en{' '}
                <Link to="/noticias" className="text-[#00a3ff] font-semibold hover:underline">
                  HYMKOORA News
                </Link>.
              </span>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {teamNews.map((art) => (
                <article
                  key={art.id}
                  className="rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="px-2 py-0.5 rounded bg-[#0066ff]/20 border border-[#00a3ff]/40 text-[#00a3ff] font-semibold">
                        {art.category}
                      </span>
                      <span className="font-mono text-slate-400">
                        {new Date(art.publishedAt).toLocaleDateString('es-ES')}
                      </span>
                    </div>
                    <h3 className="text-sm font-display font-bold text-white leading-snug">
                      {art.title}
                    </h3>
                    {art.summary && (
                      <p className="text-xs text-slate-300 line-clamp-2">{art.summary}</p>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs pt-2 border-t border-[#1d2c4a]/60">
                    <span className="text-slate-400 truncate">{art.sourceName}</span>
                    {art.externalUrl && (
                      <a
                        href={art.externalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#00a3ff] font-semibold hover:underline inline-flex items-center gap-1 shrink-0"
                      >
                        <span>Leer</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
