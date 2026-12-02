import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, RefreshCw, Wifi, WifiOff } from 'lucide-react';
import { useOfflineMode } from '../hooks/useOnlineStatus';
import { syncOfflinePack } from '../lib/api';

export function OfflineIndicator() {
  const {
    isNetworkOnline,
    manualOffline,
    isOffline,
    lastSyncAt,
    cachedCount,
    setManualOffline,
    refreshMeta,
  } = useOfflineMode();

  const lastSyncLabel = lastSyncAt
    ? (() => {
        try {
          return new Date(lastSyncAt).toLocaleString('es-ES', {
            day: '2-digit',
            month: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
          });
        } catch {
          return '';
        }
      })()
    : '';

  const wasOfflineRef = useRef(isOffline);
  const [onlineBannerState, setOnlineBannerState] = useState<'idle' | 'syncing' | 'synced'>('idle');

  useEffect(() => {
    const wasOffline = wasOfflineRef.current;
    wasOfflineRef.current = isOffline;

    if (wasOffline && !isOffline && isNetworkOnline) {
      let cancelled = false;
      setOnlineBannerState('syncing');
      void syncOfflinePack()
        .then(async () => {
          await refreshMeta();
          window.dispatchEvent(new CustomEvent('hymkoora:online-resync'));
          if (!cancelled) {
            setOnlineBannerState('synced');
          }
        })
        .catch(() => {
          if (!cancelled) setOnlineBannerState('synced');
        });

      const hideTimer = setTimeout(() => {
        if (!cancelled) setOnlineBannerState('idle');
      }, 5500);

      return () => {
        cancelled = true;
        clearTimeout(hideTimer);
      };
    }
    if (isOffline) {
      setOnlineBannerState('idle');
    }
    return undefined;
  }, [isOffline, isNetworkOnline, refreshMeta]);

  if (!isOffline && onlineBannerState === 'idle') return null;

  if (!isOffline && onlineBannerState !== 'idle') {
    return (
      <div
        role="status"
        className="fixed bottom-16 lg:bottom-4 left-4 right-4 sm:right-auto z-50 flex items-center gap-2.5 rounded-xl bg-[#05080f] px-4 py-2.5 text-xs font-semibold text-white shadow-2xl border border-[#0066ff]"
      >
        {onlineBannerState === 'syncing' ? (
          <RefreshCw className="w-4 h-4 text-[#00a3ff] animate-spin shrink-0" />
        ) : (
          <CheckCircle2 className="w-4 h-4 text-[#00a3ff] shrink-0" />
        )}
        <span>
          {onlineBannerState === 'syncing'
            ? 'ONLINE · Conexión recuperada — Sincronizando partidos y resultados...'
            : 'ONLINE · Datos actualizados y sincronizados correctamente.'}
        </span>
        <Wifi className="w-3.5 h-3.5 text-[#00a3ff] shrink-0 ml-1" />
      </div>
    );
  }

  return (
    <div
      role="status"
      className="fixed bottom-16 lg:bottom-4 left-4 right-4 sm:right-auto z-50 flex flex-wrap items-center gap-2.5 rounded-xl bg-[#05080f] px-4 py-2.5 text-xs font-semibold text-white shadow-2xl border border-[#0066ff]"
    >
      <WifiOff className="w-4 h-4 text-[#00a3ff] shrink-0" />
      <div className="min-w-0">
        <span className="text-[#00a3ff] font-bold">SIN CONEXIÓN</span>
        <span className="text-slate-200">
          {' '}
          — Mostrando últimos datos guardados (no son marcadores en directo actuales)
          {cachedCount > 0 ? ` · ${cachedCount} vistas` : ''}
          {lastSyncLabel ? ` · Última act.: ${lastSyncLabel}` : ''}.
        </span>
      </div>

      <div className="ml-auto flex items-center gap-1.5 shrink-0">
        {manualOffline && isNetworkOnline ? (
          <button
            type="button"
            onClick={() => setManualOffline(false)}
            className="px-2.5 py-1 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] text-white text-[11px] font-bold transition-colors"
          >
            Volver a ONLINE
          </button>
        ) : (
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-2.5 py-1 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] text-white text-[11px] font-bold inline-flex items-center gap-1 transition-colors"
          >
            <RefreshCw className="w-3 h-3" />
            <span>Reintentar</span>
          </button>
        )}
      </div>
    </div>
  );
}
