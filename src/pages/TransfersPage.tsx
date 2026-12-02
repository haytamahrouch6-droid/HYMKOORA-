import { useCallback, useEffect, useMemo, useState } from 'react';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { ArrowRight, ArrowRightLeft, ExternalLink, Search, ShieldCheck } from 'lucide-react';
import { DataSourceNotice } from '../components/DataSourceNotice';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { useLocale } from '../context/LocaleContext';
import { fetchTransfers } from '../lib/api';
import { HYMKOORA_AI_PHOTOS } from '../lib/editorialImages';
import { OperationType, db, handleFirestoreError, isClientNetworkOffline, isFirestoreOfflineError } from '../lib/firebase';
import type { DataSourceMode, TransferItem } from '../types/football';

type TransferFilter = 'all' | 'transfer' | 'news';

export function TransfersPage() {
  const { formatMatchDateTime } = useLocale();
  const [items, setItems] = useState<TransferItem[]>([]);
  const [officialCount, setOfficialCount] = useState(0);
  const [newsCount, setNewsCount] = useState(0);
  const [source, setSource] = useState<DataSourceMode>('unavailable');
  const [notice, setNotice] = useState<string | undefined>();
  const [updatedAt, setUpdatedAt] = useState<string | undefined>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [filter, setFilter] = useState<TransferFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const loadTransfers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const isOfflineNow = isClientNetworkOffline();
      const [apiRes, editorialSnap] = await Promise.all([
        fetchTransfers(),
        isOfflineNow
          ? Promise.resolve(null)
          : getDocs(
              query(
                collection(db, 'news'),
                where('published', '==', true),
              ),
            ).catch((err) => {
              if (!isFirestoreOfflineError(err)) {
                try {
                  handleFirestoreError(err, OperationType.LIST, 'news');
                } catch {
                  // Ignore non-fatal editorial query failure when public API feed exists
                }
              }
              return null;
            }),
      ]);

      const editorialItems: TransferItem[] = editorialSnap
        ? editorialSnap.docs
            .filter((d) => (d.data() as { category?: string }).category === 'Fichajes')
            .map((d) => {
              const docData = d.data() as {
                id?: string;
                title?: string;
                summary?: string;
                imageUrl?: string;
                authorName?: string;
                createdAt?: { toDate?: () => Date };
              };
              const publishedIso = docData.createdAt?.toDate
                ? docData.createdAt.toDate().toISOString()
                : new Date().toISOString();
              return {
                id: `editorial-${docData.id || d.id}`,
                playerName: docData.title || 'Mercado de fichajes',
                transferDate: publishedIso,
                title: docData.title || 'Actualidad de fichajes HYMKOORA',
                summary: docData.summary || '',
                league: 'Redacción HYMKOORA',
                imageUrl: docData.imageUrl || null,
                sourceName: `Redacción HYMKOORA${docData.authorName ? ` · ${docData.authorName}` : ''}`,
                kind: 'news' as const,
              };
            })
        : [];

      const apiItems = apiRes.data?.items ?? [];
      const merged = [...editorialItems, ...apiItems].sort((a, b) => {
        if (a.kind !== b.kind) return a.kind === 'transfer' ? -1 : 1;
        return Date.parse(b.transferDate) - Date.parse(a.transferDate);
      });

      setItems(merged);
      setOfficialCount(apiRes.data?.officialTransfersCount ?? 0);
      setNewsCount((apiRes.data?.newsCount ?? 0) + editorialItems.length);
      setSource(apiRes.source);
      setNotice(apiRes.notice);
      setUpdatedAt(apiRes.updatedAt);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo cargar la información de fichajes en este momento.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTransfers();
  }, [loadTransfers]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (filter !== 'all' && item.kind !== filter) return false;
      if (!q) return true;
      const hay = [
        item.playerName,
        item.fromTeam,
        item.toTeam,
        item.title,
        item.summary,
        item.league,
        item.sourceName,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [items, filter, searchQuery]);

  return (
    <div className="space-y-5">
      <section className="relative overflow-hidden rounded-2xl border border-[#00a3ff]/40 bg-[#05080f] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <img
          src={HYMKOORA_AI_PHOTOS.champions}
          alt="Fichajes y mercado mundial HYMKOORA"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-30 pointer-events-none select-none"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#05080f]/95 via-[#05080f]/85 to-[#003388]/70 pointer-events-none"
        />

        <div className="relative z-10 space-y-1.5 max-w-2xl">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#00a3ff]">
            <ArrowRightLeft className="w-4 h-4 shrink-0" />
            <span>Mercado internacional · Altas, cesiones y actualidad verificada</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-white tracking-tight text-balance">
            HYMKOORA <span className="text-[#00a3ff]">Fichajes</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-300">
            Movimientos oficiales confirmados y noticias del mercado de traspasos conectadas a fuentes deportivas autorizadas.
          </p>
        </div>

        <div className="relative z-10 w-full lg:w-72">
          <div className="relative">
            <Search className="w-4 h-4 text-[#00a3ff] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar jugador, club o liga..."
              aria-label="Buscar fichajes por jugador, club o liga"
              className="w-full min-h-[42px] pl-9 pr-3 rounded-lg bg-[#05080f]/95 border border-[#00a3ff]/40 text-xs sm:text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#00a3ff]"
            />
          </div>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 p-1 rounded-lg bg-[#0a1222] border border-[#1d2c4a] overflow-x-auto">
          {[
            { id: 'all' as const, label: `Todos (${items.length})` },
            { id: 'transfer' as const, label: `Movimientos oficiales (${officialCount})` },
            { id: 'news' as const, label: `Noticias de mercado (${newsCount})` },
          ].map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`min-h-[36px] px-3.5 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-[#0066ff] text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      <DataSourceNotice
        source={source}
        notice={notice}
        updatedAt={updatedAt}
        onRefresh={() => void loadTransfers()}
        refreshing={loading}
      />

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-40 rounded-xl bg-[#0a1222] border border-[#1d2c4a] animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <div className="p-6 rounded-xl bg-[#0a1222] border border-red-500/40 text-sm text-red-300">
          {error}
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-8 rounded-xl bg-[#0a1222] border border-[#1d2c4a] text-center space-y-2">
          <p className="text-sm font-semibold text-white">Datos no disponibles</p>
          <p className="text-xs text-slate-400">
            No hay movimientos o noticias de fichajes que coincidan con el filtro seleccionado.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((item) => {
            const isEditorial = item.id.startsWith('editorial-');
            return (
              <article
                key={item.id}
                className="rounded-xl bg-[#0a1222] border border-[#1d2c4a] hover:border-[#00a3ff]/60 p-4 flex flex-col justify-between gap-3 transition-colors"
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-400">
                    <span className="font-semibold text-[#00a3ff]">
                      {item.kind === 'transfer' ? 'Movimiento oficial' : 'Mercado'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{item.league || 'Fútbol internacional'}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {formatMatchDateTime(item.transferDate)}
                    </span>
                  </div>

                  {item.kind === 'transfer' ? (
                    <div className="flex items-center gap-3 pt-1">
                      <PlayerAvatar
                        photo={item.playerPhoto}
                        name={item.playerName}
                        size="md"
                        className="!rounded-full"
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <h2 className="text-base font-display font-bold text-white truncate">
                          {item.playerName}
                        </h2>
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-200">
                          <span className="truncate">{item.fromTeam || 'Datos no disponibles'}</span>
                          <ArrowRight className="w-3.5 h-3.5 text-[#00a3ff] shrink-0" />
                          <span className="font-semibold text-white truncate">
                            {item.toTeam || 'Datos no disponibles'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400">
                          {item.feeOrDetail || item.transferType || 'Datos no disponibles'}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start gap-3">
                      {item.imageUrl && (
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="w-24 h-20 rounded-lg object-cover bg-[#05080f] shrink-0"
                          loading="lazy"
                        />
                      )}
                      <div className="min-w-0 flex-1 space-y-1">
                        <h2 className="text-sm sm:text-base font-display font-bold text-white leading-snug line-clamp-2">
                          {item.title}
                        </h2>
                        {item.summary && (
                          <p className="text-xs text-slate-300 leading-relaxed line-clamp-2">
                            {item.summary}
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div className="pt-2.5 border-t border-[#1d2c4a] flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-400 truncate inline-flex items-center gap-1.5">
                    {isEditorial && <ShieldCheck className="w-3.5 h-3.5 text-[#00a3ff] shrink-0" />}
                    <span className="truncate">{item.sourceName}</span>
                  </span>
                  {item.externalUrl ? (
                    <a
                      href={item.externalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-[#00a3ff] hover:underline inline-flex items-center gap-1 shrink-0"
                    >
                      <span>Ver fuente</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  ) : (
                    <span className="text-slate-500 font-mono tabular-nums">
                      {item.transferType || 'Verificado'}
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
