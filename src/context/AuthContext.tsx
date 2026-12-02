import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  deleteUser,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  FIREBASE_AUTH_CALLBACK_URL,
  FIREBASE_PROJECT_ID,
  OperationType,
  auth,
  db,
  facebookProvider,
  googleProvider,
  handleFirestoreError,
  isClientNetworkOffline,
  isFirestoreOfflineError,
} from '../lib/firebase';
import { generatePinSalt, hashPin, isValidPinFormat } from '../lib/pinCrypto';

export type AuthModalMode = 'login' | 'register' | 'reset' | 'pin';

export const PRIMARY_ADMIN_EMAIL = 'haytam.ahrouch6@gmail.com';

export interface RegisterWithEmailInput {
  fullName: string;
  username: string;
  email: string;
  password: string;
  emailVerifiedCode?: boolean;
  rememberMe?: boolean;
}

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  busy: boolean;
  authError: string | null;
  userDocData: Record<string, unknown> | null;
  userDocLoaded: boolean;
  providerGuide: {
    provider: 'facebook' | 'password' | 'google';
    callbackUrl: string;
    projectId: string;
  } | null;
  authModalOpen: boolean;
  authModalMode: AuthModalMode;
  pinEnabled: boolean;
  pinLocked: boolean;
  openAuthModal: (mode?: AuthModalMode) => void;
  closeAuthModal: () => void;
  setAuthModalMode: (mode: AuthModalMode) => void;
  clearAuthError: () => void;
  signInWithGoogle: () => Promise<boolean>;
  signInWithFacebook: () => Promise<boolean>;
  loginWithEmail: (email: string, password: string, rememberMe?: boolean) => Promise<boolean>;
  registerWithEmail: (
    nameOrInput: string | RegisterWithEmailInput,
    email?: string,
    password?: string,
  ) => Promise<boolean>;
  resetPassword: (email: string) => Promise<{ ok: boolean; error?: string }>;
  setupPin: (pin: string) => Promise<boolean>;
  verifyPin: (pin: string) => Promise<boolean>;
  disablePin: () => Promise<boolean>;
  lockWithPin: () => void;
  updateUserProfile: (patch: {
    displayName?: string;
    fullName?: string;
    username?: string;
    photoURL?: string | null;
  }) => Promise<boolean>;
  signOutUser: () => Promise<void>;
  signOutAllSessions: () => Promise<void>;
  deleteUserAccount: () => Promise<{ ok: boolean; error?: string }>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const LOCAL_FAVORITES_KEY = 'hymkoora_favorites_v2';

function readLocalFavoritesSeed(): {
  favoriteMatchIds: number[];
  favoriteTeamIds: number[];
  favoriteLeagueIds: number[];
} {
  try {
    const raw = localStorage.getItem(LOCAL_FAVORITES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as {
        favoriteMatchIds?: unknown;
        favoriteTeamIds?: unknown;
        favoriteLeagueIds?: unknown;
      };
      const cleanInts = (arr: unknown, max: number): number[] =>
        Array.isArray(arr)
          ? arr
              .filter((v): v is number => typeof v === 'number' && Number.isInteger(v) && v > 0)
              .slice(0, max)
          : [];
      return {
        favoriteMatchIds: cleanInts(parsed.favoriteMatchIds, 150),
        favoriteTeamIds: cleanInts(parsed.favoriteTeamIds, 150),
        favoriteLeagueIds: cleanInts(parsed.favoriteLeagueIds, 100),
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    favoriteMatchIds: [],
    favoriteTeamIds: [86, 83, 364],
    favoriteLeagueIds: [140, 39, 2],
  };
}

function resolveProviderId(user: User): 'google.com' | 'facebook.com' | 'password' | 'other' {
  const pid = user.providerData?.[0]?.providerId;
  if (pid === 'google.com' || pid === 'facebook.com' || pid === 'password') {
    return pid;
  }
  return 'other';
}

function normalizeSafePhotoUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim().slice(0, 500);
  if (!trimmed) return undefined;
  if (/^https:\/\//i.test(trimmed) || trimmed.startsWith('/')) {
    return trimmed;
  }
  return undefined;
}

function normalizeCleanUsername(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const cleaned = raw.trim().replace(/^@+/, '').slice(0, 30);
  return /^[a-zA-Z0-9._-]{3,30}$/.test(cleaned) ? cleaned : undefined;
}

interface PendingRegistrationMetadata {
  fullName?: string;
  username?: string;
  emailVerifiedCode?: boolean;
}

const pendingRegistrationMetaByEmail = new Map<string, PendingRegistrationMetadata>();

function buildSanitizedProfilePayload(user: User) {
  const pendingMeta = user.email
    ? pendingRegistrationMetaByEmail.get(user.email.trim().toLowerCase())
    : undefined;
  const safeName =
    (
      pendingMeta?.fullName ||
      user.displayName ||
      pendingMeta?.username ||
      user.email?.split('@')[0] ||
      'Aficionado HYMKOORA'
    )
      .trim()
      .slice(0, 100) || 'Aficionado HYMKOORA';
  const safeEmail = user.email ? user.email.trim().slice(0, 180) : undefined;
  const safePhoto = normalizeSafePhotoUrl(user.photoURL);
  const safeUsername = normalizeCleanUsername(pendingMeta?.username);

  return {
    uid: user.uid.slice(0, 128),
    displayName: safeName,
    ...(pendingMeta?.fullName ? { fullName: pendingMeta.fullName.trim().slice(0, 100) } : {}),
    ...(safeUsername ? { username: safeUsername } : {}),
    ...(safeEmail ? { email: safeEmail } : {}),
    ...(pendingMeta?.emailVerifiedCode ? { emailVerifiedCode: true } : {}),
    ...(safePhoto ? { photoURL: safePhoto } : {}),
    provider: resolveProviderId(user),
  };
}

const inFlightProfileSyncs = new Map<string, Promise<boolean>>();
const syncedProfileUids = new Set<string>();

async function runEnsureUserProfileDocument(user: User): Promise<boolean> {
  if (isClientNetworkOffline()) {
    return false;
  }
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const profile = buildSanitizedProfilePayload(user);

  let snap;
  try {
    snap = await getDoc(ref);
  } catch (err) {
    if (isFirestoreOfflineError(err)) {
      return false;
    }
    handleFirestoreError(err, OperationType.GET, path);
  }

  if (!snap.exists()) {
    const seed = readLocalFavoritesSeed();
    try {
      await setDoc(ref, {
        ...profile,
        favoriteMatchIds: seed.favoriteMatchIds,
        favoriteTeamIds: seed.favoriteTeamIds,
        favoriteLeagueIds: seed.favoriteLeagueIds,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      if (isFirestoreOfflineError(err)) {
        return false;
      }
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  } else {
    try {
      await updateDoc(ref, {
        displayName: profile.displayName,
        ...(profile.fullName ? { fullName: profile.fullName } : {}),
        ...(profile.username ? { username: profile.username } : {}),
        ...(profile.email ? { email: profile.email } : {}),
        ...(profile.emailVerifiedCode ? { emailVerifiedCode: true } : {}),
        ...(profile.photoURL ? { photoURL: profile.photoURL } : {}),
        provider: profile.provider,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      if (isFirestoreOfflineError(err)) {
        return false;
      }
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }
  if (user.email) {
    pendingRegistrationMetaByEmail.delete(user.email.trim().toLowerCase());
  }
  syncedProfileUids.add(user.uid);
  return true;
}

function ensureUserProfileDocument(user: User, force = false): Promise<boolean> {
  if (!force && syncedProfileUids.has(user.uid)) {
    return Promise.resolve(true);
  }
  const existing = inFlightProfileSyncs.get(user.uid);
  if (existing) {
    return existing;
  }
  const promise = runEnsureUserProfileDocument(user).finally(() => {
    inFlightProfileSyncs.delete(user.uid);
  });
  inFlightProfileSyncs.set(user.uid, promise);
  return promise;
}

function mapFirebaseAuthError(
  err: unknown,
  attemptedProvider: 'google' | 'facebook' | 'password',
): {
  message: string;
  needsSetupGuide: boolean;
} {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';

  switch (code) {
    case 'auth/popup-closed-by-user':
      return {
        message: 'Se cerró la ventana antes de completar el inicio de sesión.',
        needsSetupGuide: false,
      };
    case 'auth/popup-blocked':
      return {
        message: 'El navegador bloqueó la ventana emergente. Permite popups para HYMKOORA e inténtalo de nuevo.',
        needsSetupGuide: false,
      };
    case 'auth/cancelled-popup-request':
      return {
        message: 'Ya hay una ventana de acceso abierta. Complétala para continuar.',
        needsSetupGuide: false,
      };
    case 'auth/account-exists-with-different-credential':
      return {
        message: 'Ya existe una cuenta registrada con ese correo usando otro método (por ejemplo Google). Inicia sesión con ese método primero.',
        needsSetupGuide: false,
      };
    case 'auth/operation-not-allowed':
    case 'auth/configuration-not-found':
      return {
        message:
          attemptedProvider === 'facebook'
            ? 'El acceso con Facebook aún no está habilitado en tu proyecto Firebase Console. Actívalo siguiendo los 2 pasos indicados abajo o entra ahora con Google.'
            : attemptedProvider === 'password'
              ? 'El acceso con correo y contraseña aún no está habilitado en Firebase Console. Actívalo abajo o entra directamente con Google.'
              : 'Este método de acceso no está habilitado todavía en Firebase Console.',
        needsSetupGuide: true,
      };
    case 'auth/unauthorized-domain':
      return {
        message: 'Este dominio todavía no está autorizado en Firebase Authentication > Settings > Authorized domains.',
        needsSetupGuide: true,
      };
    case 'auth/invalid-email':
      return { message: 'Introduce un correo electrónico válido.', needsSetupGuide: false };
    case 'auth/email-already-in-use':
      return {
        message: 'Ese correo ya está registrado. Cambia a "Iniciar sesión" o entra con Google.',
        needsSetupGuide: false,
      };
    case 'auth/weak-password':
      return {
        message: 'La contraseña debe tener al menos 6 caracteres.',
        needsSetupGuide: false,
      };
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return {
        message: 'Correo o contraseña incorrectos, o cuenta aún no creada. Si es tu primera vez con este correo, pulsa «Regístrate» arriba.',
        needsSetupGuide: false,
      };
    case 'auth/too-many-requests':
      return {
        message: 'Demasiados intentos seguidos. Espera unos segundos e inténtalo otra vez.',
        needsSetupGuide: false,
      };
    default:
      return {
        message:
          err instanceof Error
            ? `No se pudo iniciar sesión: ${err.message}`
            : 'No se pudo completar el acceso.',
        needsSetupGuide: false,
      };
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [providerGuide, setProviderGuide] = useState<AuthContextValue['providerGuide']>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>('login');
  const [pinEnabled, setPinEnabled] = useState(false);
  const [pinHash, setPinHash] = useState<string | null>(null);
  const [pinSalt, setPinSalt] = useState<string | null>(null);
  const [pinLocked, setPinLocked] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [profileReadyUid, setProfileReadyUid] = useState<string | null>(null);
  const [userDocData, setUserDocData] = useState<Record<string, unknown> | null>(null);
  const [userDocLoaded, setUserDocLoaded] = useState(false);

  const markPinUnlockedInSession = useCallback((uid: string) => {
    try {
      sessionStorage.setItem(`hymkoora_pin_unlocked_${uid}`, '1');
    } catch {
      // ignore storage errors
    }
    setPinLocked(false);
  }, []);

  useEffect(() => {
    let removeOnlineRetry: (() => void) | null = null;
    let active = true;
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      if (removeOnlineRetry) {
        removeOnlineRetry();
        removeOnlineRetry = null;
      }
      setUser(firebaseUser);
      setAuthReady(true);
      if (firebaseUser) {
        setUserDocLoaded(false);
        void ensureUserProfileDocument(firebaseUser)
          .then((synced) => {
            if (!active) return;
            setProfileReadyUid(firebaseUser.uid);
            if (!synced && typeof window !== 'undefined') {
              const retrySync = () => {
                window.removeEventListener('online', retrySync);
                removeOnlineRetry = null;
                void ensureUserProfileDocument(firebaseUser, true)
                  .then(() => {
                    if (active) setProfileReadyUid(firebaseUser.uid);
                  })
                  .catch(() => {});
              };
              window.addEventListener('online', retrySync, { once: true });
              removeOnlineRetry = () => window.removeEventListener('online', retrySync);
            }
          })
          .catch((err) => {
            if (active) setProfileReadyUid(firebaseUser.uid);
            console.error('Error sincronizando perfil de usuario:', err);
          });
        const isPrimaryAdmin =
          Boolean(firebaseUser.emailVerified) &&
          firebaseUser.email?.toLowerCase() === PRIMARY_ADMIN_EMAIL;
        if (isPrimaryAdmin) {
          setIsAdmin(true);
        } else if (firebaseUser.emailVerified) {
          getDoc(doc(db, 'admins', firebaseUser.uid))
            .then((snap) => setIsAdmin(snap.exists()))
            .catch(() => setIsAdmin(false));
        } else {
          setIsAdmin(false);
        }
      } else {
        syncedProfileUids.clear();
        setProfileReadyUid(null);
        setUserDocData(null);
        setUserDocLoaded(false);
        setPinEnabled(false);
        setPinHash(null);
        setPinSalt(null);
        setPinLocked(false);
        setIsAdmin(false);
      }
    });
    return () => {
      active = false;
      if (removeOnlineRetry) removeOnlineRetry();
      unsub();
    };
  }, []);

  const currentUid = user?.uid ?? null;

  // Single authoritative Firestore listener on users/{uid} (only after profile sync settles)
  useEffect(() => {
    if (!authReady || !currentUid || profileReadyUid !== currentUid || isClientNetworkOffline()) {
      return;
    }
    const userPath = `users/${currentUid}`;
    const ref = doc(db, 'users', currentUid);

    const unsub = onSnapshot(
      ref,
      (snap) => {
        if (!snap.exists()) {
          setUserDocData(null);
          setUserDocLoaded(true);
          return;
        }
        const rawData = snap.data() as Record<string, unknown>;
        setUserDocData(rawData);
        setUserDocLoaded(true);

        const data = rawData as {
          pinEnabled?: boolean;
          pinHash?: string;
          pinSalt?: string;
        };
        const enabled = Boolean(data.pinEnabled && data.pinHash && data.pinSalt);
        setPinEnabled(enabled);
        setPinHash(enabled && data.pinHash ? data.pinHash : null);
        setPinSalt(enabled && data.pinSalt ? data.pinSalt : null);

        if (enabled) {
          let unlocked = false;
          try {
            unlocked = sessionStorage.getItem(`hymkoora_pin_unlocked_${currentUid}`) === '1';
          } catch {
            unlocked = false;
          }
          setPinLocked(!unlocked);
        } else {
          setPinLocked(false);
        }
      },
      (err) => {
        if (isFirestoreOfflineError(err)) return;
        try {
          handleFirestoreError(err, OperationType.GET, userPath);
        } catch {
          setAuthError('No se pudo sincronizar la configuración del perfil en este momento.');
        }
      },
    );

    return () => unsub();
  }, [authReady, currentUid, profileReadyUid]);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
    setProviderGuide(null);
  }, []);

  const openAuthModal = useCallback(
    (mode: AuthModalMode = 'login') => {
      setAuthModalMode(mode);
      clearAuthError();
      setAuthModalOpen(true);
    },
    [clearAuthError],
  );

  const closeAuthModal = useCallback(() => {
    setAuthModalOpen(false);
    clearAuthError();
  }, [clearAuthError]);

  const signInWithGoogle = useCallback(async (): Promise<boolean> => {
    setBusy(true);
    clearAuthError();
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      await ensureUserProfileDocument(cred.user);
      markPinUnlockedInSession(cred.user.uid);
      setAuthModalOpen(false);
      return true;
    } catch (err) {
      const mapped = mapFirebaseAuthError(err, 'google');
      setAuthError(mapped.message);
      if (mapped.needsSetupGuide) {
        setProviderGuide({
          provider: 'google',
          callbackUrl: FIREBASE_AUTH_CALLBACK_URL,
          projectId: FIREBASE_PROJECT_ID,
        });
      }
      return false;
    } finally {
      setBusy(false);
    }
  }, [clearAuthError, markPinUnlockedInSession]);

  const signInWithFacebook = useCallback(async (): Promise<boolean> => {
    setBusy(true);
    clearAuthError();
    try {
      const cred = await signInWithPopup(auth, facebookProvider);
      await ensureUserProfileDocument(cred.user);
      markPinUnlockedInSession(cred.user.uid);
      setAuthModalOpen(false);
      return true;
    } catch (err) {
      const mapped = mapFirebaseAuthError(err, 'facebook');
      setAuthError(mapped.message);
      if (mapped.needsSetupGuide) {
        setProviderGuide({
          provider: 'facebook',
          callbackUrl: FIREBASE_AUTH_CALLBACK_URL,
          projectId: FIREBASE_PROJECT_ID,
        });
      }
      return false;
    } finally {
      setBusy(false);
    }
  }, [clearAuthError, markPinUnlockedInSession]);

  const loginWithEmail = useCallback(
    async (email: string, password: string, rememberMe = true): Promise<boolean> => {
      setBusy(true);
      clearAuthError();
      try {
        await setPersistence(
          auth,
          rememberMe ? browserLocalPersistence : browserSessionPersistence,
        ).catch(() => {});
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        await ensureUserProfileDocument(cred.user);
        markPinUnlockedInSession(cred.user.uid);
        setAuthModalOpen(false);
        return true;
      } catch (err) {
        const mapped = mapFirebaseAuthError(err, 'password');
        setAuthError(mapped.message);
        if (mapped.needsSetupGuide) {
          setProviderGuide({
            provider: 'password',
            callbackUrl: FIREBASE_AUTH_CALLBACK_URL,
            projectId: FIREBASE_PROJECT_ID,
          });
        }
        return false;
      } finally {
        setBusy(false);
      }
    },
    [clearAuthError, markPinUnlockedInSession],
  );

  const registerWithEmail = useCallback(
    async (
      nameOrInput: string | RegisterWithEmailInput,
      emailArg?: string,
      passwordArg?: string,
    ): Promise<boolean> => {
      setBusy(true);
      clearAuthError();
      const input: RegisterWithEmailInput =
        typeof nameOrInput === 'string'
          ? {
              fullName: nameOrInput,
              username: normalizeCleanUsername(nameOrInput.replace(/\s+/g, '.')) || 'usuario_hymkoora',
              email: emailArg ?? '',
              password: passwordArg ?? '',
              emailVerifiedCode: false,
              rememberMe: true,
            }
          : nameOrInput;

      const cleanEmail = input.email.trim().toLowerCase();
      const cleanFullName = input.fullName.trim().slice(0, 100);
      const cleanUsername = normalizeCleanUsername(input.username);

      if (cleanEmail) {
        pendingRegistrationMetaByEmail.set(cleanEmail, {
          fullName: cleanFullName,
          username: cleanUsername,
          emailVerifiedCode: Boolean(input.emailVerifiedCode),
        });
      }

      try {
        await setPersistence(
          auth,
          input.rememberMe === false ? browserSessionPersistence : browserLocalPersistence,
        ).catch(() => {});
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, input.password);
        if (cleanFullName) {
          await updateProfile(cred.user, { displayName: cleanFullName });
        }
        if (!input.emailVerifiedCode) {
          void sendEmailVerification(cred.user).catch(() => {});
        }
        await ensureUserProfileDocument(cred.user, true);
        markPinUnlockedInSession(cred.user.uid);
        setAuthModalOpen(false);
        return true;
      } catch (err) {
        if (cleanEmail) {
          pendingRegistrationMetaByEmail.delete(cleanEmail);
        }
        const mapped = mapFirebaseAuthError(err, 'password');
        setAuthError(mapped.message);
        if (mapped.needsSetupGuide) {
          setProviderGuide({
            provider: 'password',
            callbackUrl: FIREBASE_AUTH_CALLBACK_URL,
            projectId: FIREBASE_PROJECT_ID,
          });
        }
        return false;
      } finally {
        setBusy(false);
      }
    },
    [clearAuthError, markPinUnlockedInSession],
  );

  const resetPassword = useCallback(
    async (email: string): Promise<{ ok: boolean; error?: string }> => {
      const cleanEmail = email.trim();
      if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
        const msg = 'Introduce un correo electrónico válido para recuperar tu contraseña.';
        setAuthError(msg);
        return { ok: false, error: msg };
      }
      setBusy(true);
      clearAuthError();
      try {
        await sendPasswordResetEmail(auth, cleanEmail);
        return { ok: true };
      } catch (err) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code?: unknown }).code)
            : '';
        let msg = 'No se pudo enviar el enlace de recuperación en este momento.';
        if (code === 'auth/invalid-email') {
          msg = 'El formato del correo electrónico no es válido.';
        } else if (code === 'auth/user-not-found') {
          msg = 'No encontramos ninguna cuenta registrada con ese correo electrónico.';
        } else if (code === 'auth/too-many-requests') {
          msg = 'Has realizado demasiadas solicitudes seguidas. Espera unos minutos antes de reintentarlo.';
        } else if (code === 'auth/operation-not-allowed' || code === 'auth/configuration-not-found') {
          msg = 'El acceso con correo y contraseña aún no está activado en Firebase Console.';
        }
        setAuthError(msg);
        return { ok: false, error: msg };
      } finally {
        setBusy(false);
      }
    },
    [clearAuthError],
  );

  const setupPin = useCallback(
    async (pin: string): Promise<boolean> => {
      if (!user) return false;
      if (!isValidPinFormat(pin)) {
        setAuthError('El PIN HYMKOORA debe tener entre 4 y 6 números.');
        return false;
      }
      setBusy(true);
      clearAuthError();
      const userPath = `users/${user.uid}`;
      try {
        const salt = generatePinSalt();
        const digest = await hashPin(pin, salt);
        await updateDoc(doc(db, 'users', user.uid), {
          pinEnabled: true,
          pinHash: digest,
          pinSalt: salt,
          updatedAt: serverTimestamp(),
        });
        setPinEnabled(true);
        setPinHash(digest);
        setPinSalt(salt);
        markPinUnlockedInSession(user.uid);
        return true;
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.UPDATE, userPath);
        } catch {
          setAuthError('No se pudo guardar el PIN HYMKOORA en este momento.');
        }
        return false;
      } finally {
        setBusy(false);
      }
    },
    [user, clearAuthError, markPinUnlockedInSession],
  );

  const verifyPin = useCallback(
    async (pin: string): Promise<boolean> => {
      if (!user || !pinHash || !pinSalt) return false;
      if (!isValidPinFormat(pin)) {
        setAuthError('Introduce un PIN numérico de 4 a 6 dígitos.');
        return false;
      }
      setBusy(true);
      clearAuthError();
      try {
        const candidate = await hashPin(pin, pinSalt);
        if (candidate !== pinHash) {
          setAuthError('PIN HYMKOORA incorrecto. Inténtalo de nuevo.');
          return false;
        }
        markPinUnlockedInSession(user.uid);
        setAuthModalOpen(false);
        return true;
      } finally {
        setBusy(false);
      }
    },
    [user, pinHash, pinSalt, clearAuthError, markPinUnlockedInSession],
  );

  const disablePin = useCallback(async (): Promise<boolean> => {
    if (!user) return false;
    setBusy(true);
    clearAuthError();
    const userPath = `users/${user.uid}`;
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        pinEnabled: false,
        pinHash: deleteField(),
        pinSalt: deleteField(),
        updatedAt: serverTimestamp(),
      });
      setPinEnabled(false);
      setPinHash(null);
      setPinSalt(null);
      setPinLocked(false);
      return true;
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.UPDATE, userPath);
      } catch {
        setAuthError('No se pudo desactivar el PIN HYMKOORA en este momento.');
      }
      return false;
    } finally {
      setBusy(false);
    }
  }, [user, clearAuthError]);

  const lockWithPin = useCallback(() => {
    if (!user || !pinEnabled) return;
    try {
      sessionStorage.removeItem(`hymkoora_pin_unlocked_${user.uid}`);
    } catch {
      // ignore storage errors
    }
    setPinLocked(true);
  }, [user, pinEnabled]);

  const signOutUser = useCallback(async (): Promise<void> => {
    setBusy(true);
    try {
      await signOut(auth);
    } finally {
      setBusy(false);
    }
  }, []);

  const updateUserProfile = useCallback(
    async (patch: {
      displayName?: string;
      fullName?: string;
      username?: string;
      photoURL?: string | null;
    }): Promise<boolean> => {
      const current = auth.currentUser;
      if (!current) return false;
      setBusy(true);
      clearAuthError();
      try {
        const cleanName =
          typeof patch.displayName === 'string'
            ? patch.displayName.trim().slice(0, 100) || current.displayName || 'Aficionado HYMKOORA'
            : typeof patch.fullName === 'string'
              ? patch.fullName.trim().slice(0, 100) || current.displayName || 'Aficionado HYMKOORA'
              : current.displayName || 'Aficionado HYMKOORA';
        const hasFullNamePatch = typeof patch.fullName === 'string';
        const cleanFullName = hasFullNamePatch ? patch.fullName!.trim().slice(0, 100) : undefined;
        const hasUsernamePatch = typeof patch.username === 'string';
        const cleanUsername = hasUsernamePatch ? normalizeCleanUsername(patch.username) : undefined;
        if (hasUsernamePatch && !cleanUsername) {
          setAuthError('El nombre de usuario debe tener entre 3 y 30 caracteres válidos (letras, números, ".", "_" o "-").');
          return false;
        }
        const hasPhotoPatch = patch.photoURL !== undefined;
        let cleanPhoto: string | null = null;
        if (hasPhotoPatch && patch.photoURL !== null && String(patch.photoURL).trim().length > 0) {
          const validUrl = normalizeSafePhotoUrl(patch.photoURL);
          if (!validUrl) {
            setAuthError('La fotografía debe usar una URL válida (https:// o ruta de avatar oficial).');
            return false;
          }
          cleanPhoto = validUrl;
        }

        await updateProfile(current, {
          displayName: cleanName,
          ...(hasPhotoPatch ? { photoURL: cleanPhoto ?? '' } : {}),
        });

        await current.reload().catch(() => {});
        setUser(auth.currentUser);

        if (!isClientNetworkOffline()) {
          const userPath = `users/${current.uid}`;
          try {
            await updateDoc(doc(db, 'users', current.uid), {
              displayName: cleanName,
              ...(hasFullNamePatch && cleanFullName ? { fullName: cleanFullName } : {}),
              ...(hasUsernamePatch && cleanUsername ? { username: cleanUsername } : {}),
              ...(hasPhotoPatch ? { photoURL: cleanPhoto ?? deleteField() } : {}),
              updatedAt: serverTimestamp(),
            });
          } catch (err) {
            if (!isFirestoreOfflineError(err)) {
              handleFirestoreError(err, OperationType.UPDATE, userPath);
            }
          }
        }
        return true;
      } catch (err) {
        setAuthError(
          err instanceof Error
            ? `No se pudo actualizar tu perfil: ${err.message}`
            : 'No se pudo actualizar el perfil.',
        );
        return false;
      } finally {
        setBusy(false);
      }
    },
    [clearAuthError],
  );

  const signOutAllSessions = useCallback(async (): Promise<void> => {
    setBusy(true);
    clearAuthError();
    try {
      const uid = auth.currentUser?.uid;
      if (uid) {
        try {
          sessionStorage.removeItem(`hymkoora_pin_unlocked_${uid}`);
        } catch {
          // ignore
        }
      }
      await signOut(auth);
    } finally {
      setBusy(false);
    }
  }, [clearAuthError]);

  const deleteUserAccount = useCallback(async (): Promise<{ ok: boolean; error?: string }> => {
    const current = auth.currentUser;
    if (!current) {
      return { ok: false, error: 'No hay ninguna sesión activa para eliminar.' };
    }
    setBusy(true);
    clearAuthError();
    try {
      const uid = current.uid;
      if (!isClientNetworkOffline()) {
        // Delete private subcollections owned by the user before removing profile document
        const pushSnap = await getDocs(collection(db, 'users', uid, 'pushDevices')).catch(() => null);
        if (pushSnap) {
          await Promise.all(pushSnap.docs.map((d) => deleteDoc(d.ref).catch(() => {})));
        }
        const tablesSnap = await getDocs(collection(db, 'users', uid, 'saved_tables')).catch(() => null);
        if (tablesSnap) {
          for (const tableDoc of tablesSnap.docs) {
            const matchesSnap = await getDocs(
              collection(db, 'users', uid, 'saved_tables', tableDoc.id, 'matches'),
            ).catch(() => null);
            if (matchesSnap) {
              await Promise.all(matchesSnap.docs.map((m) => deleteDoc(m.ref).catch(() => {})));
            }
            await deleteDoc(tableDoc.ref).catch(() => {});
          }
        }
        await deleteDoc(doc(db, 'users', uid)).catch(() => {});
      }

      await deleteUser(current);

      try {
        sessionStorage.removeItem(`hymkoora_pin_unlocked_${uid}`);
        localStorage.removeItem('hymkoora_favorites_v2');
        localStorage.removeItem('hymkoora_favorite_players_v1');
        localStorage.removeItem('hymkoora_app_settings_v1');
        localStorage.removeItem('hymkoora_notif_prefs_v3');
      } catch {
        // ignore storage errors
      }
      return { ok: true };
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      const message =
        code === 'auth/requires-recent-login'
          ? 'Por seguridad, Firebase requiere que hayas iniciado sesión recientemente. Cierra sesión, vuelve a entrar e intenta eliminar la cuenta de inmediato.'
          : err instanceof Error
            ? `No se pudo eliminar la cuenta: ${err.message}`
            : 'No se pudo eliminar la cuenta en este momento.';
      setAuthError(message);
      return { ok: false, error: message };
    } finally {
      setBusy(false);
    }
  }, [clearAuthError]);

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        isAdmin,
        busy,
        authError,
        userDocData,
        userDocLoaded,
        providerGuide,
        authModalOpen,
        authModalMode,
        pinEnabled,
        pinLocked,
        openAuthModal,
        closeAuthModal,
        setAuthModalMode,
        clearAuthError,
        signInWithGoogle,
        signInWithFacebook,
        loginWithEmail,
        registerWithEmail,
        resetPassword,
        setupPin,
        verifyPin,
        disablePin,
        lockWithPin,
        updateUserProfile,
        signOutUser,
        signOutAllSessions,
        deleteUserAccount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth debe usarse dentro de AuthProvider');
  }
  return ctx;
}
