import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  BellRing,
  ChevronRight,
  ExternalLink,
  LogIn,
  MessageSquare,
  Newspaper,
  Send,
  Share2,
  Star,
  Trash2,
  Users,
} from 'lucide-react';
import { LeagueBadge, TeamBadge } from '../components/BrandLogo';
import { isMatchLive } from '../components/MatchRow';
import { ShareMatchButton } from '../components/ShareMatchButton';
import { useAuth } from '../context/AuthContext';
import { useFavorites } from '../context/FavoritesContext';
import { useLocale } from '../context/LocaleContext';
import { fetchAllTeams, fetchLeagues, fetchNews, fetchRobotStatus } from '../lib/api';
import { HYMKOORA_AI_PHOTOS } from '../lib/editorialImages';
import {
  OperationType,
  db,
  handleFirestoreError,
  isClientNetworkOffline,
  isFirestoreOfflineError,
} from '../lib/firebase';
import { getCountryFlag } from '../lib/flags';
import { getLiveMatchClock, useLiveClockNow } from '../lib/liveClock';
import type { League, Match, NewsArticleItem, TeamSummary } from '../types/football';

const COMMUNITY_CHANNELS = [
  { name: 'Instagram HYM_YT', href: 'https://www.instagram.com/hym_yt1/', desc: 'Goles, clips diarios y comunidad.' },
  { name: 'TikTok HYM_YT', href: 'https://www.tiktok.com/@hym_yt?_r=1&_t=ZN-99AkqwhztI8', desc: 'Resúmenes rápidos y reacciones.' },
  { name: 'YouTube HYM_YT', href: 'https://youtube.com/@hym_yt?si=Lze5uShbwS17cXrz', desc: 'Análisis y directos especiales.' },
  { name: 'Kick en directo', href: 'https://kick.com/hym-yt', desc: 'Retransmisiones y tertulias en vivo.' },
];

type PostTopic = 'Debate' | 'Partido' | 'Fichajes' | 'Táctica' | 'Comunidad';

const POST_TOPICS: PostTopic[] = ['Debate', 'Partido', 'Fichajes', 'Táctica', 'Comunidad'];

interface CommunityPostRecord {
  id: string;
  uid: string;
  authorName: string;
  authorPhoto?: string;
  topic: PostTopic;
  matchLabel?: string;
  message: string;
  publicVisible: boolean;
  createdAtIso: string;
}

export function CommunityPage() {
  const { user, isAdmin, openAuthModal } = useAuth();
  const { favoriteTeamIds, favoriteLeagueIds, favoriteMatchIds, toggleFavoriteTeam } = useFavorites();
  const { formatMatchTime, formatMatchDateTime, t } = useLocale();

  const [matches, setMatches] = useState<Match[]>([]);
  const [teams, setTeams] = useState<TeamSummary[]>([]);
  const [leagues, setLeagues] = useState<League[]>([]);
  const [news, setNews] = useState<NewsArticleItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [posts, setPosts] = useState<CommunityPostRecord[]>([]);
  const [postsLoading, setPostsLoading] = useState(true);
  const [postsOffline, setPostsOffline] = useState(false);
  const [topicFilter, setTopicFilter] = useState<'Todos' | PostTopic>('Todos');

  const [postTopic, setPostTopic] = useState<PostTopic>('Debate');
  const [postMatchLabel, setPostMatchLabel] = useState('');
  const [postMessage, setPostMessage] = useState('');
  const [submittingPost, setSubmittingPost] = useState(false);
  const [postFeedback, setPostFeedback] = useState<string | null>(null);
  const [postError, setPostError] = useState<string | null>(null);

  const loadCommunityData = useCallback(async () => {
    setLoading(true);
    try {
      const [snap, teamsRes, leaguesRes, newsRes] = await Promise.all([
        fetchRobotStatus(),
        fetchAllTeams(),
        fetchLeagues(),
        fetchNews(),
      ]);
      setMatches(snap.matches ?? []);
      setTeams(teamsRes.data ?? []);
      setLeagues(leaguesRes.data ?? []);
      setNews((newsRes.data ?? []).slice(0, 6));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCommunityData();
  }, [loadCommunityData]);

  useEffect(() => {
    if (isClientNetworkOffline()) {
      setPostsOffline(true);
      setPostsLoading(false);
      return;
    }

    setPostsLoading(true);
    setPostsOffline(false);
    const q = query(
      collection(db, 'community_posts'),
      where('publicVisible', '==', true),
      limit(60),
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: CommunityPostRecord[] = snapshot.docs.map((d) => {
          const data = d.data() as {
            id?: string;
            uid?: string;
            authorName?: string;
            authorPhoto?: string;
            topic?: PostTopic;
            matchLabel?: string;
            message?: string;
            publicVisible?: boolean;
            createdAt?: { toDate?: () => Date };
          };
          return {
            id: data.id || d.id,
            uid: data.uid || '',
            authorName: data.authorName || 'Aficionado HYMKOORA',
            authorPhoto: data.authorPhoto,
            topic: data.topic && POST_TOPICS.includes(data.topic) ? data.topic : 'Debate',
            matchLabel: data.matchLabel,
            message: data.message || '',
            publicVisible: Boolean(data.publicVisible),
            createdAtIso: data.createdAt?.toDate
              ? data.createdAt.toDate().toISOString()
              : new Date().toISOString(),
          };
        });
        list.sort((a, b) => Date.parse(b.createdAtIso) - Date.parse(a.createdAtIso));
        setPosts(list.slice(0, 40));
        setPostsLoading(false);
      },
      (err) => {
        setPostsLoading(false);
        if (isFirestoreOfflineError(err)) {
          setPostsOffline(true);
          return;
        }
        try {
          handleFirestoreError(err, OperationType.LIST, 'community_posts');
        } catch {
          // keep community page usable even if listener encounters transient permissions/index error
        }
      },
    );

    return () => unsubscribe();
  }, []);

  const handlePublishPost = async (e: FormEvent) => {
    e.preventDefault();
    setPostError(null);
    setPostFeedback(null);

    if (!user) {
      openAuthModal('login');
      return;
    }

    const cleanMessage = postMessage.trim().slice(0, 800);
    if (cleanMessage.length < 3) {
      setPostError('Escribe al menos 3 caracteres antes de publicar.');
      return;
    }

    const cleanMatch = postMatchLabel.trim().slice(0, 120);
    const cleanAuthorName = (user.displayName || user.email?.split('@')[0] || 'Aficionado HYMKOORA')
      .trim()
      .slice(0, 100);
    const postId = `post_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`.replace(
      /[^a-zA-Z0-9_-]/g,
      '_',
    );

    setSubmittingPost(true);
    try {
      const payload = {
        id: postId,
        uid: user.uid,
        authorName: cleanAuthorName,
        ...(user.photoURL ? { authorPhoto: user.photoURL.slice(0, 500) } : {}),
        topic: postTopic,
        ...(cleanMatch ? { matchLabel: cleanMatch } : {}),
        message: cleanMessage,
        publicVisible: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'community_posts', postId), payload);
      setPostMessage('');
      setPostMatchLabel('');
      setPostFeedback('Tu comentario se ha publicado en el muro de la comunidad.');
    } catch (err) {
      if (isFirestoreOfflineError(err)) {
        setPostError('Sin conexión a internet. Conéctate para publicar en el muro.');
      } else {
        const msg = err instanceof Error ? err.message : '';
        if (msg.toLowerCase().includes('permission')) {
          setPostError(
            'Tu cuenta necesita un correo verificado (Google o verificación de email) para publicar en el muro.',
          );
        } else {
          setPostError('No se pudo publicar tu comentario en este momento.');
        }
      }
    } finally {
      setSubmittingPost(false);
    }
  };

  const handleDeletePost = async (postId: string) => {
    try {
      await deleteDoc(doc(db, 'community_posts', postId));
    } catch (err) {
      if (!isFirestoreOfflineError(err)) {
        setPostError('No tienes permiso para eliminar esta publicación.');
      }
    }
  };

  const filteredPosts = useMemo(() => {
    if (topicFilter === 'Todos') return posts;
    return posts.filter((p) => p.topic === topicFilter);
  }, [posts, topicFilter]);

  const favoriteTeams = useMemo(
    () => teams.filter((team) => favoriteTeamIds.includes(team.id)),
    [teams, favoriteTeamIds],
  );

  const favoriteLeagues = useMemo(
    () => leagues.filter((league) => favoriteLeagueIds.includes(league.id)),
    [leagues, favoriteLeagueIds],
  );

  const shareableMatches = useMemo(() => {
    return [...matches]
      .sort((a, b) => {
        const rank = (m: Match) =>
          isMatchLive(m) ? 0 : ['FT', 'AET', 'PEN'].includes(m.statusShort) ? 1 : 2;
        const diff = rank(a) - rank(b);
        if (diff !== 0) return diff;
        return a.kickoffIso.localeCompare(b.kickoffIso);
      })
      .slice(0, 8);
  }, [matches]);

  const hasLive = useMemo(
    () => shareableMatches.some((m) => isMatchLive(m)),
    [shareableMatches],
  );
  const nowMs = useLiveClockNow(hasLive);

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-2xl border border-[#00a3ff]/40 bg-[#05080f] p-5 sm:p-6">
        <img
          src={HYMKOORA_AI_PHOTOS.international}
          alt={t('communityTitle')}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-35 pointer-events-none select-none"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#05080f]/95 via-[#05080f]/85 to-[#002b73]/75 pointer-events-none"
        />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#00a3ff]">
              <Users className="w-4 h-4 shrink-0" />
              <span>Sección para seguidores · Fútbol internacional</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-white tracking-tight text-balance">
              {t('communityTitle')}
            </h1>
            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
              {t('communitySubtitle')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              to="/notificaciones"
              className="min-h-[40px] px-4 py-2 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
            >
              <BellRing className="w-4 h-4 shrink-0" />
              <span>{t('communityAlertsAction')}</span>
            </Link>
            <Link
              to="/favoritos"
              className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#0a1222] hover:bg-[#14233d] border border-[#1d2c4a] text-xs font-semibold text-slate-200 hover:text-white inline-flex items-center gap-1.5 transition-colors"
            >
              <Star className="w-3.5 h-3.5 text-[#f5c451]" />
              <span>Mis Favoritos</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Muro de la Afición HYMKOORA (Firestore Real-Time Community Wall) */}
      <section className="rounded-xl bg-[#0a1222] border border-[#1d2c4a] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-display font-bold text-white flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[#00a3ff] shrink-0" />
              <span>Muro de la Afición HYMKOORA</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Debate en tiempo real sobre partidos, fichajes y táctica con seguidores verificados.
            </p>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {(['Todos', ...POST_TOPICS] as const).map((topic) => (
              <button
                key={topic}
                type="button"
                onClick={() => setTopicFilter(topic)}
                className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
                  topicFilter === topic
                    ? 'bg-[#0066ff] border-[#00a3ff] text-white font-semibold'
                    : 'bg-[#05080f] border-[#1d2c4a] text-slate-300 hover:text-white'
                }`}
              >
                {topic}
              </button>
            ))}
          </div>
        </div>

        {/* Compose Form */}
        {user ? (
          <form onSubmit={(e) => void handlePublishPost(e)} className="space-y-3 bg-[#05080f] border border-[#1d2c4a] rounded-xl p-3.5 sm:p-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <select
                value={postTopic}
                onChange={(e) => setPostTopic(e.target.value as PostTopic)}
                aria-label="Tema de la publicación"
                className="min-h-[38px] px-3 rounded-lg bg-[#0a1222] border border-[#1d2c4a] text-xs text-white focus:outline-none focus:border-[#00a3ff]"
              >
                {POST_TOPICS.map((topic) => (
                  <option key={topic} value={topic}>
                    Tema: {topic}
                  </option>
                ))}
              </select>

              <input
                type="text"
                value={postMatchLabel}
                onChange={(e) => setPostMatchLabel(e.target.value)}
                maxLength={120}
                placeholder="Partido o club relacionado (opcional)..."
                aria-label="Partido o club relacionado"
                className="sm:col-span-2 min-h-[38px] px-3 rounded-lg bg-[#0a1222] border border-[#1d2c4a] text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-[#00a3ff]"
              />
            </div>

            <textarea
              value={postMessage}
              onChange={(e) => setPostMessage(e.target.value)}
              maxLength={800}
              rows={3}
              placeholder="Comparte tu análisis del partido, alineación o fichaje..."
              aria-label="Mensaje para la comunidad HYMKOORA"
              className="w-full p-3 rounded-lg bg-[#0a1222] border border-[#1d2c4a] text-xs sm:text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#00a3ff] resize-y"
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                {postMessage.trim().length}/800 caracteres
              </span>

              <button
                type="submit"
                disabled={submittingPost || postMessage.trim().length < 3}
                className="min-h-[38px] px-4 py-1.5 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{submittingPost ? 'Publicando...' : 'Publicar comentario'}</span>
              </button>
            </div>

            {postError && <p className="text-xs text-red-400">{postError}</p>}
            {postFeedback && <p className="text-xs text-[#00a3ff]">{postFeedback}</p>}
          </form>
        ) : (
          <div className="p-4 rounded-xl bg-[#05080f] border border-[#1d2c4a] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-slate-300">
              Inicia sesión con tu cuenta verificada para publicar comentarios y participar en el muro de aficionados HYMKOORA.
            </p>
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="min-h-[38px] px-4 py-1.5 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0 transition-colors"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Entrar para opinar</span>
            </button>
          </div>
        )}

        {/* Community Posts Feed */}
        {postsLoading ? (
          <div className="h-32 rounded-xl bg-[#05080f] border border-[#1d2c4a] animate-pulse" />
        ) : postsOffline ? (
          <div className="p-4 rounded-xl bg-[#05080f] border border-[#1d2c4a] text-xs text-slate-400">
            Modo sin conexión activo: el muro en vivo se sincronizará al recuperar internet.
          </div>
        ) : filteredPosts.length === 0 ? (
          <div className="p-6 rounded-xl bg-[#05080f] border border-[#1d2c4a] text-center text-xs text-slate-400">
            Aún no hay mensajes publicados en esta categoría. Sé el primero en abrir el debate.
          </div>
        ) : (
          <div className="divide-y divide-[#1d2c4a] rounded-xl bg-[#05080f] border border-[#1d2c4a]">
            {filteredPosts.map((post) => {
              const canDelete = Boolean(user && (user.uid === post.uid || isAdmin));
              return (
                <article key={post.id} className="p-3.5 sm:p-4 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {post.authorPhoto ? (
                        <img
                          src={post.authorPhoto}
                          alt={post.authorName}
                          referrerPolicy="no-referrer"
                          className="w-8 h-8 rounded-full object-cover border border-[#00a3ff]/60 shrink-0"
                        />
                      ) : (
                        <span className="w-8 h-8 rounded-full bg-[#0066ff]/25 text-[#00a3ff] font-bold text-xs flex items-center justify-center shrink-0">
                          {post.authorName.slice(0, 1).toUpperCase()}
                        </span>
                      )}
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-bold text-white truncate">
                          {post.authorName}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-400">
                          <span className="font-semibold text-[#00a3ff]">{post.topic}</span>
                          {post.matchLabel && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-slate-300 truncate">{post.matchLabel}</span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {formatMatchDateTime(post.createdAtIso)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => void handleDeletePost(post.id)}
                        className="p-1.5 rounded-md text-slate-400 hover:text-red-400 hover:bg-[#0a1222] transition-colors shrink-0"
                        aria-label="Eliminar publicación"
                        title="Eliminar publicación"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <p className="text-xs sm:text-sm text-slate-200 leading-relaxed whitespace-pre-wrap break-words">
                    {post.message}
                  </p>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Followed Teams & Leagues Quick Hub */}
      <section className="rounded-xl bg-[#0a1222] border border-[#1d2c4a] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-display font-bold text-white flex items-center gap-2">
              <Star className="w-4 h-4 text-[#f5c451] shrink-0" />
              <span>{t('communityFavoritesSection')}</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
              {favoriteTeams.length} equipos · {favoriteLeagues.length} ligas · {favoriteMatchIds.length} partidos seguidos
            </p>
          </div>
          <Link
            to="/equipos"
            className="text-xs font-semibold text-[#00a3ff] hover:underline inline-flex items-center gap-1"
          >
            <span>Explorar todos los clubes</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {favoriteTeams.length === 0 && favoriteLeagues.length === 0 ? (
          <div className="p-4 rounded-lg bg-[#05080f] border border-[#1d2c4a] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-slate-300">
              Añade tus equipos y ligas favoritas para recibir alertas de inicio, goles, tarjetas, descanso, final y alineaciones oficiales.
            </p>
            <Link
              to="/favoritos"
              className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-[#0066ff] text-white text-xs font-bold inline-flex items-center justify-center shrink-0"
            >
              Elegir favoritos
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {favoriteTeams.map((team) => (
              <div
                key={team.id}
                className="flex items-center justify-between gap-3 p-3 rounded-lg bg-[#05080f] border border-[#1d2c4a]"
              >
                <Link to={`/equipo/${team.id}`} className="flex items-center gap-2.5 min-w-0 flex-1">
                  <TeamBadge
                    name={team.name}
                    shortCode={team.shortCode}
                    logo={team.logo}
                    primaryColor={team.primaryColor}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white truncate">{team.name}</div>
                    <div className="text-xs text-slate-400 truncate">
                      {team.leagueName} · {team.venue || team.country}
                    </div>
                  </div>
                </Link>
                <button
                  type="button"
                  onClick={() => toggleFavoriteTeam(team.id)}
                  className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#f5c451]"
                  aria-label={`Dejar de seguir a ${team.name}`}
                >
                  <Star className="w-4 h-4 fill-[#f5c451]" />
                </button>
              </div>
            ))}

            {favoriteLeagues.map((league) => (
              <Link
                key={league.id}
                to={`/liga/${league.id}`}
                className="flex items-center justify-between gap-3 p-3 rounded-lg bg-[#05080f] border border-[#1d2c4a] hover:border-[#00a3ff]/60 transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <LeagueBadge
                    name={league.name}
                    country={league.country}
                    countryCode={league.countryCode}
                    logo={league.logo}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white truncate">{league.name}</div>
                    <div className="text-xs text-slate-400 truncate">
                      {getCountryFlag(league.country, league.countryCode)} {league.country}
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Shareable Matches & Results */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base sm:text-lg font-display font-bold text-white flex items-center gap-2">
            <Share2 className="w-4 h-4 text-[#00a3ff] shrink-0" />
            <span>{t('communityShareSection')}</span>
          </h2>
          <Link to="/resultados" className="text-xs font-semibold text-[#00a3ff] hover:underline">
            Ver todos los resultados
          </Link>
        </div>

        {loading ? (
          <div className="h-48 rounded-xl bg-[#0a1222] border border-[#1d2c4a] animate-pulse" />
        ) : shareableMatches.length === 0 ? (
          <div className="p-6 rounded-xl bg-[#0a1222] border border-[#1d2c4a] text-center text-xs text-slate-400">
            No hay partidos cargados en este instante.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {shareableMatches.map((match) => {
              const live = isMatchLive(match);
              const clock = getLiveMatchClock(match, nowMs);
              const localTime = formatMatchTime(match.kickoffIso, match.kickoffTime);
              const statusLabel = live
                ? `${t('liveNow')} · ${clock.shortText}`
                : ['FT', 'AET', 'PEN'].includes(match.statusShort)
                  ? t('finished')
                  : localTime;

              return (
                <div
                  key={match.id}
                  className="rounded-xl bg-[#0a1222] border border-[#1d2c4a] p-4 flex flex-col justify-between gap-3"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#00a3ff] truncate">
                      {getCountryFlag(match.leagueCountry)} {match.leagueName}
                    </span>
                    <span className={`font-mono tabular-nums font-semibold ${live ? 'text-[#00a3ff]' : 'text-slate-400'}`}>
                      {statusLabel}
                    </span>
                  </div>

                  <Link
                    to={`/partido/${match.id}`}
                    className="flex items-center justify-between gap-2 text-sm font-semibold text-white hover:text-[#00a3ff] transition-colors"
                  >
                    <span className="truncate flex-1">{match.homeTeam.name}</span>
                    <span className="font-mono font-bold tabular-nums px-2 shrink-0">
                      {match.homeScore !== null && match.awayScore !== null
                        ? `${match.homeScore} : ${match.awayScore}`
                        : 'vs'}
                    </span>
                    <span className="truncate flex-1 text-right">{match.awayTeam.name}</span>
                  </Link>

                  <div className="pt-2 border-t border-[#1d2c4a] flex items-center justify-between gap-2">
                    <Link
                      to={`/partido/${match.id}`}
                      className="text-xs text-slate-400 hover:text-white truncate"
                    >
                      {match.venue || 'Ficha completa del partido'}
                    </Link>
                    <ShareMatchButton match={match} compact />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Football News + Official Fan Channels */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <section className="lg:col-span-2 rounded-xl bg-[#0a1222] border border-[#1d2c4a] p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-display font-bold text-white flex items-center gap-2">
              <Newspaper className="w-4 h-4 text-[#00a3ff] shrink-0" />
              <span>{t('communityNewsSection')}</span>
            </h2>
            <Link to="/noticias" className="text-xs font-semibold text-[#00a3ff] hover:underline">
              Todas las noticias
            </Link>
          </div>

          <div className="divide-y divide-[#1d2c4a]">
            {news.length === 0 ? (
              <p className="py-4 text-xs text-slate-400">Cargando titulares oficiales del fútbol mundial...</p>
            ) : (
              news.map((item) => (
                <div key={item.id} className="py-3 first:pt-1 last:pb-1 space-y-1">
                  <div className="text-[11px] text-slate-400 flex items-center gap-2">
                    <span className="font-semibold text-[#00a3ff]">{item.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.sourceName}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatMatchDateTime(item.publishedAt)}</span>
                  </div>
                  <h3 className="text-sm font-semibold text-white leading-snug">{item.title}</h3>
                  {item.summary && (
                    <p className="text-xs text-slate-300 line-clamp-2">{item.summary}</p>
                  )}
                </div>
              ))
            )}
          </div>
        </section>

        <section className="rounded-xl bg-[#0a1222] border border-[#1d2c4a] p-4 sm:p-5 space-y-3">
          <h2 className="text-base font-display font-bold text-white">Canales oficiales HYM_YT</h2>
          <p className="text-xs text-slate-400">
            Sigue la comunidad oficial de HYMKOORA en redes sociales y directos.
          </p>
          <div className="space-y-2">
            {COMMUNITY_CHANNELS.map((ch) => (
              <a
                key={ch.href}
                href={ch.href}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-3 p-3 rounded-lg bg-[#05080f] border border-[#1d2c4a] hover:border-[#00a3ff]/60 transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white truncate">{ch.name}</div>
                  <div className="text-[11px] text-slate-400 truncate">{ch.desc}</div>
                </div>
                <ExternalLink className="w-3.5 h-3.5 text-[#00a3ff] shrink-0" />
              </a>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
