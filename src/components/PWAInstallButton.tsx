import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  MoreVertical,
  Share,
  Smartphone,
  WifiOff,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { BrandLogoMark } from './BrandLogo';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'card';
}

export function PWAInstallButton({ variant = 'compact' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [guideOpen, setGuideOpen] = useState(false);
  const [platformTab, setPlatformTab] = useState<'android' | 'ios'>('android');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setPlatformTab(isIOS ? 'ios' : 'android');
  }, [isIOS]);

  // Hide when already running as an installed standalone PWA
  if (isInstalled) {
    return null;
  }

  const handlePrimaryClick = async () => {
    if (isInstallable) {
      const ok = await install();
      if (!ok) {
        setGuideOpen(true);
      }
      return;
    }
    setGuideOpen(true);
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Clipboard blocked in restricted context; ignore silently
    }
  };

  return (
    <>
      {variant === 'card' ? (
        <div className="rounded-lg border border-[#1f3154] bg-gradient-to-br from-[#071121] to-[#0c1d3d] p-2.5 space-y-2">
          <div className="flex items-center gap-2">
            <BrandLogoMark className="w-7 h-7 shrink-0" />
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-white truncate">
                App HYMKOORA Gratis
              </div>
              <div className="text-[10px] text-[#f5c451] truncate">
                Android y Apple iOS
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handlePrimaryClick()}
            className="w-full min-h-[34px] px-2.5 py-1.5 rounded-md bg-[#0066ff] hover:bg-[#00a3ff] text-white text-[11px] font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>{isInstallable ? 'Instalar gratis' : 'Descargar gratis'}</span>
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => void handlePrimaryClick()}
          className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#0c1527] hover:bg-[#13223d] border border-[#00a3ff]/45 hover:border-[#00a3ff] text-xs font-semibold text-[#00a3ff] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span>App gratis</span>
        </button>
      )}

      {guideOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          onClick={() => setGuideOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Descargar gratis app web HYMKOORA para Android y Apple iOS"
        >
          <div
            className="w-full max-w-md rounded-2xl bg-[#0a1222] border border-[#1f3154] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-gradient-to-br from-[#071121] via-[#0c1e3e] to-[#0044b3] px-5 py-4 border-b border-[#1f3154] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <BrandLogoMark className="w-10 h-10 shrink-0 shadow ring-1 ring-white/20" />
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#f5c451]">
                    Descarga gratis · Android y Apple iOS
                  </div>
                  <h3 className="text-base font-display font-bold text-white truncate">
                    Web App HYMKOORA
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                className="min-h-[36px] min-w-[36px] rounded-lg bg-[#05080f]/70 hover:bg-[#05080f] text-slate-200 hover:text-white flex items-center justify-center"
                aria-label="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                Instala gratis <strong className="text-white">HYMKOORA</strong> directamente desde tu navegador web en Android o iPhone/iPad, sin Play Store ni App Store.
              </p>

              {isInstallable && (
                <button
                  type="button"
                  onClick={() => void install()}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0066ff] hover:bg-[#00a3ff] text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <Download className="w-4 h-4" />
                  <span>Instalar aplicación gratis ahora</span>
                </button>
              )}

              {/* Platform switcher */}
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#05080f] border border-[#1f3154]">
                <button
                  type="button"
                  onClick={() => setPlatformTab('android')}
                  className={`min-h-[36px] rounded-lg text-xs font-bold transition-colors ${
                    platformTab === 'android'
                      ? 'bg-[#0066ff] text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Android
                </button>
                <button
                  type="button"
                  onClick={() => setPlatformTab('ios')}
                  className={`min-h-[36px] rounded-lg text-xs font-bold transition-colors ${
                    platformTab === 'ios'
                      ? 'bg-[#0066ff] text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Apple iOS (iPhone/iPad)
                </button>
              </div>

              {platformTab === 'ios' ? (
                <div className="rounded-xl bg-[#0e192f] border border-[#1f3154] p-4 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-white">
                    <Share className="w-4 h-4 text-[#00a3ff]" />
                    <span>Apple iOS · Safari (iPhone / iPad)</span>
                  </div>
                  <ol className="space-y-2.5 text-xs text-slate-300">
                    <li className="flex items-start gap-2.5">
                      <span className="w-5 h-5 rounded-full bg-[#0066ff]/25 text-[#00a3ff] font-mono font-bold text-[11px] flex items-center justify-center shrink-0">
                        1
                      </span>
                      <span>
                        Abre esta web en <strong className="text-white">Safari</strong> y pulsa{' '}
                        <strong className="text-white inline-flex items-center gap-1">
                          Compartir <Share className="w-3 h-3 inline" />
                        </strong>
                        .
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="w-5 h-5 rounded-full bg-[#0066ff]/25 text-[#00a3ff] font-mono font-bold text-[11px] flex items-center justify-center shrink-0">
                        2
                      </span>
                      <span>
                        Pulsa <strong className="text-white">Añadir a pantalla de inicio</strong>.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="w-5 h-5 rounded-full bg-[#0066ff]/25 text-[#00a3ff] font-mono font-bold text-[11px] flex items-center justify-center shrink-0">
                        3
                      </span>
                      <span>
                        Confirma con <strong className="text-white">Añadir</strong> para tener el icono gratis <strong className="text-white">HYMKOORA</strong>.
                      </span>
                    </li>
                  </ol>
                </div>
              ) : (
                <div className="rounded-xl bg-[#0e192f] border border-[#1f3154] p-4 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-white">
                    <Smartphone className="w-4 h-4 text-[#00a3ff]" />
                    <span>Android · Chrome / Samsung / Edge</span>
                  </div>
                  <ol className="space-y-2.5 text-xs text-slate-300">
                    <li className="flex items-start gap-2.5">
                      <span className="w-5 h-5 rounded-full bg-[#0066ff]/25 text-[#00a3ff] font-mono font-bold text-[11px] flex items-center justify-center shrink-0">
                        1
                      </span>
                      <span>
                        Abre el menú <MoreVertical className="w-3.5 h-3.5 inline text-slate-200" /> arriba a la derecha en Chrome.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="w-5 h-5 rounded-full bg-[#0066ff]/25 text-[#00a3ff] font-mono font-bold text-[11px] flex items-center justify-center shrink-0">
                        2
                      </span>
                      <span>
                        Pulsa <strong className="text-white">Instalar aplicación</strong> o <strong className="text-white">Añadir a pantalla de inicio</strong>.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="w-5 h-5 rounded-full bg-[#0066ff]/25 text-[#00a3ff] font-mono font-bold text-[11px] flex items-center justify-center shrink-0">
                        3
                      </span>
                      <span>
                        Pulsa <strong className="text-white">Instalar</strong> y accede gratis con el icono <strong className="text-white">HYMKOORA</strong>.
                      </span>
                    </li>
                  </ol>
                </div>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopyUrl()}
                  className="flex-1 min-h-[38px] px-3 rounded-lg bg-[#0e192f] hover:bg-[#152544] border border-[#1f3154] text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#f5c451]" />
                      <span className="text-[#f5c451]">Enlace copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-[#00a3ff]" />
                      <span>Copiar enlace web</span>
                    </>
                  )}
                </button>
                <Link
                  to="/descargar-app"
                  onClick={() => setGuideOpen(false)}
                  className="flex-1 min-h-[38px] px-3 rounded-lg bg-[#0e192f] hover:bg-[#152544] border border-[#00a3ff]/40 text-xs font-semibold text-[#00a3ff] inline-flex items-center justify-center transition-colors"
                >
                  Página de descarga
                </Link>
              </div>

              <div className="flex items-center gap-2 text-[11px] text-slate-200 bg-[#0066ff]/10 border border-[#00a3ff]/30 rounded-lg px-3 py-2">
                <WifiOff className="w-3.5 h-3.5 text-[#f5c451] shrink-0" />
                <span>Gratis para siempre · Horarios disponibles sin conexión.</span>
                <CheckCircle2 className="w-3.5 h-3.5 text-[#00a3ff] shrink-0 ml-auto" />
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
