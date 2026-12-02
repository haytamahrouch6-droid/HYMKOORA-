import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BellRing,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Globe2,
  MoreVertical,
  Package,
  Share,
  Smartphone,
  Star,
  Zap,
} from 'lucide-react';
import { BrandLogoMark } from '../components/BrandLogo';
import { OfflineControlButton } from '../components/OfflineControlButton';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function DownloadAppPage() {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [selectedGuide, setSelectedGuide] = useState<'android' | 'ios'>(
    isIOS ? 'ios' : 'android',
  );
  const [copied, setCopied] = useState(false);
  const [copiedSheet, setCopiedSheet] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const webUrl = typeof window !== 'undefined' ? window.location.origin : '';

  const uptodownSheet = [
    'Nombre de la app: HYMKOORA',
    'Subtítulo: Fútbol mundial en directo — Marcadores, clasificaciones 3-1-0 y últimos 5 resultados.',
    'ID de paquete sugerido: com.hymkoora.app',
    'Categoría: Deportes',
    'Precio: Gratis',
    `URL de la Web / PWA: ${webUrl}`,
    'Correo de contacto: hymkoora@gmail.com',
    'Descripción: Aplicación HYMKOORA con acceso rápido a partidos en directo, equipos favoritos, alertas personalizadas de goles/tarjetas/descanso/final, futbolistas y calendario mundial.',
  ].join('\n');

  const handleCopyUptodownSheet = async () => {
    try {
      await navigator.clipboard.writeText(uptodownSheet);
      setCopiedSheet(true);
      setStatusMessage('Ficha oficial de HYMKOORA copiada para pegar en Uptodown Developers.');
      setTimeout(() => setCopiedSheet(false), 2500);
    } catch {
      setStatusMessage('Copia manualmente los datos de la ficha HYMKOORA para Uptodown.');
    }
  };

  const handleAndroidInstall = async () => {
    setSelectedGuide('android');
    if (isInstallable) {
      const accepted = await install();
      if (accepted) {
        setStatusMessage('HYMKOORA instalada correctamente en tu dispositivo.');
        return;
      }
    }
    const el = document.getElementById('guia-android');
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setStatusMessage(
      'Sigue los 3 pasos rápidos en Android (Chrome) para instalar HYMKOORA gratis.',
    );
  };

  const handleIOSInstall = () => {
    setSelectedGuide('ios');
    const el = document.getElementById('guia-ios');
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setStatusMessage(
      'En iPhone o iPad abre esta web en Safari y sigue los 3 pasos de Añadir a pantalla de inicio.',
    );
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(webUrl);
      setCopied(true);
      setStatusMessage('Enlace web de HYMKOORA copiado. Ábrelo en Chrome (Android) o Safari (iPhone/iPad).');
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setStatusMessage(`Abre ${webUrl} directamente en Chrome o Safari para instalarla gratis.`);
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'HYMKOORA — Fútbol en directo gratis',
          text: 'Descarga gratis la app web de HYMKOORA en Android o Apple iOS:',
          url: webUrl,
        });
        return;
      } catch {
        // User canceled share
      }
    }
    await handleCopyLink();
  };

  return (
    <div className="space-y-5">
      {/* Hero Banner */}
      <section className="hym-hero-panel rounded-2xl bg-gradient-to-br from-[#08152b] via-[#0a1222] to-[#05080f] border border-[#1d2c4a] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-5">
          <div className="flex items-start gap-4">
            <BrandLogoMark className="w-16 h-16 sm:w-20 sm:h-20 shrink-0 shadow-lg ring-1 ring-[#f5c451]/60 rounded-2xl" />
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#f5c451]">
                <Smartphone className="w-3.5 h-3.5" />
                <span>Android, Apple iOS y PC · Versión 100% gratis</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-display font-extrabold text-white">
                Aplicación HYMKOORA · Android, iOS y PC gratis
              </h1>
              <p className="text-xs sm:text-sm text-slate-200 max-w-2xl leading-relaxed">
                Lleva HYMKOORA en tu móvil Android, iPhone/iPad u ordenador con acceso rápido a partidos en directo, equipos favoritos, últimos cinco resultados, alertas push y calendario mundial.
              </p>
            </div>
          </div>

          <div className="w-full lg:w-auto shrink-0 flex flex-col sm:flex-row lg:flex-col gap-2">
            {isInstalled ? (
              <div className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#05080f]/90 border border-[#00a3ff]/50 text-[#00a3ff] text-xs font-bold inline-flex items-center justify-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                <span>App HYMKOORA ya instalada</span>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => void handleAndroidInstall()}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0066ff] hover:bg-[#00a3ff] text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors shadow-lg whitespace-nowrap"
                >
                  <Download className="w-4 h-4 shrink-0" />
                  <span>
                    {isInstallable
                      ? 'Instalar gratis (Android / PC)'
                      : 'Descargar gratis Android / PC'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleIOSInstall}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#05080f]/95 hover:bg-[#101c33] border border-[#f5c451]/50 hover:border-[#f5c451] text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                >
                  <Share className="w-4 h-4 text-[#f5c451] shrink-0" />
                  <span>Descargar gratis Apple iOS</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Share / Copy Web URL bar for easy mobile opening */}
        <div className="rounded-xl bg-[#05080f]/80 border border-[#1d2c4a] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Globe2 className="w-4 h-4 text-[#f5c451] shrink-0" />
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-slate-300">
                Dirección oficial web HYMKOORA (Android &amp; iPhone):
              </div>
              <div className="font-mono text-xs text-white truncate">{webUrl}</div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleCopyLink()}
              className="min-h-[38px] px-3.5 rounded-lg bg-[#05080f] hover:bg-[#101c33] border border-[#1d2c4a] hover:border-[#00a3ff] text-xs font-semibold text-white inline-flex items-center gap-1.5 transition-colors"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#00a3ff]" />
                  <span className="text-[#00a3ff]">Copiado</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-[#00a3ff]" />
                  <span>Copiar enlace</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => void handleNativeShare()}
              className="min-h-[38px] px-3.5 rounded-lg bg-[#05080f] hover:bg-[#101c33] border border-[#0066ff]/45 text-xs font-semibold text-[#00a3ff] inline-flex items-center gap-1.5 transition-colors"
            >
              <Share className="w-3.5 h-3.5" />
              <span>Enviar al móvil</span>
            </button>
          </div>
        </div>

        {statusMessage && (
          <div className="rounded-xl bg-[#0a1222]/95 border border-[#0066ff]/50 px-4 py-2.5 text-xs text-sky-200 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#00a3ff] shrink-0" />
            <span>{statusMessage}</span>
          </div>
        )}
      </section>

      {/* Feature Highlights */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-xl bg-[#0a1222] border border-[#1d2c4a] p-4 space-y-1.5">
          <Zap className="w-5 h-5 text-[#f5c451]" />
          <h2 className="text-sm font-semibold text-white">Acceso rápido a los partidos</h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            Abre HYMKOORA en un toque desde tu pantalla de inicio Android con marcadores en vivo al instante.
          </p>
        </div>
        <div className="rounded-xl bg-[#0a1222] border border-[#1d2c4a] p-4 space-y-1.5">
          <Star className="w-5 h-5 text-[#f5c451]" />
          <h2 className="text-sm font-semibold text-white">Equipos favoritos</h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            Sigue a tus clubes y selecciones de Marruecos, España, Inglaterra, Francia, Italia y todo el mundo.
          </p>
        </div>
        <div className="rounded-xl bg-[#0a1222] border border-[#1d2c4a] p-4 space-y-1.5">
          <BellRing className="w-5 h-5 text-[#00a3ff]" />
          <h2 className="text-sm font-semibold text-white">Alertas personalizadas</h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            Recibe avisos de inicio de partido, goles y minutos, descanso, tarjetas y resultado final.
          </p>
        </div>
        <div className="rounded-xl bg-[#0a1222] border border-[#1d2c4a] p-4 space-y-1.5">
          <Calendar className="w-5 h-5 text-[#00a3ff]" />
          <h2 className="text-sm font-semibold text-white">Calendario de fútbol</h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            Consulta los partidos de hoy, mañana y próximos días con horarios guardados incluso sin conexión.
          </p>
        </div>
      </div>

      {/* Offline Mode Manager Card for Google Chrome */}
      <OfflineControlButton variant="card" />

      {/* Platform Installation Guides */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section
          id="guia-android"
          className={`rounded-xl bg-[#0a1222] border p-5 space-y-4 transition-colors ${
            isAndroid || selectedGuide === 'android'
              ? 'border-[#00a3ff]/70'
              : 'border-[#1d2c4a]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-display font-bold text-white">
              <Smartphone className="w-4 h-4 text-[#00a3ff]" />
              <span>Android (Chrome, Samsung Internet, Edge)</span>
            </div>
            <span className="px-2 py-0.5 rounded bg-[#f5c451]/15 border border-[#f5c451]/40 text-[10px] font-bold text-[#f5c451] uppercase">
              Gratis
            </span>
          </div>
          <ol className="space-y-3 text-xs sm:text-sm text-slate-300">
            <li className="flex items-start gap-3">
              <span className="w-6 h-6 rounded-full bg-[#0066ff]/20 text-[#00a3ff] font-mono font-bold text-xs flex items-center justify-center shrink-0">
                1
              </span>
              <span>
                Abre HYMKOORA en <strong className="text-white">Google Chrome</strong> en tu móvil Android y toca el menú <MoreVertical className="w-3.5 h-3.5 inline text-white" /> arriba a la derecha.
              </span>
            </li>
            <li className="flex items-start gap-3">
              <span className="w-6 h-6 rounded-full bg-[#0066ff]/20 text-[#00a3ff] font-mono font-bold text-xs flex items-center justify-center shrink-0">
                2
              </span>
              <span>
                Pulsa <strong className="text-white">Instalar aplicación</strong> o <strong className="text-white">Añadir a pantalla de inicio</strong>.
              </span>
            </li>
            <li className="flex items-start gap-3">
              <span className="w-6 h-6 rounded-full bg-[#0066ff]/20 text-[#00a3ff] font-mono font-bold text-xs flex items-center justify-center shrink-0">
                3
              </span>
              <span>
                Confirma en <strong className="text-white">Instalar</strong>: el icono oficial <strong className="text-white">HYMKOORA</strong> aparecerá gratis en tu móvil con soporte sin conexión.
              </span>
            </li>
          </ol>

          {isInstallable && (
            <button
              type="button"
              onClick={() => void handleAndroidInstall()}
              className="w-full min-h-[42px] px-4 rounded-xl bg-[#0066ff] hover:bg-[#00a3ff] text-white font-bold text-xs inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>Instalar ahora en Android</span>
            </button>
          )}
        </section>

        <section
          id="guia-ios"
          className={`rounded-xl bg-[#0a1222] border p-5 space-y-4 transition-colors ${
            isIOS || selectedGuide === 'ios'
              ? 'border-[#00a3ff]/70'
              : 'border-[#1d2c4a]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-display font-bold text-white">
              <Share className="w-4 h-4 text-[#00a3ff]" />
              <span>Apple iOS (iPhone / iPad con Safari)</span>
            </div>
            <span className="px-2 py-0.5 rounded bg-[#f5c451]/15 border border-[#f5c451]/40 text-[10px] font-bold text-[#f5c451] uppercase">
              Gratis
            </span>
          </div>
          <ol className="space-y-3 text-xs sm:text-sm text-slate-300">
            <li className="flex items-start gap-3">
              <span className="w-6 h-6 rounded-full bg-[#0066ff]/20 text-[#00a3ff] font-mono font-bold text-xs flex items-center justify-center shrink-0">
                1
              </span>
              <span>
                Abre la web <strong className="text-white">HYMKOORA</strong> en <strong className="text-white">Safari</strong> y pulsa el icono <strong className="text-white">Compartir</strong> (cuadrado con flecha hacia arriba) en la barra inferior.
              </span>
            </li>
            <li className="flex items-start gap-3">
              <span className="w-6 h-6 rounded-full bg-[#0066ff]/20 text-[#00a3ff] font-mono font-bold text-xs flex items-center justify-center shrink-0">
                2
              </span>
              <span>
                Desplázate hacia abajo y selecciona <strong className="text-white">Añadir a pantalla de inicio</strong>.
              </span>
            </li>
            <li className="flex items-start gap-3">
              <span className="w-6 h-6 rounded-full bg-[#0066ff]/20 text-[#00a3ff] font-mono font-bold text-xs flex items-center justify-center shrink-0">
                3
              </span>
              <span>
                Pulsa <strong className="text-white">Añadir</strong> arriba a la derecha para tener la app <strong className="text-white">HYMKOORA</strong> gratis a pantalla completa en tu iPhone o iPad.
              </span>
            </li>
          </ol>

          <div className="flex items-center gap-3 rounded-xl bg-[#05080f] border border-[#1d2c4a] p-3">
            <img
              src="/apple-touch-icon.png"
              alt="Icono Apple iOS HYMKOORA"
              className="w-10 h-10 rounded-xl border border-white/15 shrink-0"
            />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-white truncate">
                HYMKOORA
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                Icono listo para iOS (180×180) y Android (512×512)
              </div>
            </div>
            <Link
              to="/calendario"
              className="text-xs font-semibold text-[#00a3ff] hover:underline shrink-0"
            >
              Ver partidos
            </Link>
          </div>
        </section>
      </div>

      {/* Uptodown Android Distribution Section */}
      <section
        id="publicar-uptodown"
        className="rounded-xl bg-[#0a1222] border border-[#1d2c4a] p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#1d2c4a] pb-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#0066ff]/15 border border-[#00a3ff]/35 text-[#00a3ff] flex items-center justify-center shrink-0">
              <Package className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#f5c451]">
                Distribución Android · Uptodown
              </div>
              <h2 className="text-base sm:text-lg font-display font-bold text-white">
                Publicar HYMKOORA en Uptodown.com (APK / AAB gratis)
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Uptodown requiere subir un archivo Android (.apk o .aab) desde tu cuenta gratuita de desarrollador. Tu web PWA HYMKOORA ya cumple los requisitos para empaquetarla en minutos.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href="https://www.pwabuilder.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[38px] px-3.5 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
            >
              <span>Generar APK (PWABuilder)</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <a
              href="https://www.uptodown.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[38px] px-3.5 rounded-lg bg-[#05080f] hover:bg-[#101c33] border border-[#1d2c4a] hover:border-[#00a3ff] text-xs font-semibold text-white inline-flex items-center gap-1.5 transition-colors"
            >
              <span>Abrir Uptodown.com</span>
              <ExternalLink className="w-3.5 h-3.5 text-[#00a3ff]" />
            </a>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <ol className="space-y-3 text-xs sm:text-sm text-slate-300">
            <li className="flex items-start gap-3">
              <span className="w-6 h-6 rounded-full bg-[#0066ff]/20 text-[#00a3ff] font-mono font-bold text-xs flex items-center justify-center shrink-0">
                1
              </span>
              <span>
                Entra en <strong className="text-white">PWABuilder</strong>, pega tu dirección web pública de HYMKOORA y descarga el paquete firmado <strong className="text-white">Android (.apk / .aab)</strong>.
              </span>
            </li>
            <li className="flex items-start gap-3">
              <span className="w-6 h-6 rounded-full bg-[#0066ff]/20 text-[#00a3ff] font-mono font-bold text-xs flex items-center justify-center shrink-0">
                2
              </span>
              <span>
                Crea tu cuenta gratuita en <strong className="text-white">Uptodown Developers Console</strong> (desde Uptodown.com) y pulsa <strong className="text-white">Add new app</strong>.
              </span>
            </li>
            <li className="flex items-start gap-3">
              <span className="w-6 h-6 rounded-full bg-[#0066ff]/20 text-[#00a3ff] font-mono font-bold text-xs flex items-center justify-center shrink-0">
                3
              </span>
              <span>
                Selecciona sistema <strong className="text-white">Android</strong>, sube el archivo <strong className="text-white">.apk / .aab</strong>, el icono <strong className="text-white">512×512 PNG</strong> y pega la ficha de la derecha.
              </span>
            </li>
            <li className="flex items-start gap-3">
              <span className="w-6 h-6 rounded-full bg-[#0066ff]/20 text-[#00a3ff] font-mono font-bold text-xs flex items-center justify-center shrink-0">
                4
              </span>
              <span>
                Envía a revisión: cuando Uptodown la apruebe, cualquiera podrá descargar <strong className="text-white">HYMKOORA gratis</strong> en Uptodown.com.
              </span>
            </li>
          </ol>

          <div className="rounded-xl bg-[#05080f] border border-[#1d2c4a] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-white">
                Ficha lista para Uptodown Developers
              </span>
              <div className="flex items-center gap-2">
                <a
                  href="/pwa-512x512.png"
                  download="hymkoora-icon-512x512.png"
                  className="px-2.5 py-1 rounded-md bg-[#0a1222] hover:bg-[#101c33] border border-[#1d2c4a] text-[11px] font-semibold text-[#00a3ff] inline-flex items-center gap-1"
                >
                  <Download className="w-3 h-3" />
                  <span>Icono 512×512</span>
                </a>
                <button
                  type="button"
                  onClick={() => void handleCopyUptodownSheet()}
                  className="px-2.5 py-1 rounded-md bg-[#f5c451] hover:bg-[#ffd66b] text-[#05080f] text-[11px] font-bold inline-flex items-center gap-1"
                >
                  {copiedSheet ? (
                    <>
                      <Check className="w-3 h-3" />
                      <span>Copiada</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Copiar ficha</span>
                    </>
                  )}
                </button>
              </div>
            </div>
            <dl className="grid grid-cols-1 gap-1.5 text-xs">
              <div className="flex items-center justify-between gap-2 border-b border-[#1d2c4a] pb-1">
                <dt className="text-slate-400">Nombre:</dt>
                <dd className="font-semibold text-white">HYMKOORA</dd>
              </div>
              <div className="flex items-center justify-between gap-2 border-b border-[#1d2c4a] pb-1">
                <dt className="text-slate-400">Paquete sugerido:</dt>
                <dd className="font-mono text-[#f5c451]">com.hymkoora.app</dd>
              </div>
              <div className="flex items-center justify-between gap-2 border-b border-[#1b293e] pb-1">
                <dt className="text-slate-400">Categoría / Precio:</dt>
                <dd className="text-white">Deportes · Gratis</dd>
              </div>
              <div className="flex items-center justify-between gap-2 border-b border-[#1b293e] pb-1">
                <dt className="text-slate-400">Correo soporte:</dt>
                <dd className="font-mono text-white">hymkoora@gmail.com</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-400 shrink-0">URL PWA:</dt>
                <dd className="font-mono text-[11px] text-slate-300 truncate">{webUrl}</dd>
              </div>
            </dl>
          </div>
        </div>
      </section>
    </div>
  );
}
