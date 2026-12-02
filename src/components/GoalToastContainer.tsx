import { Link } from 'react-router-dom';
import { AlertTriangle, BellRing, CheckCircle2, Clock, Flag, Goal, Play, Timer, Tv, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useLiveNotifications, type AlertKind } from '../context/LiveNotificationsContext';
import type { MatchEvent } from '../types/football';
import { TeamBadge } from './BrandLogo';

interface ToastStyle {
  label: string;
  cardClass: string;
  iconBgClass: string;
  labelClass: string;
  scoreClass: string;
}

function getGoalTypeChipLabel(goalType?: MatchEvent['goalType']): string | null {
  switch (goalType) {
    case 'penalti':
      return 'Penalti';
    case 'cabeza':
      return 'Cabeza';
    case 'falta':
      return 'Falta';
    case 'autogol':
      return 'Autogol';
    case 'jugada':
      return 'Jugada';
    default:
      return null;
  }
}

function getToastStyle(kind: AlertKind, cardKind?: MatchEvent['cardKind']): ToastStyle {
  switch (kind) {
    case 'goal':
      return {
        label: '¡GOOOOOOL!',
        cardClass: 'bg-[#071121]/95 border-[#00a3ff] shadow-[0_12px_36px_rgba(0,102,255,0.35)]',
        iconBgClass: 'bg-[#0066ff] text-white border border-[#00a3ff]',
        labelClass: 'text-[#f5c451]',
        scoreClass: 'text-[#00a3ff]',
      };
    case 'var_disallowed':
      return {
        label: 'GOL ANULADO POR EL VAR',
        cardClass: 'bg-[#120d1e]/95 border-amber-400/80 shadow-[0_12px_34px_rgba(245,158,11,0.25)]',
        iconBgClass: 'bg-amber-500/20 text-amber-300 border border-amber-400/60',
        labelClass: 'text-amber-300',
        scoreClass: 'text-amber-300',
      };
    case 'yellow_card':
      return {
        label: 'TARJETA AMARILLA',
        cardClass: 'bg-[#0a1222]/95 border-[#f5c451]/75 shadow-[0_12px_32px_rgba(245,196,81,0.18)]',
        iconBgClass: 'bg-[#f5c451]/15 text-[#f5c451] border border-[#f5c451]/60',
        labelClass: 'text-[#f5c451]',
        scoreClass: 'text-white',
      };
    case 'red_card':
      return {
        label: cardKind === 'second_yellow' ? 'SEGUNDA AMARILLA · EXPULSIÓN' : 'TARJETA ROJA',
        cardClass: 'bg-[#120b15]/95 border-red-500/80 shadow-[0_12px_32px_rgba(239,68,68,0.28)]',
        iconBgClass: 'bg-red-500/20 text-red-400 border border-red-500/50',
        labelClass: 'text-red-400',
        scoreClass: 'text-white',
      };
    case 'postponed_delayed':
      return {
        label: 'RETRASO / APLAZAMIENTO',
        cardClass: 'bg-[#120f0b]/95 border-amber-400/75',
        iconBgClass: 'bg-amber-500/20 text-amber-300 border border-amber-400/50',
        labelClass: 'text-amber-300',
        scoreClass: 'text-amber-300',
      };
    case 'minute_update':
      return {
        label: 'MINUTO DE JUEGO',
        cardClass: 'bg-[#0a1222]/95 border-[#00a3ff]/55',
        iconBgClass: 'bg-[#0066ff]/20 text-[#00a3ff] border border-[#00a3ff]/40',
        labelClass: 'text-[#00a3ff]',
        scoreClass: 'text-white',
      };
    case 'pre_match_15':
      return {
        label: 'AVISO 15 MIN ANTES',
        cardClass: 'bg-[#0a1222]/95 border-[#f5c451]/60',
        iconBgClass: 'bg-[#0066ff]/20 text-[#f5c451] border border-[#00a3ff]/40',
        labelClass: 'text-[#f5c451]',
        scoreClass: 'text-[#f5c451]',
      };
    case 'kickoff':
      return {
        label: 'INICIO DEL PARTIDO',
        cardClass: 'bg-[#0a1222]/95 border-[#00a3ff]/65',
        iconBgClass: 'bg-[#0066ff]/25 text-[#00a3ff] border border-[#00a3ff]/50',
        labelClass: 'text-[#00a3ff]',
        scoreClass: 'text-white',
      };
    case 'second_half':
      return {
        label: 'INICIO 2.ª PARTE',
        cardClass: 'bg-[#0a1222]/95 border-[#00a3ff]/65',
        iconBgClass: 'bg-[#0066ff]/25 text-[#00a3ff] border border-[#00a3ff]/50',
        labelClass: 'text-[#00a3ff]',
        scoreClass: 'text-white',
      };
    case 'halftime':
      return {
        label: 'DESCANSO',
        cardClass: 'bg-[#0a1222]/95 border-[#293a59]',
        iconBgClass: 'bg-[#132038] text-[#f5c451] border border-[#293a59]',
        labelClass: 'text-[#f5c451]',
        scoreClass: 'text-white',
      };
    case 'extra_time':
      return {
        label: 'PRÓRROGA',
        cardClass: 'bg-[#0a1222]/95 border-[#00a3ff]/60',
        iconBgClass: 'bg-[#0066ff]/20 text-[#00a3ff] border border-[#00a3ff]/40',
        labelClass: 'text-[#00a3ff]',
        scoreClass: 'text-white',
      };
    case 'penalties':
      return {
        label: 'TANDA DE PENALTIS',
        cardClass: 'bg-[#0a1222]/95 border-[#f5c451]/70',
        iconBgClass: 'bg-[#f5c451]/15 text-[#f5c451] border border-[#f5c451]/50',
        labelClass: 'text-[#f5c451]',
        scoreClass: 'text-[#f5c451]',
      };
    case 'fulltime':
      return {
        label: 'FINAL DEL PARTIDO',
        cardClass: 'bg-[#071121]/95 border-[#f5c451]/70 shadow-[0_12px_34px_rgba(245,196,81,0.2)]',
        iconBgClass: 'bg-[#f5c451] text-[#05080f] border border-[#f5c451]',
        labelClass: 'text-[#f5c451]',
        scoreClass: 'text-white',
      };
    case 'lineup':
      return {
        label: 'ALINEACIÓN CONFIRMADA',
        cardClass: 'bg-[#0a1222]/95 border-[#00a3ff]/70',
        iconBgClass: 'bg-[#0066ff]/25 text-[#00a3ff] border border-[#00a3ff]/50',
        labelClass: 'text-[#00a3ff]',
        scoreClass: 'text-white',
      };
    case 'news':
      return {
        label: 'NOTICIA IMPORTANTE',
        cardClass: 'bg-[#0a1222]/95 border-[#0066ff]/70',
        iconBgClass: 'bg-[#0066ff] text-white border border-[#00a3ff]',
        labelClass: 'text-[#00a3ff]',
        scoreClass: 'text-white',
      };
  }
}

export function GoalToastContainer() {
  const { activeToasts, dismissToast, markAsRead } = useLiveNotifications();

  return (
    <div
      className="fixed bottom-[136px] lg:bottom-24 right-3 sm:right-5 z-40 w-[min(94vw,405px)] space-y-2.5 pointer-events-none"
      aria-live="polite"
      aria-atomic="false"
    >
      <AnimatePresence initial={false}>
        {activeToasts.map((toast) => {
          const style = getToastStyle(toast.kind, toast.cardKind);
          const hasTeams = Boolean(toast.homeTeam && toast.awayTeam);
          const goalTypeLabel = getGoalTypeChipLabel(toast.goalType);

          return (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, x: 40, scale: 0.96 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 40, scale: 0.96 }}
              transition={{ duration: 0.22 }}
              className={`pointer-events-auto rounded-2xl border p-3.5 backdrop-blur-md ${style.cardClass}`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 overflow-hidden ${style.iconBgClass}`}
                >
                  {toast.scorerPhoto ? (
                    <img
                      src={toast.scorerPhoto}
                      alt={toast.scorer || toast.subtitle}
                      className="w-full h-full object-cover object-top"
                      referrerPolicy="no-referrer"
                    />
                  ) : toast.eventTeamLogo ? (
                    <img
                      src={toast.eventTeamLogo}
                      alt={toast.subtitle}
                      className="w-7 h-7 object-contain"
                      referrerPolicy="no-referrer"
                    />
                  ) : toast.kind === 'goal' ? (
                    <Goal className="w-5 h-5" />
                  ) : toast.kind === 'var_disallowed' ? (
                    <Tv className="w-4 h-4" />
                  ) : toast.kind === 'postponed_delayed' ? (
                    <AlertTriangle className="w-4 h-4" />
                  ) : toast.kind === 'yellow_card' ? (
                    <span className="w-3.5 h-5 rounded-[3px] bg-yellow-400 border border-yellow-200 shadow-sm" />
                  ) : toast.kind === 'red_card' ? (
                    <span className="w-3.5 h-5 rounded-[3px] bg-red-500 border border-red-200 shadow-sm" />
                  ) : toast.kind === 'pre_match_15' || toast.kind === 'minute_update' ? (
                    <Timer className="w-5 h-5" />
                  ) : toast.kind === 'kickoff' || toast.kind === 'second_half' ? (
                    <Play className="w-4 h-4" />
                  ) : toast.kind === 'halftime' ? (
                    <Clock className="w-4 h-4" />
                  ) : toast.kind === 'fulltime' ? (
                    <Flag className="w-4 h-4" />
                  ) : toast.kind === 'extra_time' || toast.kind === 'penalties' ? (
                    <BellRing className="w-4 h-4" />
                  ) : (
                    <CheckCircle2 className="w-5 h-5" />
                  )}
                </div>

                <Link
                  to={toast.matchId > 0 ? `/partido/${toast.matchId}` : '/notificaciones'}
                  onClick={() => {
                    markAsRead(toast.id);
                    dismissToast(toast.id);
                  }}
                  className="min-w-0 flex-1 group"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-[10px] font-black tracking-wider uppercase truncate inline-flex items-center gap-1.5 ${style.labelClass}`}
                    >
                      {toast.kind === 'yellow_card' && (
                        <span className="inline-block w-2.5 h-3.5 rounded-[2px] bg-yellow-400" />
                      )}
                      {toast.kind === 'red_card' && toast.cardKind === 'second_yellow' && (
                        <span className="inline-flex items-center gap-0.5">
                          <span className="inline-block w-2 h-3 rounded-[2px] bg-yellow-400" />
                          <span className="inline-block w-2 h-3 rounded-[2px] bg-red-500" />
                        </span>
                      )}
                      {toast.kind === 'red_card' && toast.cardKind !== 'second_yellow' && (
                        <span className="inline-block w-2.5 h-3.5 rounded-[2px] bg-red-500" />
                      )}
                      <span>{style.label}</span>
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-[#05080f] border border-[#233252] font-mono text-[10px] font-bold text-[#f5c451] tabular-nums shrink-0">
                      {toast.minuteLabel}
                    </span>
                  </div>

                  {hasTeams && toast.homeTeam && toast.awayTeam ? (
                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0 flex-1">
                        <TeamBadge
                          name={toast.homeTeam.name}
                          shortCode={toast.homeTeam.shortCode}
                          logo={toast.homeTeam.logo}
                          size="sm"
                        />
                        <span className="text-xs font-bold text-white truncate group-hover:text-[#00a3ff] transition-colors">
                          {toast.homeTeam.shortCode}
                        </span>
                        <span className="text-[11px] text-slate-400">vs</span>
                        <TeamBadge
                          name={toast.awayTeam.name}
                          shortCode={toast.awayTeam.shortCode}
                          logo={toast.awayTeam.logo}
                          size="sm"
                        />
                        <span className="text-xs font-bold text-white truncate group-hover:text-[#00a3ff] transition-colors">
                          {toast.awayTeam.shortCode}
                        </span>
                      </div>
                      {toast.score && (
                        <span
                          className={`font-mono text-sm font-black tabular-nums shrink-0 ${style.scoreClass}`}
                        >
                          {toast.score}
                        </span>
                      )}
                    </div>
                  ) : (
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <span className="text-xs sm:text-[13px] font-semibold text-white truncate group-hover:text-[#00a3ff] transition-colors">
                        {toast.subtitle}
                      </span>
                      {toast.score && (
                        <span
                          className={`font-mono text-sm font-black tabular-nums shrink-0 ${style.scoreClass}`}
                        >
                          {toast.score}
                        </span>
                      )}
                    </div>
                  )}

                  <div className="mt-1 text-[11px] text-slate-300 flex items-center gap-1.5 flex-wrap">
                    {toast.scorer ? (
                      <>
                        <span className="font-semibold text-white truncate max-w-[200px]">
                          {toast.scorer}
                        </span>
                        {goalTypeLabel && (
                          <span className="px-1.5 py-0.5 rounded bg-[#0066ff]/20 border border-[#00a3ff]/40 text-[9px] font-bold uppercase text-[#00a3ff]">
                            {goalTypeLabel}
                          </span>
                        )}
                        <span className="text-slate-500">·</span>
                      </>
                    ) : null}
                    <span className="text-slate-400 truncate">{toast.leagueName}</span>
                  </div>

                  {toast.kind === 'fulltime' && (toast.scorersSummary || toast.cardsSummary) && (
                    <div className="mt-1.5 pt-1.5 border-t border-white/10 space-y-0.5 text-[10px] leading-snug">
                      {toast.scorersSummary && (
                        <div className="text-slate-200 truncate">
                          <span className="text-[#00a3ff] font-bold">Goles:</span> {toast.scorersSummary}
                        </div>
                      )}
                      {toast.cardsSummary && (
                        <div className="text-slate-300 truncate">
                          <span className="text-[#f5c451] font-bold">Tarjetas:</span> {toast.cardsSummary}
                        </div>
                      )}
                    </div>
                  )}
                </Link>

                <button
                  type="button"
                  onClick={() => dismissToast(toast.id)}
                  className="min-h-[28px] min-w-[28px] -mr-1 -mt-1 flex items-center justify-center text-slate-400 hover:text-white transition-colors shrink-0"
                  aria-label="Cerrar notificación"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
