const DB_NAME = 'hymkoora_offline_db';
const DB_VERSION = 1;
const STORE_NAME = 'api_responses';
const LS_PREFIX = 'hymkoora_offline_v1:';
const META_STORAGE_KEY = 'hymkoora_offline_meta_v1';
const MANUAL_OFFLINE_KEY = 'hymkoora_manual_offline_v1';
const MAX_IDB_ENTRIES = 180;

export const OFFLINE_EVENT_NAME = 'hymkoora:offline-state';

export interface OfflineEntry<T = unknown> {
  url: string;
  data: T;
  savedAt: string;
  updatedTs: number;
}

export interface OfflineMeta {
  manualOffline: boolean;
  lastSyncAt: string | null;
  cachedCount: number;
}

function emitOfflineStateChange(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(OFFLINE_EVENT_NAME));
}

function openOfflineDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: 'url' });
          store.createIndex('updatedTs', 'updatedTs', { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function readMetaRaw(): OfflineMeta {
  let manualOffline = false;
  let lastSyncAt: string | null = null;
  let cachedCount = 0;
  try {
    manualOffline = localStorage.getItem(MANUAL_OFFLINE_KEY) === '1';
    const raw = localStorage.getItem(META_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<OfflineMeta>;
      if (typeof parsed.lastSyncAt === 'string') lastSyncAt = parsed.lastSyncAt;
      if (typeof parsed.cachedCount === 'number') cachedCount = parsed.cachedCount;
    }
  } catch {
    // ignore storage read errors
  }
  return { manualOffline, lastSyncAt, cachedCount };
}

function writeMetaRaw(patch: Partial<OfflineMeta>): void {
  try {
    const current = readMetaRaw();
    const next: OfflineMeta = {
      manualOffline:
        typeof patch.manualOffline === 'boolean' ? patch.manualOffline : current.manualOffline,
      lastSyncAt: patch.lastSyncAt !== undefined ? patch.lastSyncAt : current.lastSyncAt,
      cachedCount: typeof patch.cachedCount === 'number' ? patch.cachedCount : current.cachedCount,
    };
    if (typeof patch.manualOffline === 'boolean') {
      localStorage.setItem(MANUAL_OFFLINE_KEY, next.manualOffline ? '1' : '0');
    }
    localStorage.setItem(
      META_STORAGE_KEY,
      JSON.stringify({
        lastSyncAt: next.lastSyncAt,
        cachedCount: next.cachedCount,
      }),
    );
  } catch {
    // ignore storage write errors
  }
  emitOfflineStateChange();
}

export function getOfflineMeta(): OfflineMeta {
  return readMetaRaw();
}

export function isManualOfflineMode(): boolean {
  try {
    return localStorage.getItem(MANUAL_OFFLINE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setManualOfflineMode(enabled: boolean): void {
  writeMetaRaw({ manualOffline: enabled });
}

function saveToLocalStorageFallback<T>(url: string, entry: OfflineEntry<T>): void {
  try {
    const key = `${LS_PREFIX}${url}`;
    const serialized = JSON.stringify(entry);
    // Avoid blowing out 5MB localStorage with very large directory dumps
    if (serialized.length > 350_000) return;
    localStorage.setItem(key, serialized);
  } catch {
    // Evict oldest offline localStorage keys if quota exceeded
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(LS_PREFIX)) {
          keysToRemove.push(k);
        }
      }
      for (const k of keysToRemove.slice(0, Math.ceil(keysToRemove.length / 2))) {
        localStorage.removeItem(k);
      }
      localStorage.setItem(`${LS_PREFIX}${url}`, JSON.stringify(entry));
    } catch {
      // ignore if still full
    }
  }
}

function readFromLocalStorageFallback<T>(url: string): OfflineEntry<T> | null {
  try {
    const raw = localStorage.getItem(`${LS_PREFIX}${url}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as OfflineEntry<T> | T;
    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      'data' in parsed &&
      'savedAt' in parsed
    ) {
      return parsed as OfflineEntry<T>;
    }
    return {
      url,
      data: parsed as T,
      savedAt: new Date().toISOString(),
      updatedTs: Date.now(),
    };
  } catch {
    return null;
  }
}

async function pruneOldEntries(db: IDBDatabase): Promise<number> {
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const countReq = store.count();
      countReq.onsuccess = () => {
        const total = countReq.result;
        if (total <= MAX_IDB_ENTRIES) {
          resolve(total);
          return;
        }
        const toDelete = total - MAX_IDB_ENTRIES;
        let deleted = 0;
        const idx = store.index('updatedTs');
        const cursorReq = idx.openCursor();
        cursorReq.onsuccess = () => {
          const cursor = cursorReq.result;
          if (cursor && deleted < toDelete) {
            cursor.delete();
            deleted++;
            cursor.continue();
          } else {
            resolve(Math.max(0, total - deleted));
          }
        };
        cursorReq.onerror = () => resolve(total);
      };
      countReq.onerror = () => resolve(0);
    } catch {
      resolve(0);
    }
  });
}

export async function saveOfflineResponse<T>(url: string, data: T): Promise<void> {
  const now = new Date();
  const entry: OfflineEntry<T> = {
    url,
    data,
    savedAt: now.toISOString(),
    updatedTs: now.getTime(),
  };

  saveToLocalStorageFallback(url, entry);

  const db = await openOfflineDb();
  if (!db) {
    writeMetaRaw({ lastSyncAt: entry.savedAt });
    return;
  }

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(entry);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });

  const total = await pruneOldEntries(db);
  db.close();
  writeMetaRaw({
    lastSyncAt: entry.savedAt,
    cachedCount: total > 0 ? total : readMetaRaw().cachedCount + 1,
  });
}

export async function loadOfflineResponse<T>(url: string): Promise<OfflineEntry<T> | null> {
  const db = await openOfflineDb();
  if (db) {
    const entry = await new Promise<OfflineEntry<T> | null>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(url);
        req.onsuccess = () => resolve((req.result as OfflineEntry<T> | undefined) ?? null);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
    db.close();
    if (entry) return entry;
  }

  return readFromLocalStorageFallback<T>(url);
}

export async function clearOfflineResponses(): Promise<void> {
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(LS_PREFIX)) keysToRemove.push(k);
    }
    for (const k of keysToRemove) localStorage.removeItem(k);
  } catch {
    // ignore
  }

  const db = await openOfflineDb();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
    db.close();
  }

  writeMetaRaw({ lastSyncAt: null, cachedCount: 0 });
}

export async function refreshOfflineMetaCount(): Promise<OfflineMeta> {
  const db = await openOfflineDb();
  if (db) {
    const count = await new Promise<number>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).count();
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(0);
      } catch {
        resolve(0);
      }
    });
    db.close();
    writeMetaRaw({ cachedCount: count });
  }
  return readMetaRaw();
}
