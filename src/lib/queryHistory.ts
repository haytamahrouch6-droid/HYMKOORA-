export type QueryHistoryKind = 'match' | 'team' | 'player' | 'league' | 'search';

export interface QueryHistoryEntry {
  id: string;
  type: QueryHistoryKind;
  title: string;
  subtitle: string;
  url: string;
  timestamp: string;
}

const STORAGE_PREFIX = 'hymkoora_query_history_v1_';
const MAX_HISTORY_ENTRIES = 50;

function getStorageKey(uid?: string | null): string {
  return `${STORAGE_PREFIX}${uid || 'guest'}`;
}

export function getQueryHistory(uid?: string | null): QueryHistoryEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(getStorageKey(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is QueryHistoryEntry =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as QueryHistoryEntry).id === 'string' &&
        typeof (item as QueryHistoryEntry).title === 'string' &&
        typeof (item as QueryHistoryEntry).url === 'string',
    );
  } catch {
    return [];
  }
}

export function recordQueryHistory(
  uid: string | null | undefined,
  entry: Omit<QueryHistoryEntry, 'id' | 'timestamp'>,
): void {
  if (typeof window === 'undefined' || !entry.title.trim() || !entry.url.trim()) return;
  try {
    const current = getQueryHistory(uid);
    const deduped = current.filter(
      (item) => !(item.url === entry.url && item.type === entry.type),
    );
    const nextItem: QueryHistoryEntry = {
      id: `qh_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      type: entry.type,
      title: entry.title.trim().slice(0, 120),
      subtitle: entry.subtitle.trim().slice(0, 140),
      url: entry.url.trim(),
      timestamp: new Date().toISOString(),
    };
    const updated = [nextItem, ...deduped].slice(0, MAX_HISTORY_ENTRIES);
    localStorage.setItem(getStorageKey(uid), JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent('hymkoora:history-updated'));
  } catch {
    // ignore storage quota errors
  }
}

export function clearQueryHistory(uid?: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(getStorageKey(uid));
    window.dispatchEvent(new CustomEvent('hymkoora:history-updated'));
  } catch {
    // ignore
  }
}
