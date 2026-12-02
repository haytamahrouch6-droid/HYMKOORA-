import { initializeApp } from 'firebase/app';
import {
  FacebookAuthProvider,
  GoogleAuthProvider,
  getAuth,
} from 'firebase/auth';
import {
  disableNetwork,
  doc,
  enableNetwork,
  getDoc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Firestore,
} from 'firebase/firestore';
import {
  getMessaging,
  getToken,
  isSupported as isMessagingSupported,
  onMessage,
  type MessagePayload,
} from 'firebase/messaging';
import firebaseConfig from '../../firebase-applet-config.json';
import { OFFLINE_EVENT_NAME, isManualOfflineMode } from './offlineCache';

const app = initializeApp(firebaseConfig);

function createFirestoreInstance(): Firestore {
  try {
    return initializeFirestore(
      app,
      typeof window !== 'undefined'
        ? {
            experimentalAutoDetectLongPolling: true,
            experimentalLongPollingOptions: {
              timeoutSeconds: 15,
            },
          }
        : {},
      firebaseConfig.firestoreDatabaseId,
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}

export const db = createFirestoreInstance();
export const auth = getAuth(app);

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const facebookProvider = new FacebookAuthProvider();
facebookProvider.addScope('email');
facebookProvider.addScope('public_profile');

export const FIREBASE_AUTH_CALLBACK_URL = `https://${firebaseConfig.authDomain}/__/auth/handler`;
export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function isClientNetworkOffline(): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return true;
  }
  return isManualOfflineMode();
}

export function isFirestoreOfflineError(error: unknown): boolean {
  if (isClientNetworkOffline()) {
    return true;
  }
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code).toLowerCase()
      : '';
  if (code === 'unavailable') return true;
  const msg = (error instanceof Error ? error.message : String(error)).toLowerCase();
  return (
    msg.includes('the client is offline') ||
    msg.includes('could not reach cloud firestore backend') ||
    msg.includes("backend didn't respond") ||
    msg.includes('network error') ||
    msg.includes('network-request-failed')
  );
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function getFcmTokenIfConfigured(
  swRegistration?: ServiceWorkerRegistration,
  fallbackVapidKey?: string,
): Promise<string | null> {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return null;
  if (isClientNetworkOffline()) return null;
  const vapidKey =
    (import.meta.env.VITE_FIREBASE_VAPID_KEY as string | undefined)?.trim() ||
    fallbackVapidKey?.trim() ||
    '';
  if (!vapidKey) return null;

  try {
    const supported = await isMessagingSupported();
    if (!supported) return null;
    const messaging = getMessaging(app);
    const registration =
      swRegistration ??
      (await navigator.serviceWorker.getRegistration('/')) ??
      (await navigator.serviceWorker.ready);
    const token = await getToken(messaging, {
      vapidKey,
      serviceWorkerRegistration: registration,
    });
    return token || null;
  } catch {
    return null;
  }
}

export async function subscribeForegroundFcmMessages(
  handler: (payload: MessagePayload) => void,
): Promise<() => void> {
  if (typeof window === 'undefined') return () => {};
  try {
    const supported = await isMessagingSupported();
    if (!supported) return () => {};
    const messaging = getMessaging(app);
    return onMessage(messaging, handler);
  } catch {
    return () => {};
  }
}

export async function syncPushDeviceToFirestore(params: {
  uid: string;
  deviceId: string;
  platform: 'android' | 'ios' | 'desktop' | 'other';
  enabled: boolean;
  fcmToken?: string | null;
  endpoint?: string | null;
}): Promise<void> {
  if (isClientNetworkOffline()) return;
  const cleanDeviceId = params.deviceId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  if (!cleanDeviceId) return;
  const path = `users/${params.uid}/pushDevices/${cleanDeviceId}`;
  const ref = doc(db, 'users', params.uid, 'pushDevices', cleanDeviceId);

  try {
    const existingSnap = await getDoc(ref);
    const payload = {
      platform: params.platform,
      ...(params.fcmToken ? { fcmToken: params.fcmToken.slice(0, 512) } : {}),
      ...(params.endpoint ? { endpoint: params.endpoint.slice(0, 1024) } : {}),
      enabled: Boolean(params.enabled),
      updatedAt: serverTimestamp(),
    };

    if (existingSnap.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, {
        deviceId: cleanDeviceId,
        uid: params.uid,
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
  } catch (err) {
    if (isFirestoreOfflineError(err)) return;
    try {
      handleFirestoreError(err, OperationType.WRITE, path);
    } catch {
      // Do not break client notifications if Firestore write is transiently unavailable
    }
  }
}

async function probeFirestoreRestEndpoint(): Promise<'reachable' | 'misconfigured' | 'network_unreachable'> {
  if (isClientNetworkOffline()) return 'network_unreachable';
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 5000);
  try {
    const databaseId = firebaseConfig.firestoreDatabaseId || '(default)';
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(firebaseConfig.projectId)}/databases/${encodeURIComponent(databaseId)}/documents/test/connection?key=${encodeURIComponent(firebaseConfig.apiKey)}`;
    const res = await fetch(url, { method: 'GET', signal: controller.signal });
    // 200 (readable) or 403 (security rules deny test/connection) confirms backend & database exist
    if (res.status === 200 || res.status === 403) {
      return 'reachable';
    }
    // 400/404 indicates invalid projectId, databaseId, or API key configuration
    if (res.status === 400 || res.status === 404) {
      return 'misconfigured';
    }
    return 'reachable';
  } catch {
    return 'network_unreachable';
  } finally {
    clearTimeout(timeoutId);
  }
}

let appliedNetworkEnabled = true;
let networkSyncChain: Promise<void> = Promise.resolve();

function enqueueNetworkSync(targetEnabled: boolean): Promise<void> {
  networkSyncChain = networkSyncChain.then(async () => {
    if (appliedNetworkEnabled === targetEnabled) return;
    appliedNetworkEnabled = targetEnabled;
    try {
      if (targetEnabled) {
        await enableNetwork(db);
      } else {
        await disableNetwork(db);
      }
    } catch {
      // Ignore transient network toggle errors
    }
  });
  return networkSyncChain;
}

function syncFirestoreNetworkState(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  return enqueueNetworkSync(!isClientNetworkOffline());
}

let connectionTested = false;

async function testConnection(): Promise<void> {
  if (typeof window === 'undefined' || connectionTested) return;
  await syncFirestoreNetworkState();
  if (isClientNetworkOffline()) {
    const onRecover = () => {
      if (!isClientNetworkOffline()) {
        window.removeEventListener('online', onRecover);
        window.removeEventListener(OFFLINE_EVENT_NAME, onRecover);
        void syncFirestoreNetworkState().finally(() => {
          void testConnection();
        });
      }
    };
    window.addEventListener('online', onRecover);
    window.addEventListener(OFFLINE_EVENT_NAME, onRecover);
    return;
  }

  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    connectionTested = true;
  } catch (error) {
    if (isFirestoreOfflineError(error)) {
      const restStatus = await probeFirestoreRestEndpoint();
      if (restStatus === 'misconfigured') {
        connectionTested = true;
        console.error('Por favor revisa tu configuración de Firebase (cliente sin conexión).');
        return;
      }

      if (restStatus === 'network_unreachable') {
        // Device has no Internet connection right now; retry automatically when online
        const retryWhenOnline = () => {
          if (!isClientNetworkOffline()) {
            window.removeEventListener('online', retryWhenOnline);
            window.removeEventListener(OFFLINE_EVENT_NAME, retryWhenOnline);
            void syncFirestoreNetworkState().finally(() => {
              void testConnection();
            });
          }
        };
        window.addEventListener('online', retryWhenOnline);
        window.addEventListener(OFFLINE_EVENT_NAME, retryWhenOnline);
        return;
      }

      // REST confirmed project & database exist; retry WebChannel once after brief warmup
      await new Promise((resolve) => setTimeout(resolve, 1500));
      if (isClientNetworkOffline()) return;
      try {
        await getDocFromServer(doc(db, 'test', 'connection'));
        connectionTested = true;
      } catch (retryError) {
        if (!isFirestoreOfflineError(retryError)) {
          connectionTested = true;
        }
      }
    } else {
      // e.g. permission-denied on test/connection confirms live server round-trip succeeded
      connectionTested = true;
    }
  }
}

if (typeof window !== 'undefined') {
  if (isClientNetworkOffline()) {
    void syncFirestoreNetworkState();
  }
  window.addEventListener('online', () => {
    void syncFirestoreNetworkState();
  });
  window.addEventListener('offline', () => {
    void syncFirestoreNetworkState();
  });
  window.addEventListener(OFFLINE_EVENT_NAME, () => {
    void syncFirestoreNetworkState();
  });
  void testConnection();
}

