import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { ArrowRightLeft, ExternalLink, Newspaper, Search, ShieldCheck, X } from 'lucide-react';
import { DataSourceNotice } from '../components/DataSourceNotice';
import { fetchNews, fetchTransfers } from '../lib/api';
import { OperationType, db, handleFirestoreError, isClientNetworkOffline, isFirestoreOfflineError } from '../lib/firebase';
import type { DataSourceMode, NewsArticleItem } from '../types/football';

const CATEGORIES = [
  'Todas',
  'Internacional',
  'Últimos fichajes',
  'Mercado de transferencias',
  'Clubes',
  'Selecciones',
  'Marruecos',
  'Comunicados oficiales',
  'Fútbol femenino',
];

function matchesNewsCategory(articleCategory: string, selectedTab: string): boolean {
  if (selectedTab === 'Todas') return true;
  const art = articleCategory.trim().toLowerCase();
  const sel = selectedTab.trim().toLowerCase();
  if (art === sel) return true;
  if (sel === 'últimos fichajes' && (art === 'fichajes' || art === 'ultimos fichajes')) return true;
  if (sel === 'mercado de transferencias' && (art === 'fichajes' || art === 'mercado')) return true;
  if (sel === 'clubes' && (art === 'laliga' || art === 'champions' || art === 'análisis' || art === 'fútbol')) return true;
  if (sel === 'comunicados oficiales' && art === 'comunicados') return true;
  return false;
}

function formatArticleDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Actualidad';
  return d.toLocaleString('es-ES', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function NewsPage() {
  const [articles, setArticles] = useState<NewsArticleItem[]>([]);
  const [source, setSource] = useState<DataSourceMode>('unavailable');
  const [notice, setNotice] = useState<string | undefined>();
  const [updatedAt, setUpdatedAt] = useState<string | undefined>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [category, setCategory] = useState('Todas');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedArticle, setSelectedArticle] = useState<NewsArticleItem | null>(null);

  const loadAllNews = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const isOfflineNow = isClientNetworkOffline();
      const [apiRes, transfersRes, editorialSnap] = await Promise.all([
        fetchNews(),
        fetchTransfers().catch(() => null),
        isOfflineNow
          ? Promise.resolve(null)
          : getDocs(query(collection(db, 'news'), where('published', '==', true))).catch((err) => {
              if (!isFirestoreOfflineError(err)) {
                try {
                  handleFirestoreError(err, OperationType.LIST, 'news');
                } catch {
                  // keep external sports feed if editorial collection has no docs yet
                }
              }
              return null;
            }),
      ]);

      const editorialItems: NewsArticleItem[] = editorialSnap
        ? editorialSnap.docs.map((d) => {
            const data = d.data() as {
              id?: string;
              title?: string;
              summary?: string;
              content?: string;
              category?: string;
              imageUrl?: string;
              authorName?: string;
              featured?: boolean;
              createdAt?: { toDate?: () => Date };
            };
            return {
              id: data.id || d.id,
              title: data.title || 'Noticia HYMKOORA',
              summary: data.summary || '',
              content: data.content || data.summary || '',
              category: data.category || 'Clubes',
              imageUrl: data.imageUrl || undefined,
              publishedAt: data.createdAt?.toDate ? data.createdAt.toDate().toISOString() : new Date().toISOString(),
              sourceName: `Redacción HYMKOORA${data.authorName ? ` · ${data.authorName}` : ''}`,
              isEditorial: true,
              featured: Boolean(data.featured),
            };
          })
        : [];

      const transferItems: NewsArticleItem[] = (transfersRes?.data?.items ?? []).slice(0, 18).map((tr) => ({
        id: `tr-news-${tr.id}`,
        title: tr.title || `${tr.playerName}: ${tr.fromTeam ?? ''} → ${tr.toTeam ?? ''}`,
        summary: tr.summary || tr.feeOrDetail || 'Movimiento oficial de mercado.',
        category: tr.kind === 'transfer' ? 'Últimos fichajes' : 'Mercado de transferencias',
        imageUrl: tr.imageUrl || tr.playerPhoto || tr.toTeamLogo || undefined,
        externalUrl: tr.externalUrl || undefined,
        publishedAt: tr.transferDate || new Date().toISOString(),
        sourceName: tr.sourceName || 'Mercado Oficial',
        isEditorial: false,
      }));

      const mergedRaw = [...editorialItems, ...(apiRes.data ?? []), ...transferItems];
      const seenTitles = new Set<string>();
      const merged = mergedRaw
        .filter((item) => {
          const key = item.title.trim().toLowerCase();
          if (!key || seenTitles.has(key)) return false;
          seenTitles.add(key);
          return true;
        })
        .sort((a, b) => {
          if (Boolean(a.featured) !== Boolean(b.featured)) return a.featured ? -1 : 1;
          return Date.parse(b.publishedAt) - Date.parse(a.publishedAt);
        });

      setArticles(merged);
      setSource(apiRes.source);
      setNotice(apiRes.notice);
      setUpdatedAt(apiRes.updatedAt);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron cargar las noticias deportivas.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAllNews();
  }, [loadAllNews]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return articles.filter((a) => {
      if (!matchesNewsCategory(a.category, category)) return false;
      if (q) {
        const hay = `${a.title} ${a.summary} ${a.category} ${a.sourceName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [articles, category, searchQuery]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-[#f5c451]">
            <Newspaper className="w-4 h-4" />
            <span>HYMKOORA NEWS · Actualidad internacional, fichajes, Marruecos y fútbol femenino</span>
          </div>
          <h1 className="text-2xl font-display font-bold text-white mt-1">
            Noticias ({filtered.length})
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <Link
            to="/fichajes"
            className="min-h-[38px] px-3 py-1.5 rounded-[9px] bg-[#0a1222] border border-[#0066ff]/50 hover:border-[#00a3ff] text-xs font-semibold text-[#00a3ff] inline-flex items-center gap-1.5 shrink-0 transition-colors"
          >
            <ArrowRightLeft className="w-3.5 h-3.5" />
            <span>Mercado y fichajes</span>
          </Link>
          <div className="relative flex-1 sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar titular, club, selección o jugador..."
              className="w-full min-h-[38px] pl-9 pr-3 rounded-[9px] bg-[#0a1222] border border-[#1d2c4a] text-xs sm:text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#00a3ff]"
            />
          </div>
        </div>
      </div>

      {/* Categories */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`min-h-[36px] px-3.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
              category === cat
                ? 'bg-[#0066ff] border-[#00a3ff] text-white font-semibold'
                : 'bg-[#0a1222] border-[#1d2c4a] text-slate-300 hover:text-white'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <DataSourceNotice
        source={source}
        notice={notice}
        updatedAt={updatedAt}
        onRefresh={() => void loadAllNews()}
        refreshing={loading}
      />

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-64 rounded-[13px] bg-[#141e30] border border-[#29374c] animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <div className="p-6 rounded-[13px] bg-[#141e30] border border-red-500/30 text-sm text-red-300">
          {error}
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-8 rounded-[13px] bg-[#141e30] border border-[#29374c] text-center space-y-2">
          <p className="text-sm font-semibold text-white">No hay noticias para esta selección</p>
          <p className="text-xs text-slate-400">
            Prueba otra categoría o limpia el cuadro de búsqueda.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((item) => (
            <article
              key={item.id}
              className="rounded-[13px] bg-[#0a1222] border border-[#1d2c4a] hover:border-[#00a3ff]/60 overflow-hidden flex flex-col transition-colors"
            >
              {item.imageUrl ? (
                <div className="h-44 w-full bg-[#05080f] overflow-hidden">
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    className="w-full h-full object-cover"
                    loading="lazy"
                    decoding="async"
                  />
                </div>
              ) : (
                <div className="h-28 w-full bg-gradient-to-br from-[#0a1222] via-[#101c33] to-[#002b73] flex items-center justify-center text-[#f5c451]">
                  <Newspaper className="w-8 h-8 opacity-85" />
                </div>
              )}

              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="px-2 py-0.5 rounded bg-[#0066ff]/20 border border-[#00a3ff]/40 text-[#00a3ff] font-semibold">
                      {item.category}
                    </span>
                    <span className="text-slate-400 font-mono">{formatArticleDate(item.publishedAt)}</span>
                  </div>

                  <h2 className="text-sm sm:text-base font-display font-bold text-white leading-snug line-clamp-2">
                    {item.title}
                  </h2>

                  {item.summary && (
                    <p className="text-xs text-slate-300 leading-relaxed line-clamp-3">
                      {item.summary}
                    </p>
                  )}
                </div>

                <div className="pt-2 border-t border-[#1d2c4a] flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-400 truncate inline-flex items-center gap-1">
                    {item.isEditorial && <ShieldCheck className="w-3.5 h-3.5 text-[#f5c451] shrink-0" />}
                    <span className="truncate">{item.sourceName}</span>
                  </span>

                  {item.isEditorial || !item.externalUrl ? (
                    <button
                      type="button"
                      onClick={() => setSelectedArticle(item)}
                      className="font-semibold text-[#f5c451] hover:underline shrink-0"
                    >
                      Leer nota
                    </button>
                  ) : (
                    <a
                      href={item.externalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-[#00a3ff] hover:underline inline-flex items-center gap-1 shrink-0"
                    >
                      <span>Leer artículo</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Editorial Article Reader Modal */}
      {selectedArticle && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-2xl max-h-[85vh] rounded-2xl bg-[#0a1222] border border-[#1d2c4a] overflow-hidden flex flex-col">
            <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-[#1d2c4a]">
              <div className="flex items-center gap-2 text-xs text-[#f5c451] font-semibold">
                <ShieldCheck className="w-4 h-4" />
                <span>{selectedArticle.category} · {selectedArticle.sourceName}</span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedArticle(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white"
                aria-label="Cerrar artículo"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-4">
              {selectedArticle.imageUrl && (
                <img
                  src={selectedArticle.imageUrl}
                  alt={selectedArticle.title}
                  className="w-full max-h-64 object-cover rounded-xl"
                />
              )}
              <h2 className="text-xl font-display font-bold text-white leading-snug">
                {selectedArticle.title}
              </h2>
              <p className="text-xs text-slate-400 font-mono">
                Publicado: {formatArticleDate(selectedArticle.publishedAt)}
              </p>
              <div className="text-sm text-slate-200 leading-relaxed whitespace-pre-wrap">
                {selectedArticle.content || selectedArticle.summary}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
