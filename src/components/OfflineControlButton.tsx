import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  CloudDownload,
  Download,
  ExternalLink,
  RefreshCw,
  Trash2,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useOfflineMode } from '../hooks/useOnlineStatus';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { syncOfflinePack } from '../lib/api';
import { clearOfflineResponses } from '../lib/offlineCache';

interface OfflineControlButtonProps {
  variant?: 'icon' | 'card';
}

export function OfflineControlButton({ variant = 'icon' }: OfflineControlButtonProps) {
  const {
    isNetworkOnline,
    manualOffline,
    isOffline,
    lastSyncAt,
    cachedCount,
    setManualOffline,
    refreshMeta,
  } = useOfflineMode();

  const { isInstallable, isInstalled, install } = usePWAInstall();

  const [open, setOpen] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number; label: string } | null>(
    null,
  );
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [swReady, setSwReady] = useState<boolean>(
    typeof window !== 'undefined' ? Boolean(window.__hymkooraSwOfflineReady) : false,
  );

  useEffect(() => {
    const onSwReady = () => setSwReady(true);
    window.addEventListener('hymkoora:sw-offline-ready', onSwReady);
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      void navigator.serviceWorker
        .getRegistration()
        .then((reg) => {
          if (reg?.active) setSwReady(true);
        })
        .catch(() => {});
    }
    return () => {
      window.removeEventListener('hymkoora:sw-offline-ready', onSwReady);
    };
  }, []);

  const handleSaveOfflinePack = async () => {
    if (!isNetworkOnline) {
      setStatusMsg('Conecta a Internet primero para sincronizar los partidos y ligas.');
      return;
    }
    setSyncing(true);
    setStatusMsg(null);
    setProgress({ done: 0, total: 17, label: 'Sincronizando partidos y ligas...' });
    try {
      const res = await syncOfflinePack((done, total, label) => {
        setProgress({ done, total, label });
      });
      await refreshMeta();
      setStatusMsg(
        `Listo: guardados ${res.saved} paquetes de partidos, resultados, ligas y equipos para usar sin conexión en Google Chrome.`,
      );
    } catch {
      setStatusMsg('No se pudo completar la descarga sin conexión.');
    } finally {
      setSyncing(false);
    }
  };

  const handleClearCache = async () => {
    await clearOfflineResponses();
    await refreshMeta();
    setProgress(null);
    setStatusMsg('Caché sin conexión vaciada correctamente.');
  };

  const handleChromeInstall = async () => {
    if (isInstallable) {
      const ok = await install();
      if (ok) {
        setStatusMsg('HYMKOORA instalada como PWA en Google Chrome.');
      }
    } else {
      setStatusMsg(
        'En Google Chrome: pulsa el icono Instalar en la barra de direcciones o abre el menú ⋮ → Instalar HYMKOORA.',
      );
    }
  };

  const formattedLastSync = lastSyncAt
    ? new Date(lastSyncAt).toLocaleString('es-ES', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  return (
    <>
      {variant === 'card' ? (
        <div className="rounded-xl bg-[#05080f] border border-[#0066ff]/60 p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border bg-[#0066ff]/15 border-[#0066ff] text-[#00a3ff]">
                {isOffline ? <WifiOff className="w-5 h-5" /> : <CloudDownload className="w-5 h-5" />}
              </div>
              <div>
                <h2 className="text-base font-display font-bold text-white">
                  PWA y Modo sin conexión · Google Chrome
                </h2>
                <p className="text-xs text-slate-300 mt-0.5">
                  Guarda los últimos partidos, resultados, ligas y equipos para consultarlos en Chrome sin conexión. Se sincroniza automáticamente al volver Internet.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setManualOffline(!manualOffline)}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors border ${
                manualOffline
                  ? 'bg-[#0066ff] text-white border-[#00a3ff]'
                  : 'bg-[#0b1220] hover:bg-[#101c33] text-white border-[#1b2c4a] hover:border-[#0066ff]'
              }`}
            >
              {manualOffline ? (
                <WifiOff className="w-3.5 h-3.5" />
              ) : (
                <Wifi className="w-3.5 h-3.5 text-[#00a3ff]" />
              )}
              <span>{manualOffline ? 'Modo sin conexión: ON' : 'Probar sin conexión'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            <div className="rounded-lg bg-[#0b1220] border border-[#1b2c4a] px-3 py-2.5">
              <div className="text-slate-400 text-[11px]">Estado en Chrome</div>
              <div className="font-semibold text-white mt-0.5 flex items-center gap-1.5">
                <span
                  className={`w-2 h-2 rounded-full ${
                    isOffline ? 'bg-amber-400' : 'bg-[#00a3ff]'
                  }`}
                />
                <span>
                  {!isNetworkOnline
                    ? 'SIN CONEXIÓN'
                    : manualOffline
                      ? 'SIN CONEXIÓN (Manual)'
                      : 'ONLINE · Conectado'}
                </span>
              </div>
            </div>

            <div className="rounded-lg bg-[#0b1220] border border-[#1b2c4a] px-3 py-2.5">
              <div className="text-slate-400 text-[11px]">Vistas guardadas</div>
              <div className="font-mono font-bold text-[#00a3ff] mt-0.5">
                {cachedCount} {cachedCount === 1 ? 'sección' : 'secciones'}
              </div>
            </div>

            <div className="rounded-lg bg-[#0b1220] border border-[#1b2c4a] px-3 py-2.5">
              <div className="text-slate-400 text-[11px]">Última sincronización</div>
              <div className="font-mono text-white mt-0.5">
                {formattedLastSync ?? 'Sin guardar aún'}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={syncing || !isNetworkOnline}
              onClick={() => void handleSaveOfflinePack()}
              className="min-h-[40px] px-4 py-2 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-2 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              <span>{syncing ? 'Guardando datos offline...' : 'Guardar partidos y ligas sin conexión'}</span>
            </button>

            {!isInstalled && (
              <button
                type="button"
                onClick={() => void handleChromeInstall()}
                className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#0b1220] hover:bg-[#101c33] border border-[#0066ff]/70 text-xs font-bold text-white inline-flex items-center gap-1.5 transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-[#00a3ff]" />
                <span>Instalar en Google Chrome</span>
              </button>
            )}

            <a
              href="/offline.html"
              target="_blank"
              rel="noreferrer"
              className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#0b1220] hover:bg-[#101c33] border border-[#1b2c4a] text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 transition-colors"
            >
              <span>Ver página offline</span>
              <ExternalLink className="w-3.5 h-3.5 text-[#00a3ff]" />
            </a>

            {cachedCount > 0 && (
              <button
                type="button"
                onClick={() => void handleClearCache()}
                className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#0b1220] hover:bg-[#101c33] border border-[#1b2c4a] text-xs font-semibold text-slate-300 hover:text-red-300 inline-flex items-center gap-1.5 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Limpiar caché</span>
              </button>
            )}

            {swReady && (
              <span className="text-[11px] text-[#00a3ff] inline-flex items-center gap-1 ml-auto">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Service Worker activo</span>
              </span>
            )}
          </div>

          {progress && syncing && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-slate-300">
                <span>Guardando: {progress.label}</span>
                <span className="font-mono">
                  {progress.done}/{progress.total}
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-[#0b1220] overflow-hidden">
                <div
                  className="h-full bg-[#00a3ff] transition-all duration-200"
                  style={{ width: `${Math.round((progress.done / progress.total) * 100)}%` }}
                />
              </div>
            </div>
          )}

          {statusMsg && (
            <div className="rounded-lg bg-[#0b1220] border border-[#0066ff]/60 px-3 py-2 text-xs text-white">
              {statusMsg}
            </div>
          )}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={`min-h-[38px] px-2.5 rounded-lg border text-xs font-bold flex items-center gap-1.5 transition-colors shrink-0 ${
            isOffline
              ? 'bg-[#05080f] border-[#0066ff] text-[#00a3ff] hover:bg-[#0b1220]'
              : 'bg-[#05080f] hover:bg-[#0b1220] border-[#1b2c4a] hover:border-[#0066ff] text-white'
          }`}
          title={isOffline ? 'SIN CONEXIÓN — Abrir panel offline' : 'ONLINE — PWA y modo sin conexión'}
          aria-label={isOffline ? 'SIN CONEXIÓN — Abrir panel offline' : 'ONLINE — PWA y modo sin conexión'}
        >
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              isOffline ? 'bg-amber-400' : 'bg-[#00a3ff]'
            }`}
          />
          {isOffline ? (
            <WifiOff className="w-3.5 h-3.5 shrink-0 text-[#00a3ff]" />
          ) : (
            <Wifi className="w-3.5 h-3.5 shrink-0 text-[#00a3ff]" />
          )}
          <span className="hidden lg:inline tracking-wide">
            {isOffline ? 'SIN CONEXIÓN' : 'ONLINE'}
          </span>
        </button>
      )}

      {open && variant === 'icon' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
          onClick={() => setOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="HYMKOORA PWA y Modo sin conexión para Google Chrome"
        >
          <div
            className="w-full max-w-md rounded-2xl bg-[#05080f] border border-[#0066ff]/70 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-gradient-to-r from-[#05080f] via-[#071a3d] to-[#0066ff] px-5 py-4 border-b border-[#1b2c4a] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                {isOffline ? (
                  <WifiOff className="w-5 h-5 text-white" />
                ) : (
                  <Wifi className="w-5 h-5 text-white" />
                )}
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-blue-100">
                    Google Chrome · PWA HYMKOORA
                  </div>
                  <h3 className="text-base font-display font-bold text-white">
                    {isOffline ? 'Estado: SIN CONEXIÓN' : 'Estado: ONLINE'}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="min-h-[34px] min-w-[34px] rounded-lg bg-black/50 hover:bg-black/80 text-white flex items-center justify-center"
                aria-label="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="rounded-xl bg-[#0b1220] border border-[#1b2c4a] p-3.5 flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-white">
                    {manualOffline ? 'Modo sin conexión activado' : 'Modo sin conexión manual'}
                  </div>
                  <div className="text-[11px] text-slate-300 mt-0.5">
                    Consulta partidos, ligas y equipos guardados sin mostrar datos en directo actuales.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setManualOffline(!manualOffline)}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-bold transition-colors shrink-0 ${
                    manualOffline
                      ? 'bg-[#0066ff] text-white'
                      : 'bg-[#05080f] hover:bg-[#101c33] border border-[#1b2c4a] text-white'
                  }`}
                >
                  {manualOffline ? 'Volver a ONLINE' : 'Activar'}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-xl bg-[#0b1220] border border-[#1b2c4a] p-3">
                  <div className="text-slate-400 text-[11px]">Vistas guardadas</div>
                  <div className="font-mono text-sm font-bold text-[#00a3ff] mt-0.5">
                    {cachedCount}
                  </div>
                </div>
                <div className="rounded-xl bg-[#0b1220] border border-[#1b2c4a] p-3">
                  <div className="text-slate-400 text-[11px]">Service Worker</div>
                  <div className="font-semibold text-xs text-white mt-1 truncate">
                    {swReady ? 'Activo en Chrome' : 'Registrando...'}
                  </div>
                </div>
              </div>

              {progress && syncing && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-slate-300">
                    <span>{progress.label}</span>
                    <span className="font-mono">
                      {progress.done}/{progress.total}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#0b1220] overflow-hidden">
                    <div
                      className="h-full bg-[#00a3ff] transition-all duration-200"
                      style={{ width: `${Math.round((progress.done / progress.total) * 100)}%` }}
                    />
                  </div>
                </div>
              )}

              {statusMsg && (
                <div className="rounded-xl bg-[#0066ff]/15 border border-[#0066ff] px-3 py-2.5 text-xs text-white">
                  {statusMsg}
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-2">
                <button
                  type="button"
                  disabled={syncing || !isNetworkOnline}
                  onClick={() => void handleSaveOfflinePack()}
                  className="flex-1 min-h-[42px] px-4 rounded-xl bg-[#0066ff] hover:bg-[#00a3ff] disabled:opacity-50 text-white font-bold text-xs inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
                  <span>{syncing ? 'Sincronizando...' : 'Guardar para offline'}</span>
                </button>
                {!isInstalled && (
                  <button
                    type="button"
                    onClick={() => void handleChromeInstall()}
                    className="min-h-[42px] px-3.5 rounded-xl bg-[#0b1220] hover:bg-[#101c33] border border-[#0066ff]/70 text-xs font-bold text-white inline-flex items-center justify-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5 text-[#00a3ff]" />
                    <span>Instalar Chrome</span>
                  </button>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 pt-1 text-[11px] text-slate-300">
                <a
                  href="/offline.html"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#00a3ff] hover:underline inline-flex items-center gap-1 font-semibold"
                >
                  <span>Abrir página offline.html</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
                {cachedCount > 0 && (
                  <button
                    type="button"
                    onClick={() => void handleClearCache()}
                    className="text-slate-400 hover:text-red-300 inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Vaciar caché</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
