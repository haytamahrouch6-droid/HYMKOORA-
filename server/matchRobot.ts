import type { DataSourceMode, Match, RobotEventLog, RobotStatusPayload } from '../src/types/football.ts';
import {
  appendPersistedSyncEvent,
  applyFinishedMatchesToStoredStandings,
  getDbLiveMatches,
  getDbMatchesByDate,
  getDbStatsOverview,
  getPersistedSyncEvents,
  loadPersistedSyncState,
  savePersistedSyncState,
  upsertMatches,
} from './db.ts';
import { getFixtures, getLeagueDetail, getMatchDetail, invalidateLeagueCache } from './footballService.ts';
import { processMatchAlertsForPush } from './pushService.ts';

const TOP_LEAGUE_IDS = new Set([140, 39, 78, 135, 61, 2, 3, 1, 5]);
const ALLOWED_INTERVALS = new Set([10, 15, 30, 60, 120, 300]);
const FINISHED_STATUSES = new Set(['FT', 'AET', 'PEN']);

interface RobotState {
  enabled: boolean;
  intervalSeconds: number;
  scope: 'all' | 'top';
  status: 'idle' | 'syncing' | 'error';
  lastSyncAt: string | null;
  nextSyncAt: string | null;
  totalSyncRuns: number;
  source: DataSourceMode;
  notice?: string;
  lastError: string | null;
  matches: Match[];
  recentChanges: RobotEventLog[];
}

function getDateIsoInMadrid(offsetDays = 0): string {
  const todayIso = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Madrid',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  if (offsetDays === 0) return todayIso;
  const d = new Date(`${todayIso}T12:00:00`);
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function isLiveStatus(statusShort: string): boolean {
  return ['LIVE', '1H', 'HT', '2H', 'ET', 'P'].includes(statusShort);
}

function normalizePersonKey(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function deduplicateMatches(list: Match[]): Match[] {
  const byId = new Map<number, Match>();
  const byComposite = new Map<string, number>();

  for (const m of list) {
    if (!Number.isInteger(m.id) || m.id <= 0) continue;
    const compKey = `${m.date}::${m.leagueId}::${m.homeTeam.id}::${m.awayTeam.id}`;
    const existingIdForComp = byComposite.get(compKey);
    if (existingIdForComp !== undefined && existingIdForComp !== m.id) {
      byId.delete(existingIdForComp);
    }
    byComposite.set(compKey, m.id);
    byId.set(m.id, m);
  }
  return Array.from(byId.values());
}

const persistedInit = (() => {
  try {
    const syncState = loadPersistedSyncState();
    const todayIso = getDateIsoInMadrid(0);
    const initialMatches = deduplicateMatches([
      ...getDbMatchesByDate(todayIso),
      ...getDbLiveMatches(),
    ]);
    const events = getPersistedSyncEvents(30);
    return { syncState, initialMatches, events };
  } catch {
    return {
      syncState: { totalRuns: 0, lastSyncAt: null, source: 'unavailable' as DataSourceMode, lastError: null },
      initialMatches: [] as Match[],
      events: [] as RobotEventLog[],
    };
  }
})();

const state: RobotState = {
  enabled: true,
  intervalSeconds: 15,
  scope: 'all',
  status: 'idle',
  lastSyncAt: persistedInit.syncState.lastSyncAt,
  nextSyncAt: null,
  totalSyncRuns: persistedInit.syncState.totalRuns,
  source: persistedInit.initialMatches.length > 0 ? persistedInit.syncState.source : 'unavailable',
  notice:
    persistedInit.initialMatches.length > 0
      ? 'Base de datos local hidratada · Sincronizando en tiempo real...'
      : undefined,
  lastError: persistedInit.syncState.lastError,
  matches: persistedInit.initialMatches,
  recentChanges: persistedInit.events,
};

const prevSnapshot = new Map<number, { homeScore: number | null; awayScore: number | null; statusShort: string }>();
for (const m of state.matches) {
  prevSnapshot.set(m.id, {
    homeScore: m.homeScore,
    awayScore: m.awayScore,
    statusShort: m.statusShort,
  });
}

let timerHandle: ReturnType<typeof setInterval> | null = null;
let inFlightSync: Promise<RobotStatusPayload> | null = null;

function appendLog(entry: RobotEventLog) {
  state.recentChanges = [entry, ...state.recentChanges].slice(0, 30);
  try {
    appendPersistedSyncEvent(entry);
  } catch {
    // non-fatal DB log error
  }
}

export async function runRobotSync(): Promise<RobotStatusPayload> {
  if (inFlightSync) {
    return inFlightSync;
  }

  inFlightSync = (async () => {
    state.status = 'syncing';
    try {
      const today = getDateIsoInMadrid(0);
      const tomorrow = getDateIsoInMadrid(1);
      const dayAfter = getDateIsoInMadrid(2);
      const isInitialSweep = state.totalSyncRuns === 0;
      const shouldSyncFutureDays = isInitialSweep || state.totalSyncRuns % 4 === 0;

      const [todayEnv, liveEnv] = await Promise.all([
        getFixtures({ date: today, bypassCache: true }),
        getFixtures({ liveOnly: true, bypassCache: true }),
      ]);

      // Periodically sync tomorrow and +2 days into persistent DB (background 24/7 agenda)
      if (shouldSyncFutureDays) {
        void Promise.allSettled([
          getFixtures({ date: tomorrow, bypassCache: true }),
          getFixtures({ date: dayAfter, bypassCache: true }),
        ]).then((results) => {
          for (const r of results) {
            if (r.status === 'fulfilled' && r.value.data.length > 0 && r.value.source !== 'unavailable') {
              try {
                upsertMatches(r.value.data, r.value.source);
              } catch {
                // non-fatal
              }
            }
          }
        });
      }

      const liveApiEnvs = [todayEnv, liveEnv].filter(
        (env) => env.source === 'api-football' || env.source === 'espn',
      );
      const dbFallbackEnvs = [todayEnv, liveEnv].filter((env) => env.source === 'database');

      let resolvedSource: DataSourceMode = 'unavailable';
      if (liveApiEnvs.length > 0) {
        resolvedSource = liveApiEnvs[0].source;
        state.lastError = null;
      } else if (dbFallbackEnvs.length > 0) {
        resolvedSource = 'database';
        state.lastError = todayEnv.notice ?? liveEnv.notice ?? 'API externa temporalmente inaccesible';
      } else {
        resolvedSource = 'unavailable';
        state.lastError = todayEnv.notice ?? liveEnv.notice ?? 'Datos no disponibles en la API en este momento.';
      }

      state.source = resolvedSource;
      state.notice =
        liveApiEnvs[0]?.notice ??
        dbFallbackEnvs[0]?.notice ??
        todayEnv.notice ??
        'Datos no disponibles en la API en este momento.';

      const mergedRaw: Match[] = [];
      for (const env of [todayEnv, liveEnv]) {
        if (env.source !== 'unavailable') {
          mergedRaw.push(...env.data);
        }
      }

      let merged = deduplicateMatches(mergedRaw);
      if (merged.length === 0) {
        // Retain persistent DB records for today/live instead of wiping to empty on transient outage
        const dbSaved = deduplicateMatches([...getDbMatchesByDate(today), ...getDbLiveMatches()]);
        if (dbSaved.length > 0) {
          merged = dbSaved;
          if (state.source === 'unavailable') {
            state.source = 'database';
            state.notice =
              'Mostrando últimos datos verificados guardados en la base de datos local.';
          }
        }
      }

      if (state.scope === 'top') {
        merged = merged.filter((m) => TOP_LEAGUE_IDS.has(m.leagueId));
      }

      // Sort live first, then upcoming/finished by kickoff time
      merged.sort((a, b) => {
        const aLive = isLiveStatus(a.statusShort) ? 0 : 1;
        const bLive = isLiveStatus(b.statusShort) ? 0 : 1;
        if (aLive !== bLive) return aLive - bLive;
        return a.kickoffTime.localeCompare(b.kickoffTime);
      });

      const newlyFinishedMatches: Match[] = [];
      if (resolvedSource === 'api-football' || resolvedSource === 'espn') {
        const candidatesForEvents = merged
          .filter((m) => {
            const prev = prevSnapshot.get(m.id);
            const justFinished =
              prev &&
              !FINISHED_STATUSES.has(prev.statusShort) &&
              FINISHED_STATUSES.has(m.statusShort);
            const scoreChanged =
              prev && (prev.homeScore !== m.homeScore || prev.awayScore !== m.awayScore);
            const justPostponed =
              prev &&
              prev.statusShort !== m.statusShort &&
              ['PST', 'CANC'].includes(m.statusShort);
            return isLiveStatus(m.statusShort) || Boolean(justFinished || scoreChanged || justPostponed);
          })
          .sort((a, b) => {
            const prevA = prevSnapshot.get(a.id);
            const prevB = prevSnapshot.get(b.id);
            const changedA = prevA && (prevA.homeScore !== a.homeScore || prevA.awayScore !== a.awayScore) ? 0 : 1;
            const changedB = prevB && (prevB.homeScore !== b.homeScore || prevB.awayScore !== b.awayScore) ? 0 : 1;
            return changedA - changedB;
          })
          .slice(0, 8);

        if (candidatesForEvents.length > 0) {
          const detailResults = await Promise.allSettled(
            candidatesForEvents.map((m) => getMatchDetail(m.id)),
          );
          const enrichedEventsById = new Map<number, Match['events']>();
          candidatesForEvents.forEach((m, idx) => {
            const res = detailResults[idx];
            const detail = res?.status === 'fulfilled' ? res.value?.data : undefined;
            const events = detail?.events;
            if (detail && events && events.length > 0) {
              const photoByName = new Map<string, string>();
              for (const side of [detail.lineups?.home, detail.lineups?.away]) {
                if (!side) continue;
                for (const slot of [...side.startXI, ...side.substitutes]) {
                  if (slot.photo && slot.name) {
                    photoByName.set(normalizePersonKey(slot.name), slot.photo);
                  }
                }
              }
              const enrichedEvents = events.map((ev) => {
                if (ev.playerPhoto) return ev;
                const byName = ev.player ? photoByName.get(normalizePersonKey(ev.player)) : undefined;
                return byName ? { ...ev, playerPhoto: byName } : ev;
              });
              enrichedEventsById.set(m.id, enrichedEvents);
            }
          });
          if (enrichedEventsById.size > 0) {
            merged = merged.map((m) => {
              const richEvents = enrichedEventsById.get(m.id);
              return richEvents ? { ...m, events: richEvents } : m;
            });
          }
        }
      }

      // Detect score / status changes compared to previous sweep
      const nowIso = new Date().toISOString();
      for (const m of merged) {
        const prev = prevSnapshot.get(m.id);
        if (prev) {
          const scoreChanged =
            prev.homeScore !== m.homeScore || prev.awayScore !== m.awayScore;
          const scoreDropped =
            prev.homeScore !== null &&
            prev.awayScore !== null &&
            m.homeScore !== null &&
            m.awayScore !== null &&
            (m.homeScore < prev.homeScore || m.awayScore < prev.awayScore);

          if (!FINISHED_STATUSES.has(prev.statusShort) && FINISHED_STATUSES.has(m.statusShort)) {
            newlyFinishedMatches.push(m);
          }

          if (scoreDropped && m.homeScore !== null && m.awayScore !== null) {
            appendLog({
              id: `var-${m.id}-${Date.now()}`,
              timestamp: nowIso,
              kind: 'status',
              title: `VAR · Gol anulado · ${m.homeTeam.shortCode} ${m.homeScore}-${m.awayScore} ${m.awayTeam.shortCode}`,
              detail: `${m.leagueName} (${m.elapsed ? `${m.elapsed}'` : m.statusLabel})`,
              matchId: m.id,
            });
          } else if (scoreChanged && m.homeScore !== null && m.awayScore !== null) {
            const minText = m.elapsed
              ? m.elapsedExtra
                ? `${m.elapsed}+${m.elapsedExtra}'`
                : `${m.elapsed}'`
              : m.statusLabel;
            appendLog({
              id: `goal-${m.id}-${Date.now()}`,
              timestamp: nowIso,
              kind: 'goal',
              title: `Cambio de marcador · ${m.homeTeam.shortCode} ${m.homeScore}-${m.awayScore} ${m.awayTeam.shortCode}`,
              detail: `${m.leagueName} (${minText})`,
              matchId: m.id,
            });
          } else if (prev.statusShort !== m.statusShort) {
            const isPostponed = m.statusShort === 'PST' || m.statusShort === 'CANC';
            appendLog({
              id: `status-${m.id}-${Date.now()}`,
              timestamp: nowIso,
              kind: 'status',
              title: isPostponed
                ? `Aviso de ${m.statusShort === 'CANC' ? 'suspensión' : 'apla./retraso'} · ${m.homeTeam.name} vs ${m.awayTeam.name}`
                : `${m.homeTeam.name} vs ${m.awayTeam.name} · ${m.statusLabel}`,
              detail: m.leagueName,
              matchId: m.id,
            });
          }
        }
        prevSnapshot.set(m.id, {
          homeScore: m.homeScore,
          awayScore: m.awayScore,
          statusShort: m.statusShort,
        });
      }

      // Persist deduplicated matches to SQLite
      if (merged.length > 0 && resolvedSource !== 'unavailable') {
        try {
          upsertMatches(merged, resolvedSource);
        } catch {
          // non-fatal DB write error
        }
      }

      // Immediately recalculate standings & invalidate cache for leagues with newly finished matches
      if (newlyFinishedMatches.length > 0) {
        try {
          applyFinishedMatchesToStoredStandings(newlyFinishedMatches);
        } catch {
          // non-fatal standings update error
        }
        const affectedLeagues = Array.from(new Set(newlyFinishedMatches.map((m) => m.leagueId)));
        for (const lid of affectedLeagues) {
          invalidateLeagueCache(lid);
        }
        await Promise.allSettled(affectedLeagues.slice(0, 4).map((lid) => getLeagueDetail(lid)));
        appendLog({
          id: `standings-${Date.now()}`,
          timestamp: nowIso,
          kind: 'sync',
          title: `Clasificación actualizada (${affectedLeagues.length} ${affectedLeagues.length === 1 ? 'liga' : 'ligas'})`,
          detail: `Recálculo 3-1-0 y últimos 5 tras ${newlyFinishedMatches.length} partido(s) finalizado(s).`,
        });
      }

      state.matches = merged;
      state.totalSyncRuns += 1;
      state.lastSyncAt = nowIso;
      state.nextSyncAt = state.enabled
        ? new Date(Date.now() + state.intervalSeconds * 1000).toISOString()
        : null;
      state.status = resolvedSource === 'unavailable' ? 'error' : 'idle';

      try {
        savePersistedSyncState({
          totalRuns: state.totalSyncRuns,
          lastSyncAt: state.lastSyncAt,
          source: state.source,
          lastError: state.lastError,
        });
      } catch {
        // non-fatal
      }

      // Dispatch background mobile push notifications to subscribed devices
      await processMatchAlertsForPush(merged, { isInitialSweep });

      const leaguesSet = new Set(merged.map((m) => m.leagueId));
      const liveCount = merged.filter((m) => isLiveStatus(m.statusShort)).length;
      appendLog({
        id: `sync-${Date.now()}`,
        timestamp: nowIso,
        kind: 'sync',
        title: `Barrido #${state.totalSyncRuns} completado`,
        detail: `${merged.length} partidos deduplicados en ${leaguesSet.size} competiciones (${liveCount} en directo).`,
      });
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Fallo de conexión temporal';
      state.status = 'error';
      state.lastError = errMsg;
      try {
        savePersistedSyncState({
          totalRuns: state.totalSyncRuns,
          lastSyncAt: state.lastSyncAt,
          source: state.source,
          lastError: errMsg,
        });
      } catch {
        // non-fatal
      }
      appendLog({
        id: `err-${Date.now()}`,
        timestamp: new Date().toISOString(),
        kind: 'status',
        title: 'Error en sincronización automática',
        detail: errMsg,
      });
    } finally {
      inFlightSync = null;
    }

    return getRobotSnapshot();
  })();

  return inFlightSync;
}

export function getRobotSnapshot(): RobotStatusPayload {
  const leaguesCount = new Set(state.matches.map((m) => m.leagueId)).size;
  const liveMatches = state.matches.filter((m) => isLiveStatus(m.statusShort)).length;
  const finishedMatches = state.matches.filter((m) => FINISHED_STATUSES.has(m.statusShort)).length;
  const upcomingMatches = state.matches.filter((m) => m.statusShort === 'NS').length;

  let dbStats: RobotStatusPayload['dbStats'];
  try {
    dbStats = getDbStatsOverview();
  } catch {
    dbStats = undefined;
  }

  return {
    enabled: state.enabled,
    intervalSeconds: state.intervalSeconds,
    scope: state.scope,
    status: state.status,
    lastSyncAt: state.lastSyncAt,
    nextSyncAt: state.nextSyncAt,
    totalSyncRuns: state.totalSyncRuns,
    source: state.source,
    notice: state.notice,
    lastError: state.lastError,
    dbStats,
    stats: {
      totalMatchesToday: state.matches.length,
      liveMatches,
      finishedMatches,
      upcomingMatches,
      leaguesCount,
    },
    recentChanges: state.recentChanges,
    matches: state.matches,
  };
}

function resetTimer() {
  if (timerHandle) {
    clearInterval(timerHandle);
    timerHandle = null;
  }
  if (state.enabled) {
    state.nextSyncAt = new Date(Date.now() + state.intervalSeconds * 1000).toISOString();
    timerHandle = setInterval(() => {
      void runRobotSync();
    }, state.intervalSeconds * 1000);
  } else {
    state.nextSyncAt = null;
  }
}

export async function updateRobotConfig(patch: {
  enabled?: boolean;
  intervalSeconds?: number;
  scope?: 'all' | 'top';
}): Promise<RobotStatusPayload> {
  if (typeof patch.enabled === 'boolean') {
    state.enabled = patch.enabled;
  }
  if (typeof patch.intervalSeconds === 'number' && ALLOWED_INTERVALS.has(patch.intervalSeconds)) {
    state.intervalSeconds = patch.intervalSeconds;
  }
  if (patch.scope === 'all' || patch.scope === 'top') {
    state.scope = patch.scope;
  }
  resetTimer();
  return runRobotSync();
}

export function startRobotScheduler() {
  void runRobotSync().then((snap) => {
    if (snap.source === 'unavailable') {
      setTimeout(() => {
        void runRobotSync();
      }, 6000);
    }
  });
  resetTimer();
}
