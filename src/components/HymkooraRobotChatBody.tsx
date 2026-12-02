import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  ChevronRight,
  Compass,
  Globe2,
  ListOrdered,
  Radio,
  RotateCcw,
  Send,
  Shield,
  Trophy,
  Users,
} from 'lucide-react';
import { askAssistantApi } from '../lib/api';
import type {
  AssistantMessage,
  AssistantRouteShortcut,
  League,
  Match,
  StandingRow,
  TeamSummary,
  WorldPlayerItem,
  WorldStatPlayerEntry,
} from '../types/football';
import { TeamBadge } from './BrandLogo';
import { HymkooraRobotAvatar } from './HymkooraRobotAvatar';
import { PlayerAvatar } from './PlayerAvatar';

export interface RobotChatMessage extends AssistantMessage {
  matchedMatches?: Match[];
  matchedPlayers?: WorldPlayerItem[];
  matchedTeams?: TeamSummary[];
  matchedLeagues?: League[];
  matchedRoutes?: AssistantRouteShortcut[];
  topScorers?: WorldStatPlayerEntry[];
  topAssists?: WorldStatPlayerEntry[];
  standings?: StandingRow[];
  standingsLeague?: League | null;
  aiNotice?: string;
}

export const ROBOT_WELCOME_MESSAGE =
  '¡Hola! Soy HYMKOORA ROBOT. 🤖\nEstoy aquí para ayudarte con todo el fútbol mundial.';

export const ROBOT_QUICK_ACTIONS = [
  {
    id: 'today',
    label: 'Ver partidos de hoy',
    prompt: 'Ver partidos de hoy',
    icon: Trophy,
  },
  {
    id: 'yesterday',
    label: 'Resultados de ayer',
    prompt: 'Resultados de ayer',
    icon: RotateCcw,
  },
  {
    id: 'top-scorer',
    label: '¿Quién es el máximo goleador?',
    prompt: '¿Quién es el máximo goleador?',
    icon: BarChart3,
  },
  {
    id: 'live',
    label: 'En directo',
    prompt: 'Muéstrame los partidos en directo ahora mismo',
    icon: Radio,
  },
  {
    id: 'assists',
    label: 'Asistentes',
    prompt: '¿Quiénes son los máximos asistentes?',
    icon: BarChart3,
  },
  {
    id: 'players',
    label: 'Jugadores y fotos',
    prompt: 'Busca jugadores del Real Madrid con sus fotografías',
    icon: Users,
  },
  {
    id: 'standings',
    label: 'Clasificación',
    prompt: 'Muéstrame la clasificación actual de LaLiga',
    icon: ListOrdered,
  },
  {
    id: 'navigate',
    label: 'Navegar por la web',
    prompt: 'Llévame a noticias, calendario, comparador o HYMKOORA TV',
    icon: Compass,
  },
];

const LIVE_SHORTS = new Set(['LIVE', '1H', 'HT', '2H', 'ET', 'P']);

interface HymkooraRobotChatBodyProps {
  compact?: boolean;
  externalPrompt?: string | null;
  onExternalPromptConsumed?: () => void;
  onNavigateLink?: () => void;
  resetTrigger?: number;
}

export function HymkooraRobotChatBody({
  compact = false,
  externalPrompt,
  onExternalPromptConsumed,
  onNavigateLink,
  resetTrigger,
}: HymkooraRobotChatBodyProps) {
  const [messages, setMessages] = useState<RobotChatMessage[]>([
    {
      role: 'assistant',
      content: ROBOT_WELCOME_MESSAGE,
      timestamp: new Date().toISOString(),
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (resetTrigger && resetTrigger > 0) {
      setMessages([
        {
          role: 'assistant',
          content: ROBOT_WELCOME_MESSAGE,
          timestamp: new Date().toISOString(),
        },
      ]);
      setError(null);
    }
  }, [resetTrigger]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, loading]);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    const userMsg: RobotChatMessage = {
      role: 'user',
      content: trimmed,
      timestamp: new Date().toISOString(),
    };

    const priorHistory = messages.map((m) => ({ role: m.role, content: m.content }));
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);
    setError(null);

    try {
      const res = await askAssistantApi(trimmed, priorHistory);
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: res.reply,
          timestamp: res.timestamp,
          matchedMatches: res.matchedMatches,
          matchedPlayers: res.matchedPlayers,
          matchedTeams: res.matchedTeams,
          matchedLeagues: res.matchedLeagues,
          matchedRoutes: res.matchedRoutes,
          topScorers: res.topScorers,
          topAssists: res.topAssists,
          standings: res.standings,
          standingsLeague: res.standingsLeague,
          aiNotice: res.aiNotice,
        },
      ]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo obtener respuesta de HYMKOORA ROBOT en este momento.',
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (externalPrompt && externalPrompt.trim()) {
      void sendMessage(externalPrompt);
      onExternalPromptConsumed?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalPrompt]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  return (
    <div className="flex flex-col h-full min-h-0 bg-[#05080f]">
      {/* Quick-Access Chips Row */}
      <div
        aria-label="Acceso rápido de HYMKOORA ROBOT"
        className="px-3 py-2 border-b border-[#0066ff]/25 bg-[#0a1222] space-y-1.5 shrink-0"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#00a3ff]">
            Acceso rápido
          </span>
          {messages.length > 1 && (
            <button
              type="button"
              onClick={() => {
                setMessages([
                  {
                    role: 'assistant',
                    content: ROBOT_WELCOME_MESSAGE,
                    timestamp: new Date().toISOString(),
                  },
                ]);
                setError(null);
              }}
              className="text-[10px] font-semibold text-slate-300 hover:text-white inline-flex items-center gap-1 transition-colors"
              title="Reiniciar chat"
            >
              <RotateCcw className="w-3 h-3 text-[#00a3ff]" />
              <span>Nuevo chat</span>
            </button>
          )}
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {ROBOT_QUICK_ACTIONS.map((action) => {
            const Icon = action.icon;
            return (
              <button
                key={action.id}
                type="button"
                onClick={() => void sendMessage(action.prompt)}
                disabled={loading}
                className="group min-h-[32px] px-3 py-1 rounded-full bg-[#05080f] hover:bg-[#0066ff] border border-[#0066ff]/50 hover:border-[#00a3ff] text-[11px] font-semibold text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors disabled:opacity-50"
              >
                <Icon className="w-3.5 h-3.5 text-[#00a3ff] group-hover:text-white shrink-0" />
                <span>{action.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Transcript */}
      <div
        ref={scrollRef}
        className={`flex-1 min-h-0 overflow-y-auto ${compact ? 'p-3 space-y-3' : 'p-4 space-y-4'}`}
      >
        {messages.map((msg, idx) => {
          const hasMatches = (msg.matchedMatches?.length ?? 0) > 0;
          const hasPlayers = (msg.matchedPlayers?.length ?? 0) > 0;
          const hasScorers = (msg.topScorers?.length ?? 0) > 0;
          const hasAssists = (msg.topAssists?.length ?? 0) > 0;
          const hasStandings = (msg.standings?.length ?? 0) > 0;
          const hasTeams = (msg.matchedTeams?.length ?? 0) > 0;
          const hasLeagues = (msg.matchedLeagues?.length ?? 0) > 0;
          const hasRoutes = (msg.matchedRoutes?.length ?? 0) > 0;

          return (
            <div key={idx} className="space-y-2.5">
              <div className={`flex items-start gap-2 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                {msg.role === 'assistant' && (
                  <HymkooraRobotAvatar className="w-7 h-7 shrink-0 mt-0.5" />
                )}
                <div
                  className={`max-w-[86%] rounded-xl px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-[#0066ff] text-white font-medium shadow-sm'
                      : 'bg-[#0a1222] border border-[#0066ff]/30 text-slate-100'
                  }`}
                >
                  {msg.content}
                  {msg.aiNotice && (
                    <div className="mt-2 pt-1.5 border-t border-white/10 text-[11px] text-slate-400">
                      {msg.aiNotice}
                    </div>
                  )}
                </div>
              </div>

              {msg.role === 'assistant' &&
                (hasPlayers || hasMatches || hasScorers || hasAssists || hasStandings || hasTeams || hasLeagues || hasRoutes) && (
                  <div className="pl-9 space-y-2.5">
                    {/* Matched Site Navigation Shortcuts */}
                    {hasRoutes && (
                      <div className={`grid gap-2 ${compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
                        {msg.matchedRoutes!.map((route) => (
                          <Link
                            key={route.path}
                            to={route.path}
                            onClick={onNavigateLink}
                            className="p-2.5 rounded-xl bg-[#0066ff]/12 hover:bg-[#0066ff]/22 border border-[#00a3ff]/45 flex items-center justify-between gap-2.5 transition-colors"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <Compass className="w-4 h-4 text-[#00a3ff] shrink-0" />
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-white truncate">
                                  {route.label}
                                </div>
                                <div className="text-[10px] text-slate-300 truncate">
                                  {route.description}
                                </div>
                              </div>
                            </div>
                            <ChevronRight className="w-4 h-4 text-[#00a3ff] shrink-0" />
                          </Link>
                        ))}
                      </div>
                    )}
                    {/* Matched Players with Real Verified Photos */}
                    {hasPlayers && (
                      <div className={`grid gap-2 ${compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
                        {msg.matchedPlayers!.slice(0, compact ? 4 : 6).map((p) => (
                          <Link
                            key={`${p.id}-${p.teamId}`}
                            to={`/jugador/${p.playerId}?team=${p.teamId}`}
                            onClick={onNavigateLink}
                            className="p-2.5 rounded-xl bg-[#0a1222] hover:bg-[#101c33] border border-[#0066ff]/30 hover:border-[#00a3ff] flex items-center gap-2.5 transition-colors"
                          >
                            <PlayerAvatar
                              photo={p.photo}
                              name={p.name}
                              jerseyNumber={p.jerseyNumber}
                              size="sm"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-bold text-white truncate">
                                {p.name}
                              </div>
                              <div className="flex items-center gap-1.5 text-[11px] text-slate-400 truncate mt-0.5">
                                {p.teamLogo && (
                                  <img
                                    src={p.teamLogo}
                                    alt={p.teamName}
                                    referrerPolicy="no-referrer"
                                    className="w-3.5 h-3.5 object-contain shrink-0"
                                  />
                                )}
                                <span className="truncate">
                                  {p.teamName} · {p.position}
                                </span>
                              </div>
                              <div className="text-[10px] font-mono text-[#00a3ff] tabular-nums mt-0.5">
                                {p.appearances !== null ? `${p.appearances} PJ` : 'Plantilla'}
                                {p.goals !== null ? ` · ${p.goals} G` : ''}
                                {p.assists !== null ? ` · ${p.assists} A` : ''}
                              </div>
                            </div>
                            <ChevronRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                          </Link>
                        ))}
                      </div>
                    )}

                    {/* Matched Matches (Live / Today / Scheduled) */}
                    {hasMatches && (
                      <div className={`grid gap-2 ${compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
                        {msg.matchedMatches!.slice(0, compact ? 5 : 6).map((m) => {
                          const isLive = LIVE_SHORTS.has(m.statusShort);
                          return (
                            <Link
                              key={m.id}
                              to={`/partido/${m.id}`}
                              onClick={onNavigateLink}
                              className="p-2.5 rounded-xl bg-[#0a1222] hover:bg-[#101c33] border border-[#0066ff]/30 hover:border-[#00a3ff] flex items-center justify-between gap-2 transition-colors"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="text-[10px] font-semibold truncate flex items-center gap-1.5">
                                  {isLive ? (
                                    <span className="text-[#00a3ff] font-bold">
                                      EN DIRECTO {m.elapsed ? `${m.elapsed}'` : ''}
                                    </span>
                                  ) : (
                                    <span className="text-slate-400">
                                      {m.date} {m.kickoffTime} ESP
                                    </span>
                                  )}
                                  <span aria-hidden="true" className="text-slate-600">·</span>
                                  <span className="text-slate-400 truncate">{m.leagueName}</span>
                                </div>
                                <div className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-white truncate">
                                  <TeamBadge
                                    name={m.homeTeam.name}
                                    shortCode={m.homeTeam.shortCode}
                                    logo={m.homeTeam.logo}
                                    size="sm"
                                  />
                                  <span className="truncate">{m.homeTeam.shortCode}</span>
                                  <span className="text-slate-500">vs</span>
                                  <TeamBadge
                                    name={m.awayTeam.name}
                                    shortCode={m.awayTeam.shortCode}
                                    logo={m.awayTeam.logo}
                                    size="sm"
                                  />
                                  <span className="truncate">{m.awayTeam.shortCode}</span>
                                </div>
                              </div>
                              <span
                                className={`font-mono text-xs font-bold tabular-nums shrink-0 ${
                                  isLive ? 'text-[#00a3ff]' : 'text-white'
                                }`}
                              >
                                {m.homeScore !== null && m.awayScore !== null
                                  ? `${m.homeScore}-${m.awayScore}`
                                  : m.statusShort}
                              </span>
                            </Link>
                          );
                        })}
                      </div>
                    )}

                    {/* Top Scorers */}
                    {hasScorers && (
                      <div className="rounded-xl bg-[#0a1222] border border-[#0066ff]/30 overflow-hidden">
                        <div className="px-3 py-2 border-b border-[#0066ff]/20 flex items-center justify-between text-[11px] font-bold text-[#00a3ff]">
                          <span>Máximos Goleadores</span>
                          <Link
                            to="/estadisticas-mundiales"
                            onClick={onNavigateLink}
                            className="hover:underline text-white font-medium"
                          >
                            Ver todos
                          </Link>
                        </div>
                        <div className="divide-y divide-[#0066ff]/15">
                          {msg.topScorers!.slice(0, 5).map((s, sIdx) => (
                            <div
                              key={`${s.id}-${sIdx}`}
                              className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="font-mono text-[11px] text-slate-400 tabular-nums w-4 shrink-0">
                                  {sIdx + 1}
                                </span>
                                <PlayerAvatar photo={s.photo} name={s.name} size="sm" />
                                <div className="min-w-0">
                                  <div className="font-semibold text-white truncate">{s.name}</div>
                                  <div className="text-[10px] text-slate-400 truncate">
                                    {s.teamName} · {s.leagueName}
                                  </div>
                                </div>
                              </div>
                              <span className="font-mono font-bold text-[#00a3ff] tabular-nums shrink-0">
                                {s.goals ?? 0} goles
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Top Assists */}
                    {hasAssists && (
                      <div className="rounded-xl bg-[#0a1222] border border-[#0066ff]/30 overflow-hidden">
                        <div className="px-3 py-2 border-b border-[#0066ff]/20 flex items-center justify-between text-[11px] font-bold text-[#00a3ff]">
                          <span>Máximos Asistentes</span>
                          <Link
                            to="/estadisticas-mundiales"
                            onClick={onNavigateLink}
                            className="hover:underline text-white font-medium"
                          >
                            Ver todos
                          </Link>
                        </div>
                        <div className="divide-y divide-[#0066ff]/15">
                          {msg.topAssists!.slice(0, 5).map((a, aIdx) => (
                            <div
                              key={`${a.id}-${aIdx}`}
                              className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="font-mono text-[11px] text-slate-400 tabular-nums w-4 shrink-0">
                                  {aIdx + 1}
                                </span>
                                <PlayerAvatar photo={a.photo} name={a.name} size="sm" />
                                <div className="min-w-0">
                                  <div className="font-semibold text-white truncate">{a.name}</div>
                                  <div className="text-[10px] text-slate-400 truncate">
                                    {a.teamName} · {a.leagueName}
                                  </div>
                                </div>
                              </div>
                              <span className="font-mono font-bold text-[#00a3ff] tabular-nums shrink-0">
                                {a.assists ?? 0} asist.
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Standings Table */}
                    {hasStandings && (
                      <div className="rounded-xl bg-[#0a1222] border border-[#0066ff]/30 overflow-hidden">
                        <div className="px-3 py-2 border-b border-[#0066ff]/20 flex items-center justify-between text-[11px] font-bold text-[#00a3ff]">
                          <span>
                            {msg.standingsLeague
                              ? `Clasificación · ${msg.standingsLeague.name}`
                              : 'Clasificación'}
                          </span>
                          {msg.standingsLeague && (
                            <Link
                              to={`/liga/${msg.standingsLeague.id}`}
                              onClick={onNavigateLink}
                              className="hover:underline text-white font-medium"
                            >
                              Tabla completa
                            </Link>
                          )}
                        </div>
                        <div className="divide-y divide-[#0066ff]/15">
                          {msg.standings!.slice(0, 6).map((row) => (
                            <Link
                              key={row.teamId}
                              to={`/equipo/${row.teamId}`}
                              onClick={onNavigateLink}
                              className="px-3 py-1.5 flex items-center justify-between gap-2 text-xs hover:bg-[#101c33] transition-colors"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="font-mono text-[11px] text-slate-400 tabular-nums w-4 shrink-0">
                                  {row.rank}
                                </span>
                                <TeamBadge
                                  name={row.teamName}
                                  shortCode={row.teamShortCode}
                                  logo={row.teamLogo}
                                  size="sm"
                                />
                                <span className="text-white font-medium truncate">
                                  {row.teamName}
                                </span>
                              </div>
                              <span className="font-mono text-[11px] text-[#00a3ff] font-bold tabular-nums shrink-0">
                                {row.points} pts · {row.played} PJ
                              </span>
                            </Link>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Teams & Leagues Links */}
                    {(hasTeams || hasLeagues) && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {msg.matchedTeams?.map((t) => (
                          <Link
                            key={`t-${t.id}`}
                            to={`/equipo/${t.id}`}
                            onClick={onNavigateLink}
                            className="px-2.5 py-1.5 rounded-lg bg-[#0a1222] hover:bg-[#101c33] border border-[#0066ff]/35 hover:border-[#00a3ff] text-xs text-white inline-flex items-center gap-1.5 transition-colors"
                          >
                            <TeamBadge name={t.name} shortCode={t.shortCode} logo={t.logo} size="sm" />
                            <span>{t.name}</span>
                            <Shield className="w-3 h-3 text-[#00a3ff]" />
                          </Link>
                        ))}
                        {msg.matchedLeagues?.map((l) => (
                          <Link
                            key={`l-${l.id}`}
                            to={`/liga/${l.id}`}
                            onClick={onNavigateLink}
                            className="px-2.5 py-1.5 rounded-lg bg-[#0a1222] hover:bg-[#101c33] border border-[#0066ff]/35 hover:border-[#00a3ff] text-xs text-white inline-flex items-center gap-1.5 transition-colors"
                          >
                            <Globe2 className="w-3.5 h-3.5 text-[#00a3ff]" />
                            <span>{l.name}</span>
                            <ChevronRight className="w-3 h-3 text-slate-400" />
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                )}
            </div>
          );
        })}

        {loading && (
          <div className="flex items-start gap-2 justify-start">
            <HymkooraRobotAvatar className="w-7 h-7 shrink-0" />
            <div className="rounded-xl px-3.5 py-2.5 text-xs sm:text-sm bg-[#0a1222] border border-[#0066ff]/30 text-slate-300">
              Consultando la API oficial de fútbol en HYMKOORA ROBOT...
            </div>
          </div>
        )}

        {error && (
          <div className="rounded-lg px-3.5 py-2.5 text-xs bg-red-500/10 border border-red-500/35 text-red-300">
            {error}
          </div>
        )}
      </div>

      {/* Input Form */}
      <form
        onSubmit={handleSubmit}
        className="p-2.5 sm:p-3 border-t border-[#0066ff]/30 flex items-center gap-2 bg-[#0a1222] shrink-0"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Pregunta por partidos, jugadores, fotos, goles o ligas..."
          className="flex-1 min-h-[42px] px-3 rounded-xl bg-[#05080f] border border-[#0066ff]/35 text-xs sm:text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#00a3ff]"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="min-h-[42px] px-3.5 sm:px-4 py-2 rounded-xl bg-[#0066ff] hover:bg-[#00a3ff] disabled:opacity-40 text-white font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 transition-colors shrink-0"
          aria-label="Enviar mensaje"
        >
          <Send className="w-4 h-4" />
          <span className="hidden sm:inline">Enviar</span>
        </button>
      </form>
    </div>
  );
}
