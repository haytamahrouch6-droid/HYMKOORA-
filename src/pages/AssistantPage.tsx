import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bot, RotateCcw, Users } from 'lucide-react';
import { HymkooraRobotAvatar } from '../components/HymkooraRobotAvatar';
import { HymkooraRobotChatBody } from '../components/HymkooraRobotChatBody';

export function AssistantPage() {
  const [resetTrigger, setResetTrigger] = useState(0);

  return (
    <div className="space-y-4">
      <section className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-[#05080f] via-[#0a162c] to-[#0044b8]/45 border border-[#0066ff]/45 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <HymkooraRobotAvatar className="w-12 h-12 sm:w-14 sm:h-14 shrink-0" />
          <div className="min-w-0">
            <div className="text-xs font-bold uppercase tracking-wider text-[#00a3ff]">
              TU ASISTENTE DEL FÚTBOL MUNDIAL.
            </div>
            <h1 className="text-xl sm:text-2xl font-display font-extrabold text-white mt-0.5">
              HYMKOORA <span className="text-[#00a3ff]">ROBOT</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-1">
              Consulta partidos en directo, resultados, horarios en España, jugadores con fotografías oficiales, goleadores, asistentes y clasificaciones.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setResetTrigger((n) => n + 1)}
            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#0a1222] hover:bg-[#101c33] border border-[#0066ff]/40 text-xs font-semibold text-white inline-flex items-center gap-1.5 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#00a3ff]" />
            <span>Nuevo chat</span>
          </button>
          <Link
            to="/jugadores"
            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#0a1222] hover:bg-[#101c33] border border-[#0066ff]/40 text-xs font-semibold text-white inline-flex items-center gap-1.5 transition-colors"
          >
            <Users className="w-3.5 h-3.5 text-[#00a3ff]" />
            <span>Jugadores</span>
          </Link>
          <Link
            to="/robot"
            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#0066ff] hover:bg-[#00a3ff] text-xs font-bold text-white inline-flex items-center gap-1.5 transition-colors"
          >
            <Bot className="w-3.5 h-3.5" />
            <span>Monitor en vivo</span>
          </Link>
        </div>
      </section>

      <div className="rounded-2xl border border-[#0066ff]/40 overflow-hidden h-[min(70vh,620px)] shadow-[0_14px_40px_rgba(0,102,255,0.16)]">
        <HymkooraRobotChatBody resetTrigger={resetTrigger} />
      </div>
    </div>
  );
}
