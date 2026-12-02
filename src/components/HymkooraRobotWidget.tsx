import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Maximize2, Minimize2, RotateCcw, X } from 'lucide-react';
import { HymkooraRobotAvatar } from './HymkooraRobotAvatar';
import { HymkooraRobotChatBody } from './HymkooraRobotChatBody';

export function HymkooraRobotWidget() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [externalPrompt, setExternalPrompt] = useState<string | null>(null);
  const [resetTrigger, setResetTrigger] = useState(0);

  useEffect(() => {
    const onOpenRobot = (e: Event) => {
      const detail = (e as CustomEvent<{ prompt?: string }>).detail;
      setOpen(true);
      if (detail?.prompt && typeof detail.prompt === 'string') {
        setExternalPrompt(detail.prompt);
      }
    };
    window.addEventListener('hymkoora:open-robot', onOpenRobot);
    return () => window.removeEventListener('hymkoora:open-robot', onOpenRobot);
  }, []);

  // Avoid showing redundant floating button if user is already on the full-screen /asistente chat page
  const isFullAssistantPage = pathname === '/asistente';

  return (
    <>
      {open && (
        <section
          role="dialog"
          aria-label="Ventana de chat HYMKOORA ROBOT"
          className="fixed z-50 bottom-[72px] lg:bottom-5 left-3 right-3 sm:left-auto sm:right-5 sm:w-[420px] md:w-[450px] h-[min(74vh,610px)] rounded-2xl overflow-hidden border border-[#00a3ff]/60 bg-[#05080f] shadow-[0_20px_60px_rgba(0,102,255,0.32)] flex flex-col"
        >
          {/* Header */}
          <div className="px-3.5 py-2.5 bg-gradient-to-r from-[#05080f] via-[#0a162c] to-[#0044b8]/60 border-b border-[#0066ff]/40 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <HymkooraRobotAvatar className="w-9 h-9 shrink-0" />
              <div className="min-w-0">
                <h2 className="text-sm font-display font-extrabold text-white tracking-tight truncate">
                  HYMKOORA <span className="text-[#00a3ff]">ROBOT</span>
                </h2>
                <p className="text-[10px] font-semibold text-slate-300 truncate">
                  TU ASISTENTE DEL FÚTBOL MUNDIAL.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setResetTrigger((n) => n + 1)}
                className="min-h-[34px] min-w-[34px] rounded-lg bg-[#05080f]/70 hover:bg-[#0066ff]/25 border border-white/10 text-slate-300 hover:text-white flex items-center justify-center transition-colors"
                title="Nueva conversación"
                aria-label="Nueva conversación"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <Link
                to="/asistente"
                onClick={() => setOpen(false)}
                className="min-h-[34px] min-w-[34px] rounded-lg bg-[#05080f]/70 hover:bg-[#0066ff]/25 border border-white/10 text-slate-300 hover:text-[#00a3ff] flex items-center justify-center transition-colors"
                title="Abrir a pantalla completa"
                aria-label="Abrir chat a pantalla completa"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </Link>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="min-h-[34px] min-w-[34px] rounded-lg bg-[#05080f]/70 hover:bg-[#0066ff]/25 border border-white/10 text-slate-300 hover:text-white flex items-center justify-center transition-colors"
                title="Minimizar chat"
                aria-label="Cerrar chat de HYMKOORA ROBOT"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <HymkooraRobotChatBody
            compact
            externalPrompt={externalPrompt}
            onExternalPromptConsumed={() => setExternalPrompt(null)}
            onNavigateLink={() => setOpen(false)}
            resetTrigger={resetTrigger}
          />
        </section>
      )}

      {!isFullAssistantPage && (
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          aria-label={open ? 'Cerrar HYMKOORA ROBOT' : 'Abrir HYMKOORA ROBOT'}
          className={`fixed z-50 bottom-[70px] lg:bottom-5 right-3.5 lg:right-5 rounded-2xl border transition-all duration-150 flex items-center gap-2.5 shadow-[0_10px_30px_rgba(0,102,255,0.4)] focus-visible:outline-2 focus-visible:outline-[#00a3ff] ${
            open
              ? 'bg-[#0a1222] border-[#00a3ff] text-white px-3 py-2 lg:hidden'
              : 'bg-gradient-to-r from-[#05080f] via-[#0a162c] to-[#0066ff] hover:from-[#0a162c] hover:to-[#00a3ff] border-[#00a3ff]/80 text-white p-1.5 sm:pr-3.5'
          }`}
        >
          <HymkooraRobotAvatar className="w-10 h-10 shrink-0" />
          <div className="hidden sm:block text-left pr-0.5">
            <div className="text-xs font-display font-extrabold tracking-tight leading-none text-white">
              HYMKOORA <span className="text-[#00a3ff]">ROBOT</span>
            </div>
            <div className="text-[10px] text-slate-200 leading-tight mt-0.5 whitespace-nowrap">
              {open ? 'Minimizar chat' : 'Asistente de fútbol'}
            </div>
          </div>
          {open && <Minimize2 className="w-4 h-4 text-[#00a3ff] sm:hidden" />}
        </button>
      )}
    </>
  );
}
