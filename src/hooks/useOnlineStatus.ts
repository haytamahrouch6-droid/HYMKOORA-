import { useCallback, useEffect, useState } from 'react';
import {
  OFFLINE_EVENT_NAME,
  getOfflineMeta,
  refreshOfflineMetaCount,
  setManualOfflineMode,
  type OfflineMeta,
} from '../lib/offlineCache';

export interface OfflineModeState {
  isNetworkOnline: boolean;
  manualOffline: boolean;
  isOffline: boolean;
  lastSyncAt: string | null;
  cachedCount: number;
  setManualOffline: (enabled: boolean) => void;
  refreshMeta: () => Promise<void>;
}

export function useOfflineMode(): OfflineModeState {
  const [isNetworkOnline, setIsNetworkOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [meta, setMeta] = useState<OfflineMeta>(() => getOfflineMeta());

  const syncMetaFromStorage = useCallback(() => {
    setMeta(getOfflineMeta());
  }, []);

  const refreshMeta = useCallback(async () => {
    const next = await refreshOfflineMetaCount();
    setMeta(next);
  }, []);

  useEffect(() => {
    const handleOnline = () => setIsNetworkOnline(true);
    const handleOffline = () => setIsNetworkOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener(OFFLINE_EVENT_NAME, syncMetaFromStorage);
    window.addEventListener('storage', syncMetaFromStorage);

    void refreshMeta();

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener(OFFLINE_EVENT_NAME, syncMetaFromStorage);
      window.removeEventListener('storage', syncMetaFromStorage);
    };
  }, [syncMetaFromStorage, refreshMeta]);

  const setManualOffline = useCallback((enabled: boolean) => {
    setManualOfflineMode(enabled);
    setMeta(getOfflineMeta());
  }, []);

  return {
    isNetworkOnline,
    manualOffline: meta.manualOffline,
    isOffline: !isNetworkOnline || meta.manualOffline,
    lastSyncAt: meta.lastSyncAt,
    cachedCount: meta.cachedCount,
    setManualOffline,
    refreshMeta,
  };
}

export function useOnlineStatus(): boolean {
  const { isOffline } = useOfflineMode();
  return !isOffline;
}
