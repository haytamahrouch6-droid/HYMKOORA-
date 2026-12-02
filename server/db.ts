import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type {
  DataSourceMode,
  League,
  LeagueDetailPayload,
  Match,
  RobotEventLog,
  StandingRow,
} from '../src/types/football.ts';

const DB_DIR = path.resolve(process.cwd(), '.data');
const DB_PATH = path.join(DB_DIR, 'hymkoora.db');

let dbInstance: DatabaseSync | null = null;

function getDb(): DatabaseSync {
  if (dbInstance) return dbInstance;

  fs.mkdirSync(DB_DIR, { recursive: true });
  const db = new DatabaseSync(DB_PATH);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    PRAGMA synchronous = NORMAL;

    CREATE TABLE IF NOT EXISTS matches (
      match_id INTEGER PRIMARY KEY,
      date TEXT NOT NULL,
      league_id INTEGER NOT NULL,
      league_name TEXT NOT NULL,
      home_team_id INTEGER NOT NULL,
      away_team_id INTEGER NOT NULL,
      status_short TEXT NOT NULL,
      home_score INTEGER,
      away_score INTEGER,
      elapsed INTEGER,
      kickoff_iso TEXT NOT NULL,
      source TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_matches_dedup
      ON matches(date, league_id, home_team_id, away_team_id);
    CREATE INDEX IF NOT EXISTS idx_matches_date ON matches(date);
    CREATE INDEX IF NOT EXISTS idx_matches_league ON matches(league_id);
    CREATE INDEX IF NOT EXISTS idx_matches_status ON matches(status_short);

    CREATE TABLE IF NOT EXISTS standings_snapshots (
      league_id INTEGER NOT NULL,
      season INTEGER NOT NULL,
      source TEXT NOT NULL,
      league_json TEXT NOT NULL,
      standings_json TEXT NOT NULL,
      standing_groups_json TEXT,
      applied_match_ids_json TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (league_id, season)
    );

    CREATE TABLE IF NOT EXISTS sync_state (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      total_runs INTEGER NOT NULL DEFAULT 0,
      last_sync_at TEXT,
      source TEXT,
      last_error TEXT
    );

    INSERT OR IGNORE INTO sync_state (id, total_runs, last_sync_at, source, last_error)
    VALUES (1, 0, NULL, NULL, NULL);

    CREATE TABLE IF NOT EXISTS sync_events (
      id TEXT PRIMARY KEY,
      timestamp TEXT NOT NULL,
      kind TEXT NOT NULL,
      title TEXT NOT NULL,
      detail TEXT NOT NULL,
      match_id INTEGER,
      created_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_sync_events_created ON sync_events(created_at DESC);

    CREATE TABLE IF NOT EXISTS email_verifications (
      email TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      username TEXT NOT NULL,
      code_salt TEXT NOT NULL,
      code_hash TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      max_attempts INTEGER NOT NULL DEFAULT 5,
      send_count INTEGER NOT NULL DEFAULT 1,
      window_started_at INTEGER NOT NULL,
      last_sent_at INTEGER NOT NULL,
      verified_at INTEGER
    );
  `);

  dbInstance = db;
  return db;
}

function mergeMatchPayloads(existing: Match | null, incoming: Match): Match {
  if (!existing) return incoming;

  const events =
    incoming.events && incoming.events.length > 0
      ? incoming.events
      : existing.events && existing.events.length > 0
        ? existing.events
        : [];
  const stats =
    incoming.stats && incoming.stats.length > 0
      ? incoming.stats
      : existing.stats && existing.stats.length > 0
        ? existing.stats
        : [];
  const lineups = incoming.lineups ?? existing.lineups;
  const h2hMatches =
    incoming.h2hMatches && incoming.h2hMatches.length > 0
      ? incoming.h2hMatches
      : existing.h2hMatches;
  const teamForm = incoming.teamForm ?? existing.teamForm;

  return {
    ...existing,
    ...incoming,
    venue:
      incoming.venue && incoming.venue !== 'Estadio por confirmar'
        ? incoming.venue
        : existing.venue,
    referee:
      incoming.referee && incoming.referee !== 'Por designar'
        ? incoming.referee
        : existing.referee,
    events,
    stats,
    lineups,
    h2hMatches,
    teamForm,
  };
}

export function upsertMatches(matches: Match[], source: DataSourceMode): number {
  if (!Array.isArray(matches) || matches.length === 0) return 0;
  const db = getDb();
  const nowIso = new Date().toISOString();

  const selectById = db.prepare('SELECT match_id, payload_json FROM matches WHERE match_id = ?');
  const selectByComposite = db.prepare(
    'SELECT match_id, payload_json FROM matches WHERE date = ? AND league_id = ? AND home_team_id = ? AND away_team_id = ?',
  );
  const deleteById = db.prepare('DELETE FROM matches WHERE match_id = ?');
  const upsertStmt = db.prepare(`
    INSERT INTO matches (
      match_id, date, league_id, league_name, home_team_id, away_team_id,
      status_short, home_score, away_score, elapsed, kickoff_iso, source, payload_json, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(match_id) DO UPDATE SET
      date = excluded.date,
      league_id = excluded.league_id,
      league_name = excluded.league_name,
      home_team_id = excluded.home_team_id,
      away_team_id = excluded.away_team_id,
      status_short = excluded.status_short,
      home_score = excluded.home_score,
      away_score = excluded.away_score,
      elapsed = excluded.elapsed,
      kickoff_iso = excluded.kickoff_iso,
      source = excluded.source,
      payload_json = excluded.payload_json,
      updated_at = excluded.updated_at
  `);

  // Deduplicate within the incoming batch first
  const batchByComposite = new Map<string, Match>();
  for (const m of matches) {
    if (!Number.isInteger(m.id) || m.id <= 0) continue;
    if (!m.date || !m.homeTeam?.id || !m.awayTeam?.id) continue;
    const compKey = `${m.date}::${m.leagueId}::${m.homeTeam.id}::${m.awayTeam.id}`;
    const prevInBatch = batchByComposite.get(compKey);
    batchByComposite.set(compKey, mergeMatchPayloads(prevInBatch ?? null, m));
  }

  let savedCount = 0;
  db.exec('BEGIN');
  try {
    for (const m of batchByComposite.values()) {
      const existingById = selectById.get(m.id) as
        | { match_id: number; payload_json: string }
        | undefined;
      const existingByComp = selectByComposite.get(
        m.date,
        m.leagueId,
        m.homeTeam.id,
        m.awayTeam.id,
      ) as { match_id: number; payload_json: string } | undefined;

      if (existingByComp && existingByComp.match_id !== m.id) {
        deleteById.run(existingByComp.match_id);
      }

      let existingParsed: Match | null = null;
      const rawExistingJson = existingById?.payload_json ?? existingByComp?.payload_json;
      if (rawExistingJson) {
        try {
          existingParsed = JSON.parse(rawExistingJson) as Match;
        } catch {
          existingParsed = null;
        }
      }

      const merged = mergeMatchPayloads(existingParsed, m);
      upsertStmt.run(
        merged.id,
        merged.date,
        merged.leagueId,
        merged.leagueName,
        merged.homeTeam.id,
        merged.awayTeam.id,
        merged.statusShort,
        merged.homeScore ?? null,
        merged.awayScore ?? null,
        merged.elapsed ?? null,
        merged.kickoffIso,
        source,
        JSON.stringify(merged),
        nowIso,
      );
      savedCount += 1;
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  return savedCount;
}

function parseMatchRows(rows: Array<{ payload_json: string }>): Match[] {
  const out: Match[] = [];
  for (const row of rows) {
    try {
      out.push(JSON.parse(row.payload_json) as Match);
    } catch {
      // skip corrupt json row
    }
  }
  return out;
}

export function getDbMatchesByDate(date: string, leagueId?: number): Match[] {
  const db = getDb();
  const rows = leagueId
    ? (db
        .prepare(
          'SELECT payload_json FROM matches WHERE date = ? AND league_id = ? ORDER BY kickoff_iso ASC',
        )
        .all(date, leagueId) as Array<{ payload_json: string }>)
    : (db
        .prepare('SELECT payload_json FROM matches WHERE date = ? ORDER BY kickoff_iso ASC')
        .all(date) as Array<{ payload_json: string }>);
  return parseMatchRows(rows);
}

export function getDbLiveMatches(leagueId?: number): Match[] {
  const db = getDb();
  const rows = leagueId
    ? (db
        .prepare(
          "SELECT payload_json FROM matches WHERE status_short IN ('LIVE','1H','HT','2H','ET','P') AND league_id = ? ORDER BY kickoff_iso ASC",
        )
        .all(leagueId) as Array<{ payload_json: string }>)
    : (db
        .prepare(
          "SELECT payload_json FROM matches WHERE status_short IN ('LIVE','1H','HT','2H','ET','P') ORDER BY kickoff_iso ASC",
        )
        .all() as Array<{ payload_json: string }>);
  return parseMatchRows(rows);
}

export function getDbUpcomingMatches(fromDate: string, limit = 80): Match[] {
  const db = getDb();
  const rows = db
    .prepare(
      "SELECT payload_json FROM matches WHERE date >= ? AND status_short IN ('NS','PST') ORDER BY kickoff_iso ASC LIMIT ?",
    )
    .all(fromDate, limit) as Array<{ payload_json: string }>;
  return parseMatchRows(rows);
}

export function getDbMatchById(matchId: number): Match | null {
  const db = getDb();
  const row = db
    .prepare('SELECT payload_json FROM matches WHERE match_id = ?')
    .get(matchId) as { payload_json: string } | undefined;
  if (!row) return null;
  try {
    return JSON.parse(row.payload_json) as Match;
  } catch {
    return null;
  }
}

export function getDbMatchesForLeague(leagueId: number, limit = 60): Match[] {
  const db = getDb();
  const rows = db
    .prepare('SELECT payload_json FROM matches WHERE league_id = ? ORDER BY kickoff_iso DESC LIMIT ?')
    .all(leagueId, limit) as Array<{ payload_json: string }>;
  return parseMatchRows(rows);
}

export function getDbMatchesForTeam(teamId: number, limit = 20): Match[] {
  const db = getDb();
  const rows = db
    .prepare(
      'SELECT payload_json FROM matches WHERE home_team_id = ? OR away_team_id = ? ORDER BY kickoff_iso DESC LIMIT ?',
    )
    .all(teamId, teamId, limit) as Array<{ payload_json: string }>;
  return parseMatchRows(rows);
}

function sortAndRankRows(rows: StandingRow[]): StandingRow[] {
  const sorted = [...rows].sort(
    (a, b) =>
      b.points - a.points ||
      b.goalDiff - a.goalDiff ||
      b.goalsFor - a.goalsFor ||
      a.teamName.localeCompare(b.teamName, 'es'),
  );
  return sorted.map((row, idx) => ({
    ...row,
    rank: idx + 1,
    points: row.win * 3 + row.draw,
    goalDiff: row.goalsFor - row.goalsAgainst,
    form: (row.form || '').slice(-5),
  }));
}

function applyMatchDeltaToRows(rows: StandingRow[], m: Match): { rows: StandingRow[]; applied: boolean } {
  if (m.homeScore === null || m.awayScore === null) {
    return { rows, applied: false };
  }
  const homeIdx = rows.findIndex((r) => r.teamId === m.homeTeam.id);
  const awayIdx = rows.findIndex((r) => r.teamId === m.awayTeam.id);
  if (homeIdx === -1 && awayIdx === -1) {
    return { rows, applied: false };
  }

  const next = rows.map((r) => ({ ...r }));
  const hg = m.homeScore;
  const ag = m.awayScore;
  const homeRes: 'W' | 'D' | 'L' = hg > ag ? 'W' : hg < ag ? 'L' : 'D';
  const awayRes: 'W' | 'D' | 'L' = ag > hg ? 'W' : ag < hg ? 'L' : 'D';

  const updateSide = (row: StandingRow, gf: number, ga: number, res: 'W' | 'D' | 'L') => {
    row.played += 1;
    if (res === 'W') row.win += 1;
    else if (res === 'D') row.draw += 1;
    else row.loss += 1;
    row.goalsFor += gf;
    row.goalsAgainst += ga;
    row.goalDiff = row.goalsFor - row.goalsAgainst;
    row.points = row.win * 3 + row.draw;
    row.form = `${row.form || ''}${res}`.slice(-5);
  };

  if (homeIdx !== -1) updateSide(next[homeIdx], hg, ag, homeRes);
  if (awayIdx !== -1) updateSide(next[awayIdx], ag, hg, awayRes);

  return { rows: sortAndRankRows(next), applied: true };
}

export function reconcileAndPersistLeagueStandings(
  leagueId: number,
  season: number,
  payload: LeagueDetailPayload,
  source: DataSourceMode,
): void {
  if (!payload.league || payload.standings.length === 0) return;
  const db = getDb();
  const nowIso = new Date().toISOString();

  // Record finished DB matches for this league as baseline applied IDs so we never double-count them
  const finishedRows = db
    .prepare(
      "SELECT match_id FROM matches WHERE league_id = ? AND status_short IN ('FT','AET','PEN')",
    )
    .all(leagueId) as Array<{ match_id: number }>;
  const existingSnapshot = db
    .prepare('SELECT applied_match_ids_json FROM standings_snapshots WHERE league_id = ? AND season = ?')
    .get(leagueId, season) as { applied_match_ids_json: string } | undefined;

  const appliedSet = new Set<number>(finishedRows.map((r) => r.match_id));
  if (existingSnapshot?.applied_match_ids_json) {
    try {
      const prevIds = JSON.parse(existingSnapshot.applied_match_ids_json) as number[];
      for (const id of prevIds) appliedSet.add(id);
    } catch {
      // ignore
    }
  }

  db.prepare(`
    INSERT INTO standings_snapshots (
      league_id, season, source, league_json, standings_json, standing_groups_json, applied_match_ids_json, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(league_id, season) DO UPDATE SET
      source = excluded.source,
      league_json = excluded.league_json,
      standings_json = excluded.standings_json,
      standing_groups_json = excluded.standing_groups_json,
      applied_match_ids_json = excluded.applied_match_ids_json,
      updated_at = excluded.updated_at
  `).run(
    leagueId,
    season,
    source,
    JSON.stringify(payload.league),
    JSON.stringify(payload.standings),
    payload.standingGroups ? JSON.stringify(payload.standingGroups) : null,
    JSON.stringify(Array.from(appliedSet)),
    nowIso,
  );
}

export function applyFinishedMatchesToStoredStandings(finishedMatches: Match[]): number[] {
  if (!finishedMatches || finishedMatches.length === 0) return [];
  const db = getDb();
  const updatedLeagueIds = new Set<number>();

  const byLeague = new Map<number, Match[]>();
  for (const m of finishedMatches) {
    if (!['FT', 'AET', 'PEN'].includes(m.statusShort)) continue;
    if (m.homeScore === null || m.awayScore === null) continue;
    const list = byLeague.get(m.leagueId) ?? [];
    list.push(m);
    byLeague.set(m.leagueId, list);
  }

  if (byLeague.size === 0) return [];

  const selectSnaps = db.prepare(
    'SELECT league_id, season, standings_json, standing_groups_json, applied_match_ids_json FROM standings_snapshots WHERE league_id = ? ORDER BY season DESC LIMIT 1',
  );
  const updateSnap = db.prepare(
    'UPDATE standings_snapshots SET standings_json = ?, standing_groups_json = ?, applied_match_ids_json = ?, updated_at = ? WHERE league_id = ? AND season = ?',
  );
  const nowIso = new Date().toISOString();

  for (const [leagueId, leagueMatches] of byLeague.entries()) {
    const snap = selectSnaps.get(leagueId) as
      | {
          league_id: number;
          season: number;
          standings_json: string;
          standing_groups_json: string | null;
          applied_match_ids_json: string;
        }
      | undefined;
    if (!snap) continue;

    let standings: StandingRow[] = [];
    let groups: { groupName: string; rows: StandingRow[] }[] | undefined;
    let appliedIds: Set<number>;
    try {
      standings = JSON.parse(snap.standings_json) as StandingRow[];
      groups = snap.standing_groups_json
        ? (JSON.parse(snap.standing_groups_json) as { groupName: string; rows: StandingRow[] }[])
        : undefined;
      appliedIds = new Set<number>(JSON.parse(snap.applied_match_ids_json) as number[]);
    } catch {
      continue;
    }

    let changed = false;
    for (const m of leagueMatches) {
      if (appliedIds.has(m.id)) continue; // Strict deduplication: never apply same match twice
      const res = applyMatchDeltaToRows(standings, m);
      if (res.applied) {
        standings = res.rows;
        appliedIds.add(m.id);
        changed = true;
      }
      if (groups && groups.length > 0) {
        groups = groups.map((g) => {
          const gRes = applyMatchDeltaToRows(g.rows, m);
          return gRes.applied ? { ...g, rows: gRes.rows } : g;
        });
      }
    }

    if (changed) {
      updateSnap.run(
        JSON.stringify(standings),
        groups ? JSON.stringify(groups) : null,
        JSON.stringify(Array.from(appliedIds)),
        nowIso,
        snap.league_id,
        snap.season,
      );
      updatedLeagueIds.add(leagueId);
    }
  }

  return Array.from(updatedLeagueIds);
}

export function getDbLeagueDetailSnapshot(
  leagueId: number,
  season?: number,
): { payload: LeagueDetailPayload; updatedAt: string } | null {
  const db = getDb();
  const snap = (season
    ? db
        .prepare(
          'SELECT league_json, standings_json, standing_groups_json, updated_at FROM standings_snapshots WHERE league_id = ? AND season = ?',
        )
        .get(leagueId, season)
    : db
        .prepare(
          'SELECT league_json, standings_json, standing_groups_json, updated_at FROM standings_snapshots WHERE league_id = ? ORDER BY season DESC LIMIT 1',
        )
        .get(leagueId)) as
    | {
        league_json: string;
        standings_json: string;
        standing_groups_json: string | null;
        updated_at: string;
      }
    | undefined;

  const leagueMatches = getDbMatchesForLeague(leagueId, 80);
  if (!snap && leagueMatches.length === 0) return null;

  let league: League;
  let standings: StandingRow[] = [];
  let standingGroups: { groupName: string; rows: StandingRow[] }[] | undefined;

  if (snap) {
    try {
      league = JSON.parse(snap.league_json) as League;
      standings = JSON.parse(snap.standings_json) as StandingRow[];
      standingGroups = snap.standing_groups_json
        ? (JSON.parse(snap.standing_groups_json) as { groupName: string; rows: StandingRow[] }[])
        : undefined;
    } catch {
      return null;
    }
  } else {
    const sample = leagueMatches[0];
    league = {
      id: leagueId,
      name: sample.leagueName,
      shortName: sample.leagueName,
      country: sample.leagueCountry,
      countryCode: 'INT',
      category: 'top-leagues',
      season: season ?? new Date().getFullYear(),
      logo: sample.leagueLogo,
      standingsAvailable: false,
      accentColor: '#00a3ff',
    };
  }

  const liveMatches = leagueMatches.filter((m) =>
    ['LIVE', '1H', 'HT', '2H', 'ET', 'P'].includes(m.statusShort),
  );
  const recentMatches = leagueMatches.filter((m) =>
    ['FT', 'AET', 'PEN'].includes(m.statusShort),
  );
  const upcomingMatches = leagueMatches
    .filter((m) => m.statusShort === 'NS' || m.statusShort === 'PST')
    .sort((a, b) => new Date(a.kickoffIso).getTime() - new Date(b.kickoffIso).getTime());

  return {
    payload: {
      league,
      standings,
      standingGroups,
      liveMatches,
      recentMatches,
      upcomingMatches,
      topScorers: [],
      topAssists: [],
    },
    updatedAt: snap?.updated_at ?? new Date().toISOString(),
  };
}

export function loadPersistedSyncState(): {
  totalRuns: number;
  lastSyncAt: string | null;
  source: DataSourceMode;
  lastError: string | null;
} {
  const db = getDb();
  const row = db
    .prepare('SELECT total_runs, last_sync_at, source, last_error FROM sync_state WHERE id = 1')
    .get() as
    | {
        total_runs: number;
        last_sync_at: string | null;
        source: string | null;
        last_error: string | null;
      }
    | undefined;

  const validSource: DataSourceMode =
    row?.source === 'api-football' || row?.source === 'espn' || row?.source === 'database'
      ? row.source
      : 'database';

  return {
    totalRuns: row?.total_runs ?? 0,
    lastSyncAt: row?.last_sync_at ?? null,
    source: validSource,
    lastError: row?.last_error ?? null,
  };
}

export function savePersistedSyncState(patch: {
  totalRuns: number;
  lastSyncAt: string | null;
  source: DataSourceMode;
  lastError: string | null;
}): void {
  const db = getDb();
  db.prepare(
    'UPDATE sync_state SET total_runs = ?, last_sync_at = ?, source = ?, last_error = ? WHERE id = 1',
  ).run(patch.totalRuns, patch.lastSyncAt, patch.source, patch.lastError);
}

export function appendPersistedSyncEvent(entry: RobotEventLog): void {
  const db = getDb();
  db.prepare(
    'INSERT OR REPLACE INTO sync_events (id, timestamp, kind, title, detail, match_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
  ).run(
    entry.id,
    entry.timestamp,
    entry.kind,
    entry.title,
    entry.detail,
    entry.matchId ?? null,
    Date.now(),
  );
  // Keep recent 100 events
  db.exec(`
    DELETE FROM sync_events
    WHERE id NOT IN (SELECT id FROM sync_events ORDER BY created_at DESC LIMIT 100)
  `);
}

export function getPersistedSyncEvents(limit = 30): RobotEventLog[] {
  const db = getDb();
  const rows = db
    .prepare('SELECT id, timestamp, kind, title, detail, match_id FROM sync_events ORDER BY created_at DESC LIMIT ?')
    .all(limit) as Array<{
    id: string;
    timestamp: string;
    kind: string;
    title: string;
    detail: string;
    match_id: number | null;
  }>;

  return rows.map((r) => ({
    id: r.id,
    timestamp: r.timestamp,
    kind: (r.kind === 'goal' || r.kind === 'status' ? r.kind : 'sync') as RobotEventLog['kind'],
    title: r.title,
    detail: r.detail,
    matchId: r.match_id ?? undefined,
  }));
}

export function getDbStatsOverview(): {
  storedMatches: number;
  storedStandings: number;
  lastSavedAt: string | null;
} {
  const db = getDb();
  const mRow = db
    .prepare('SELECT COUNT(*) AS cnt, MAX(updated_at) AS last_at FROM matches')
    .get() as { cnt: number; last_at: string | null };
  const sRow = db
    .prepare('SELECT COUNT(*) AS cnt, MAX(updated_at) AS last_at FROM standings_snapshots')
    .get() as { cnt: number; last_at: string | null };

  const lastSavedAt =
    mRow.last_at && sRow.last_at
      ? mRow.last_at > sRow.last_at
        ? mRow.last_at
        : sRow.last_at
      : mRow.last_at ?? sRow.last_at ?? null;

  return {
    storedMatches: Number(mRow.cnt ?? 0),
    storedStandings: Number(sRow.cnt ?? 0),
    lastSavedAt,
  };
}

export interface EmailVerificationRow {
  email: string;
  fullName: string;
  username: string;
  codeSalt: string;
  codeHash: string;
  expiresAt: number;
  attempts: number;
  maxAttempts: number;
  sendCount: number;
  windowStartedAt: number;
  lastSentAt: number;
  verifiedAt: number | null;
}

export function getEmailVerificationRecord(email: string): EmailVerificationRow | null {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT email, full_name, username, code_salt, code_hash, expires_at,
              attempts, max_attempts, send_count, window_started_at, last_sent_at, verified_at
       FROM email_verifications WHERE email = ?`,
    )
    .get(email) as
    | {
        email: string;
        full_name: string;
        username: string;
        code_salt: string;
        code_hash: string;
        expires_at: number;
        attempts: number;
        max_attempts: number;
        send_count: number;
        window_started_at: number;
        last_sent_at: number;
        verified_at: number | null;
      }
    | undefined;
  if (!row) return null;
  return {
    email: row.email,
    fullName: row.full_name,
    username: row.username,
    codeSalt: row.code_salt,
    codeHash: row.code_hash,
    expiresAt: Number(row.expires_at),
    attempts: Number(row.attempts),
    maxAttempts: Number(row.max_attempts),
    sendCount: Number(row.send_count),
    windowStartedAt: Number(row.window_started_at),
    lastSentAt: Number(row.last_sent_at),
    verifiedAt: row.verified_at !== null ? Number(row.verified_at) : null,
  };
}

export function upsertEmailVerificationRecord(record: EmailVerificationRow): void {
  const db = getDb();
  db.prepare(`
    INSERT INTO email_verifications (
      email, full_name, username, code_salt, code_hash, expires_at,
      attempts, max_attempts, send_count, window_started_at, last_sent_at, verified_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(email) DO UPDATE SET
      full_name = excluded.full_name,
      username = excluded.username,
      code_salt = excluded.code_salt,
      code_hash = excluded.code_hash,
      expires_at = excluded.expires_at,
      attempts = excluded.attempts,
      max_attempts = excluded.max_attempts,
      send_count = excluded.send_count,
      window_started_at = excluded.window_started_at,
      last_sent_at = excluded.last_sent_at,
      verified_at = excluded.verified_at
  `).run(
    record.email,
    record.fullName,
    record.username,
    record.codeSalt,
    record.codeHash,
    record.expiresAt,
    record.attempts,
    record.maxAttempts,
    record.sendCount,
    record.windowStartedAt,
    record.lastSentAt,
    record.verifiedAt,
  );
}

export function incrementEmailVerificationAttempt(email: string): number {
  const db = getDb();
  db.prepare('UPDATE email_verifications SET attempts = attempts + 1 WHERE email = ?').run(email);
  const row = db
    .prepare('SELECT attempts FROM email_verifications WHERE email = ?')
    .get(email) as { attempts: number } | undefined;
  return Number(row?.attempts ?? 0);
}

export function markEmailVerificationVerified(email: string, verifiedAt: number): void {
  const db = getDb();
  db.prepare('UPDATE email_verifications SET verified_at = ? WHERE email = ?').run(verifiedAt, email);
}

export function deleteEmailVerificationRecord(email: string): void {
  const db = getDb();
  db.prepare('DELETE FROM email_verifications WHERE email = ?').run(email);
}
