import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  AtSign,
  Bell,
  BellOff,
  Camera,
  CheckCircle2,
  Clock,
  Cloud,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  Mail,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  Trophy,
  Tv,
  User as UserIcon,
  UserPlus,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { BrandLogoMark, LeagueBadge, TeamBadge } from '../components/BrandLogo';
import { EmailVerificationStep } from '../components/EmailVerificationStep';
import { PinPad } from '../components/PinPad';
import { useAuth } from '../context/AuthContext';
import { useFavorites } from '../context/FavoritesContext';
import { useLiveNotifications } from '../context/LiveNotificationsContext';
import {
  fetchAllTeams,
  fetchEmailVerificationServiceStatus,
  fetchFixtures,
  sendEmailVerificationCodeApi,
  type EmailVerificationStatusPayload,
} from '../lib/api';
import { COMPETICIONES_36 } from '../lib/leagueLogos';
import {
  clearQueryHistory,
  getQueryHistory,
  type QueryHistoryEntry,
} from '../lib/queryHistory';
import type { Match, NotificationPreferences, TeamSummary } from '../types/football';

type AccountTabId = 'login' | 'register' | 'create' | 'reset' | 'profile' | 'logout';

interface VerificationChallengeState {
  email: string;
  fullName: string;
  username: string;
  password: string;
  providerLabel: string;
  expiresAt: number;
  resendCooldownSeconds: number;
  maxAttempts: number;
}

const USERNAME_REGEX = /^[a-zA-Z0-9._-]{3,30}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const AVATAR_PRESETS: Array<{ label: string; url: string }> = [
  { label: 'Escudo HYMKOORA', url: '/assets/aistudio/HYMKOORA-icon_46f8b21f.png' },
  { label: 'App HYMKOORA', url: '/pwa-192x192.png' },
];

const NOTIFICATION_SWITCHES: Array<{
  key: keyof NotificationPreferences;
  label: string;
  hint: string;
}> = [
  { key: 'goals', label: 'Goles al instante', hint: 'Aviso inmediato cuando marca un equipo seguido' },
  { key: 'kickoff', label: 'Inicio de partido', hint: 'Notificación al comenzar el encuentro' },
  { key: 'halftime', label: 'Descanso', hint: 'Marcador al llegar al medio tiempo' },
  { key: 'secondHalf', label: 'Inicio 2.ª parte', hint: 'Reanudación tras el descanso' },
  { key: 'fulltime', label: 'Resultado final', hint: 'Marcador definitivo al terminar' },
  { key: 'yellowCards', label: 'Tarjetas amarillas', hint: 'Amonestaciones registradas en directo' },
  { key: 'redCards', label: 'Tarjetas rojas', hint: 'Expulsiones importantes del partido' },
  { key: 'varAlerts', label: 'Decisiones VAR', hint: 'Goles anulados o revisiones del VAR' },
  { key: 'lineups', label: 'Alineaciones confirmadas', hint: 'Onces oficiales antes del pitido inicial' },
  { key: 'newsAlerts', label: 'Noticias y fichajes favoritos', hint: 'Novedades y traspasos de tus clubes seguidos' },
  { key: 'preMatch15', label: '15 min antes', hint: 'Recordatorio previo al saque inicial' },
  { key: 'leagueAlerts', label: 'Alertas de ligas favoritas', hint: 'Seguir también goles de tus competiciones' },
];

function GoogleIcon() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.8-5.4 3.8-3.3 0-5.9-2.7-5.9-6s2.7-6 5.9-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.3 14.6 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12S6.7 21.6 12 21.6c6.9 0 9.2-4.8 9.2-7.3 0-.5-.1-.9-.1-1.3H12z"
      />
      <path
        fill="#34A853"
        d="M3.5 7.4l3.2 2.3C7.6 7.9 9.6 6.6 12 6.6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.3 14.6 2.4 12 2.4 8.3 2.4 5.1 4.5 3.5 7.4z"
      />
      <path
        fill="#FBBC05"
        d="M12 21.6c2.5 0 4.6-.8 6.2-2.3l-2.9-2.4c-.8.5-1.8.9-3.3.9-2.8 0-5.1-1.9-5.9-4.5l-3.2 2.5C4.5 19.3 8 21.6 12 21.6z"
      />
      <path
        fill="#4285F4"
        d="M21.2 14.3c0-.5-.1-.9-.1-1.3H12v3.9h5.4c-.3 1.2-1 2.2-2.1 2.9l2.9 2.4c1.7-1.6 3-4 3-7.9z"
      />
    </svg>
  );
}

function FacebookIcon() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M22.675 0H1.325C.593 0 0 .593 0 1.325v21.351C0 23.407.593 24 1.325 24H12.82v-9.294H9.692v-3.622h3.128V8.413c0-3.1 1.893-4.788 4.659-4.788 1.325 0 2.463.099 2.795.143v3.24l-1.918.001c-1.504 0-1.795.715-1.795 1.763v2.313h3.587l-.467 3.622h-3.12V24h6.116c.73 0 1.323-.593 1.323-1.325V1.325C24 .593 23.407 0 22.675 0z" />
    </svg>
  );
}

function providerLabel(providerId?: string): string {
  if (providerId === 'google.com') return 'Google';
  if (providerId === 'facebook.com') return 'Facebook';
  if (providerId === 'password') return 'Correo y contraseña';
  return 'Cuenta HYMKOORA';
}

export function AccountPage() {
  const {
    user,
    authReady,
    busy,
    authError,
    userDocData,
    providerGuide,
    pinEnabled,
    pinLocked,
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
  } = useAuth();

  const {
    favoriteMatchIds,
    favoriteTeamIds,
    favoriteLeagueIds,
    syncedToCloud,
    toggleFavoriteMatch,
    toggleFavoriteTeam,
    toggleFavoriteLeague,
  } = useFavorites();

  const {
    prefs,
    soundEnabled,
    pushSupported,
    pushPermission,
    pushEnabled,
    pushBusy,
    pushStatusMessage,
    updatePref,
    toggleSound,
    togglePushNotifications,
    clearPushStatusMessage,
    triggerTestAlert,
  } = useLiveNotifications();

  const [activeTab, setActiveTab] = useState<AccountTabId>(() => (user ? 'profile' : 'login'));
  const [emailStatus, setEmailStatus] = useState<EmailVerificationStatusPayload | null>(null);

  // Login form state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [rememberSession, setRememberSession] = useState(true);
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // Create account form state
  const [regFullName, setRegFullName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [showRegConfirm, setShowRegConfirm] = useState(false);
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [showTermsDetail, setShowTermsDetail] = useState(false);
  const [sendingCode, setSendingCode] = useState(false);
  const [verificationChallenge, setVerificationChallenge] =
    useState<VerificationChallengeState | null>(null);

  // Reset password state
  const [resetEmail, setResetEmail] = useState('');
  const [resetSuccessEmail, setResetSuccessEmail] = useState<string | null>(null);

  // Local feedback
  const [formError, setFormError] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  // Profile editor state
  const [editFullName, setEditFullName] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [editPhotoUrl, setEditPhotoUrl] = useState('');
  const [profileSavedMsg, setProfileSavedMsg] = useState<string | null>(null);
  const [profileErrorMsg, setProfileErrorMsg] = useState<string | null>(null);

  // Favorites catalog state (for Mi perfil)
  const [teamsCatalog, setTeamsCatalog] = useState<TeamSummary[]>([]);
  const [fixturesCatalog, setFixturesCatalog] = useState<Match[]>([]);
  const [teamQuery, setTeamQuery] = useState('');
  const [leagueQuery, setLeagueQuery] = useState('');

  // PIN management state
  const [unlockPinValue, setUnlockPinValue] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinLocalError, setPinLocalError] = useState<string | null>(null);
  const [pinSavedMsg, setPinSavedMsg] = useState<string | null>(null);

  // Account deletion confirmation
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  // Query history state
  const [queryHistory, setQueryHistory] = useState<QueryHistoryEntry[]>(() =>
    getQueryHistory(user?.uid),
  );

  useEffect(() => {
    const syncHistory = () => setQueryHistory(getQueryHistory(user?.uid));
    syncHistory();
    window.addEventListener('hymkoora:history-updated', syncHistory);
    return () => window.removeEventListener('hymkoora:history-updated', syncHistory);
  }, [user?.uid]);

  useEffect(() => {
    void fetchEmailVerificationServiceStatus()
      .then((res) => setEmailStatus(res))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (user) {
      setActiveTab((prev) =>
        prev === 'login' || prev === 'register' || prev === 'create' ? 'profile' : prev,
      );
      if (user.email) {
        setResetEmail((prev) => prev || user.email || '');
      }
    } else {
      setActiveTab((prev) => (prev === 'profile' || prev === 'logout' ? 'login' : prev));
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const docFullName =
      typeof userDocData?.fullName === 'string' ? userDocData.fullName : user.displayName || '';
    const docUsername =
      typeof userDocData?.username === 'string' ? userDocData.username : '';
    setEditFullName(docFullName);
    setEditUsername(docUsername);
    setEditPhotoUrl(user.photoURL || '');
  }, [user, userDocData]);

  useEffect(() => {
    if (!user || activeTab !== 'profile') return;
    let active = true;
    void Promise.all([
      fetchAllTeams().catch(() => ({ data: [] as TeamSummary[] })),
      fetchFixtures({}).catch(() => ({ data: [] as Match[] })),
    ]).then(([teamsRes, fixturesRes]) => {
      if (!active) return;
      setTeamsCatalog(teamsRes.data || []);
      setFixturesCatalog(fixturesRes.data || []);
    });
    return () => {
      active = false;
    };
  }, [user, activeTab]);

  const switchTab = (tab: AccountTabId) => {
    clearAuthError();
    setFormError(null);
    setResetSuccessEmail(null);
    setProfileSavedMsg(null);
    setProfileErrorMsg(null);
    setActiveTab(tab);
  };

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    clearAuthError();
    if (!EMAIL_REGEX.test(loginEmail.trim())) {
      setFormError('Introduce un correo electrónico válido.');
      return;
    }
    if (!loginPassword) {
      setFormError('Introduce tu contraseña.');
      return;
    }
    const ok = await loginWithEmail(loginEmail, loginPassword, rememberSession);
    if (ok) {
      setLoginPassword('');
      setActiveTab('profile');
    }
  };

  const handleCreateAccountSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    clearAuthError();

    const cleanFullName = regFullName.trim();
    const cleanUsername = regUsername.trim().replace(/^@+/, '');
    const cleanEmail = regEmail.trim().toLowerCase();

    if (cleanFullName.length < 2) {
      setFormError('Introduce tu nombre y apellidos completos.');
      return;
    }
    if (!USERNAME_REGEX.test(cleanUsername)) {
      setFormError(
        'El nombre de usuario debe tener entre 3 y 30 caracteres válidos (letras, números, ".", "_" o "-").',
      );
      return;
    }
    if (!EMAIL_REGEX.test(cleanEmail)) {
      setFormError('Introduce un correo electrónico válido (Gmail, Outlook, Hotmail, etc.).');
      return;
    }
    if (regPassword.length < 6) {
      setFormError('La contraseña debe tener al menos 6 caracteres.');
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setFormError('La contraseña y la confirmación no coinciden.');
      return;
    }
    if (!acceptTerms) {
      setFormError('Debes aceptar los términos y condiciones para continuar.');
      return;
    }

    setSendingCode(true);
    try {
      const res = await sendEmailVerificationCodeApi({
        email: cleanEmail,
        fullName: cleanFullName,
        username: cleanUsername,
      });
      setVerificationChallenge({
        email: res.email,
        fullName: cleanFullName,
        username: cleanUsername,
        password: regPassword,
        providerLabel: res.providerLabel,
        expiresAt: res.expiresAt,
        resendCooldownSeconds: res.resendCooldownSeconds,
        maxAttempts: res.maxAttempts,
      });
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'No se pudo enviar el código de verificación por correo.',
      );
    } finally {
      setSendingCode(false);
    }
  };

  const handleVerifiedActivate = async (verified: {
    activationToken: string;
    email: string;
    fullName: string;
    username: string;
  }) => {
    if (!verificationChallenge) return;
    const ok = await registerWithEmail({
      fullName: verified.fullName,
      username: verified.username,
      email: verified.email,
      password: verificationChallenge.password,
      emailVerifiedCode: true,
      rememberMe: true,
    });
    if (ok) {
      setVerificationChallenge(null);
      setRegPassword('');
      setRegConfirmPassword('');
      setActiveTab('profile');
    }
  };

  const handleResetSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setResetSuccessEmail(null);
    const res = await resetPassword(resetEmail);
    if (res.ok) {
      setResetSuccessEmail(resetEmail.trim());
    }
  };

  const handleProfileSave = async (e: FormEvent) => {
    e.preventDefault();
    setProfileSavedMsg(null);
    setProfileErrorMsg(null);
    clearAuthError();

    const cleanName = editFullName.trim();
    const cleanUser = editUsername.trim().replace(/^@+/, '');
    const cleanPhoto = editPhotoUrl.trim();

    if (cleanName.length < 2) {
      setProfileErrorMsg('El nombre completo debe tener al menos 2 caracteres.');
      return;
    }
    if (cleanUser && !USERNAME_REGEX.test(cleanUser)) {
      setProfileErrorMsg(
        'El nombre de usuario debe tener entre 3 y 30 caracteres (letras, números, ".", "_" o "-").',
      );
      return;
    }

    const ok = await updateUserProfile({
      displayName: cleanName,
      fullName: cleanName,
      ...(cleanUser ? { username: cleanUser } : {}),
      photoURL: cleanPhoto ? cleanPhoto : null,
    });
    if (ok) {
      setProfileSavedMsg('Tu perfil y fotografía se han actualizado correctamente.');
    }
  };

  const handleUnlock = async () => {
    const ok = await verifyPin(unlockPinValue);
    if (ok) {
      setUnlockPinValue('');
    }
  };

  const handleSavePin = async () => {
    setPinLocalError(null);
    setPinSavedMsg(null);
    clearAuthError();

    if (!/^\d{4,6}$/.test(newPin)) {
      setPinLocalError('El PIN HYMKOORA debe tener entre 4 y 6 dígitos numéricos.');
      return;
    }
    if (newPin !== confirmPin) {
      setPinLocalError('Los dos PIN no coinciden. Vuelve a comprobarlos.');
      return;
    }
    const ok = await setupPin(newPin);
    if (ok) {
      setNewPin('');
      setConfirmPin('');
      setPinSavedMsg('PIN HYMKOORA guardado correctamente.');
    }
  };

  const handleCopyCallback = () => {
    if (!providerGuide?.callbackUrl) return;
    void navigator.clipboard.writeText(providerGuide.callbackUrl).then(() => {
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    });
  };

  const favoriteMatchesList = useMemo(
    () => fixturesCatalog.filter((m) => favoriteMatchIds.includes(m.id)),
    [fixturesCatalog, favoriteMatchIds],
  );

  const favoriteTeamsList = useMemo(
    () => teamsCatalog.filter((t) => favoriteTeamIds.includes(t.id)),
    [teamsCatalog, favoriteTeamIds],
  );

  const filteredTeamsCatalog = useMemo(() => {
    const q = teamQuery.trim().toLowerCase();
    const list = q
      ? teamsCatalog.filter(
          (t) =>
            t.name.toLowerCase().includes(q) ||
            t.country.toLowerCase().includes(q) ||
            t.leagueName.toLowerCase().includes(q),
        )
      : teamsCatalog;
    return list.slice(0, 18);
  }, [teamsCatalog, teamQuery]);

  const filteredCompetitions = useMemo(() => {
    const q = leagueQuery.trim().toLowerCase();
    return q
      ? COMPETICIONES_36.filter(
          (c) =>
            c.name.toLowerCase().includes(q) ||
            c.country.toLowerCase().includes(q) ||
            c.group.toLowerCase().includes(q),
        )
      : COMPETICIONES_36;
  }, [leagueQuery]);

  const displayUsername =
    typeof userDocData?.username === 'string' && userDocData.username
      ? userDocData.username
      : null;
  const displayFullName =
    (typeof userDocData?.fullName === 'string' && userDocData.fullName) ||
    user?.displayName ||
    'Aficionado HYMKOORA';
  const isAccountVerified = Boolean(user?.emailVerified || userDocData?.emailVerifiedCode);
  const activeError = formError || authError;

  const tabs: Array<{ id: AccountTabId; label: string }> = [
    { id: 'login', label: 'Iniciar sesión' },
    { id: 'register', label: 'Registrarse' },
    { id: 'create', label: 'Crear una nueva cuenta' },
    { id: 'reset', label: 'Recuperar contraseña' },
    { id: 'profile', label: 'Mi perfil' },
    { id: 'logout', label: 'Cerrar sesión' },
  ];

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="rounded-xl bg-gradient-to-br from-[#05080f] via-[#0a1222] to-[#002868] border border-[#0066ff]/45 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <BrandLogoMark className="w-10 h-10 shrink-0 ring-1 ring-[#00a3ff]/40 shadow" />
          <div className="space-y-0.5 min-w-0">
            <h1 className="text-lg sm:text-xl font-display font-extrabold text-white tracking-tight">
              CUENTA <span className="text-[#00a3ff]">HYMKOORA</span>
            </h1>
            <p className="text-xs text-slate-300">
              Registro verificado con Gmail, Outlook y Hotmail · Favoritos, alertas y perfil personal.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/"
            className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#05080f]/90 border border-[#1d2c4a] hover:border-[#00a3ff] text-xs font-semibold text-white inline-flex items-center gap-2 transition-colors"
          >
            <Tv className="w-3.5 h-3.5 text-[#00a3ff]" />
            <span>Ver partidos hoy</span>
          </Link>
          {user && !pinLocked && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void signOutUser()}
              className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#05080f] hover:bg-red-500/15 border border-[#1d2c4a] hover:border-red-400/50 text-xs font-semibold text-slate-200 hover:text-red-200 inline-flex items-center gap-1.5 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Cerrar sesión</span>
            </button>
          )}
        </div>
      </div>

      {!authReady ? (
        <div className="rounded-xl bg-[#0a1222] border border-[#1d2c4a] p-6 text-xs text-slate-300 flex items-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-[#00a3ff]" />
          <span>Verificando estado de sesión...</span>
        </div>
      ) : user && pinLocked ? (
        <section className="max-w-md mx-auto rounded-2xl bg-[#0a1222] border border-[#1d2c4a] p-6 space-y-5 shadow-xl">
          <div className="flex items-center gap-3">
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt={displayFullName}
                referrerPolicy="no-referrer"
                className="w-12 h-12 rounded-full object-cover border-2 border-[#00a3ff]"
              />
            ) : (
              <div className="w-12 h-12 rounded-full bg-[#0066ff]/20 border-2 border-[#00a3ff] text-[#00a3ff] flex items-center justify-center">
                <Lock className="w-5 h-5" />
              </div>
            )}
            <div className="min-w-0">
              <div className="text-sm font-display font-bold text-white truncate">
                {displayFullName}
              </div>
              <div className="text-xs text-[#00a3ff]">
                Perfil bloqueado con PIN HYMKOORA
              </div>
            </div>
          </div>

          <PinPad
            value={unlockPinValue}
            onChange={(next) => {
              clearAuthError();
              setUnlockPinValue(next);
            }}
            onSubmit={() => void handleUnlock()}
            busy={busy}
            error={authError}
            title="PIN HYMKOORA"
            subtitle="Introduce tu PIN de 4 a 6 dígitos para abrir Mi perfil"
            submitLabel="Desbloquear Mi cuenta"
          />

          <div className="pt-2 border-t border-[#1d2c4a] flex items-center justify-between gap-2 text-xs">
            <Link to="/" className="text-[#00a3ff] hover:underline font-medium">
              Seguir mirando partidos
            </Link>
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="text-slate-400 hover:text-red-300"
            >
              Cerrar sesión
            </button>
          </div>
        </section>
      ) : (
        <>
          {/* Navigation Tabs inside CUENTA */}
          <nav
            aria-label="Pestañas de cuenta HYMKOORA"
            className="flex items-center gap-1.5 p-1.5 rounded-xl bg-[#05080f] border border-[#1d2c4a] overflow-x-auto no-scrollbar"
          >
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => switchTab(tab.id)}
                  className={`min-h-[42px] px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-[#0066ff] text-white shadow-sm'
                      : 'text-slate-300 hover:text-white hover:bg-[#0a1222]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {/* TAB 1: INICIAR SESIÓN */}
          {activeTab === 'login' && (
            <section className="grid grid-cols-1 lg:grid-cols-5 gap-4">
              <div className="lg:col-span-3 rounded-xl bg-[#0a1222] border border-[#1d2c4a] p-5 sm:p-6 space-y-4">
                <div>
                  <h2 className="text-base sm:text-lg font-display font-bold text-white">
                    Iniciar sesión en HYMKOORA
                  </h2>
                  <p className="text-xs text-slate-300 mt-1">
                    Accede con tu correo electrónico y contraseña o usa tu cuenta de Google o Facebook.
                  </p>
                </div>

                {user ? (
                  <div className="rounded-xl bg-[#05080f] border border-[#0066ff]/40 p-4 space-y-3">
                    <p className="text-xs text-slate-200">
                      Ya tienes una sesión activa como <strong>{displayFullName}</strong> ({user.email}).
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => switchTab('profile')}
                        className="min-h-[40px] px-4 py-2 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] text-white text-xs font-bold"
                      >
                        Ir a Mi perfil
                      </button>
                      <button
                        type="button"
                        onClick={() => void signOutUser()}
                        className="min-h-[40px] px-4 py-2 rounded-lg bg-[#101a2d] border border-[#1d2c4a] text-slate-200 text-xs font-semibold"
                      >
                        Cerrar sesión para cambiar de cuenta
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <form onSubmit={handleLoginSubmit} className="space-y-3.5">
                      <div>
                        <label className="block text-xs font-medium text-slate-200 mb-1.5">
                          Correo electrónico
                        </label>
                        <div className="relative">
                          <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="email"
                            required
                            maxLength={180}
                            value={loginEmail}
                            onChange={(e) => setLoginEmail(e.target.value)}
                            placeholder="tu.correo@gmail.com"
                            className="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-lg bg-[#05080f] border border-[#1d2c4a] focus:border-[#00a3ff] focus:outline-none text-sm text-white placeholder:text-slate-500"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-200 mb-1.5">
                          Contraseña
                        </label>
                        <div className="relative">
                          <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type={showLoginPassword ? 'text' : 'password'}
                            required
                            minLength={6}
                            maxLength={128}
                            value={loginPassword}
                            onChange={(e) => setLoginPassword(e.target.value)}
                            placeholder="Introduce tu contraseña"
                            className="w-full min-h-[44px] pl-9 pr-10 py-2 rounded-lg bg-[#05080f] border border-[#1d2c4a] focus:border-[#00a3ff] focus:outline-none text-sm text-white placeholder:text-slate-500"
                          />
                          <button
                            type="button"
                            onClick={() => setShowLoginPassword((v) => !v)}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white"
                            aria-label={showLoginPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                          >
                            {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <label className="inline-flex items-center gap-2 text-slate-200 cursor-pointer select-none min-h-[36px]">
                          <input
                            type="checkbox"
                            checked={rememberSession}
                            onChange={(e) => setRememberSession(e.target.checked)}
                            className="w-4 h-4 rounded border-[#1d2c4a] bg-[#05080f] text-[#0066ff] focus:ring-[#00a3ff]"
                          />
                          <span>Recordar sesión en este dispositivo</span>
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setResetEmail(loginEmail);
                            switchTab('reset');
                          }}
                          className="text-[#00a3ff] hover:underline font-semibold min-h-[36px]"
                        >
                          ¿Olvidaste tu contraseña?
                        </button>
                      </div>

                      {activeError && (
                        <div className="rounded-lg bg-red-500/10 border border-red-500/35 px-3 py-2.5 text-xs text-red-200 leading-relaxed">
                          {activeError}
                        </div>
                      )}

                      {providerGuide && (
                        <div className="rounded-lg bg-[#05080f] border border-[#1d2c4a] p-3 space-y-2 text-[11px] text-slate-300">
                          <div className="font-semibold text-[#00a3ff]">
                            Cómo activar {providerGuide.provider === 'facebook' ? 'Facebook' : 'Correo y contraseña'} en Firebase Console:
                          </div>
                          {providerGuide.provider === 'facebook' ? (
                            <ol className="list-decimal pl-4 space-y-1">
                              <li>
                                Abre Firebase Console (<span className="font-mono text-white">{providerGuide.projectId}</span>) → <strong>Authentication → Sign-in method → Facebook</strong>.
                              </li>
                              <li>
                                Añade esta URL de redirección OAuth en Meta Developers:
                                <div className="mt-1 flex items-center gap-1.5 bg-[#0a1222] border border-[#1d2c4a] rounded px-2 py-1">
                                  <code className="text-[10px] text-[#00a3ff] truncate flex-1">
                                    {providerGuide.callbackUrl}
                                  </code>
                                  <button
                                    type="button"
                                    onClick={handleCopyCallback}
                                    className="text-slate-300 hover:text-white shrink-0"
                                    title="Copiar URL OAuth"
                                  >
                                    {copiedUrl ? <CheckCircle2 className="w-3.5 h-3.5 text-[#00a3ff]" /> : <Copy className="w-3.5 h-3.5" />}
                                  </button>
                                </div>
                              </li>
                            </ol>
                          ) : (
                            <ol className="list-decimal pl-4 space-y-1">
                              <li>
                                Abre{' '}
                                <a
                                  href={`https://console.firebase.google.com/project/${providerGuide.projectId}/authentication/providers`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-[#00a3ff] underline font-semibold"
                                >
                                  Firebase Console → Sign-in method
                                </a>{' '}
                                (<span className="font-mono text-white">{providerGuide.projectId}</span>).
                              </li>
                              <li>
                                Activa <strong>Correo electrónico / contraseña</strong>.
                              </li>
                            </ol>
                          )}
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={busy}
                        className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#0066ff] hover:bg-[#00a3ff] disabled:opacity-60 text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors"
                      >
                        {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                        <LogIn className="w-4 h-4" />
                        <span>INICIAR SESIÓN</span>
                      </button>
                    </form>
                  </>
                )}
              </div>

              <div className="lg:col-span-2 rounded-xl bg-[#0a1222] border border-[#1d2c4a] p-5 sm:p-6 space-y-4">
                <h3 className="text-sm font-display font-bold text-white">
                  Acceso rápido con redes
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  También puedes entrar en segundos con Google o Facebook, o crear una cuenta nueva verificada con código de 6 dígitos.
                </p>

                <div className="space-y-2.5">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void signInWithGoogle()}
                    className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-white hover:bg-slate-100 disabled:opacity-60 text-slate-900 font-semibold text-sm flex items-center justify-center gap-2.5 transition-colors"
                  >
                    <GoogleIcon />
                    <span>Continuar con Google</span>
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void signInWithFacebook()}
                    className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#1877F2] hover:bg-[#166FE5] disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2.5 transition-colors"
                  >
                    <FacebookIcon />
                    <span>Continuar con Facebook</span>
                  </button>
                </div>

                <div className="pt-3 border-t border-[#1d2c4a] space-y-2">
                  <div className="text-xs text-slate-400">¿Aún no tienes cuenta HYMKOORA?</div>
                  <button
                    type="button"
                    onClick={() => switchTab('create')}
                    className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-[#05080f] hover:bg-[#111e36] border border-[#0066ff]/50 text-[#00a3ff] font-bold text-xs inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>Crear una nueva cuenta</span>
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* TAB 2: REGISTRARSE */}
          {activeTab === 'register' && (
            <section className="rounded-xl bg-[#0a1222] border border-[#1d2c4a] p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1 max-w-2xl">
                  <h2 className="text-base sm:text-lg font-display font-bold text-white">
                    Registrarse en HYMKOORA
                  </h2>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Elige cómo quieres crear tu cuenta gratuita. Si te registras con tu correo de <strong>Gmail, Microsoft Outlook o Hotmail</strong>, recibirás un código de verificación de 6 dígitos válido durante 8 minutos para activar tu cuenta de forma segura.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="rounded-xl bg-[#05080f] border border-[#0066ff]/50 p-4 space-y-3 flex flex-col justify-between">
                  <div className="space-y-2">
                    <div className="w-9 h-9 rounded-lg bg-[#0066ff]/20 border border-[#00a3ff]/40 text-[#00a3ff] flex items-center justify-center">
                      <Mail className="w-4 h-4" />
                    </div>
                    <h3 className="text-sm font-display font-bold text-white">
                      Gmail / Outlook / Hotmail
                    </h3>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      Formulario completo con verificación automática por código de 6 dígitos, caducidad de 8 minutos y control de intentos.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => switchTab('create')}
                    className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-[#0066ff] hover:bg-[#00a3ff] text-white font-bold text-xs inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>Crear una nueva cuenta</span>
                  </button>
                </div>

                <div className="rounded-xl bg-[#05080f] border border-[#1d2c4a] p-4 space-y-3 flex flex-col justify-between">
                  <div className="space-y-2">
                    <div className="w-9 h-9 rounded-lg bg-white/10 text-white flex items-center justify-center">
                      <GoogleIcon />
                    </div>
                    <h3 className="text-sm font-display font-bold text-white">
                      Registro con Google
                    </h3>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      Sincroniza tu foto de perfil y nombre al instante usando tu cuenta de Google sin rellenar formularios.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void signInWithGoogle()}
                    className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-bold text-xs inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <GoogleIcon />
                    <span>Registrarse con Google</span>
                  </button>
                </div>

                <div className="rounded-xl bg-[#05080f] border border-[#1d2c4a] p-4 space-y-3 flex flex-col justify-between">
                  <div className="space-y-2">
                    <div className="w-9 h-9 rounded-lg bg-[#1877F2]/20 text-[#00a3ff] flex items-center justify-center">
                      <FacebookIcon />
                    </div>
                    <h3 className="text-sm font-display font-bold text-white">
                      Registro con Facebook
                    </h3>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      Conecta tu cuenta social para guardar tus ligas, clubes favoritos y alertas en tiempo real.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void signInWithFacebook()}
                    className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-[#1877F2] hover:bg-[#166FE5] text-white font-bold text-xs inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <FacebookIcon />
                    <span>Registrarse con Facebook</span>
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* TAB 3: CREAR UNA NUEVA CUENTA */}
          {activeTab === 'create' && (
            <section className="max-w-2xl mx-auto rounded-xl bg-[#0a1222] border border-[#1d2c4a] p-5 sm:p-6 space-y-4">
              <div className="space-y-1">
                <h2 className="text-base sm:text-lg font-display font-bold text-white">
                  Crear una nueva cuenta HYMKOORA
                </h2>
                <p className="text-xs text-slate-300">
                  Verificación real por correo electrónico (Gmail, Microsoft Outlook, Hotmail y Live) con código de 6 dígitos.
                </p>
              </div>

              {emailStatus && !emailStatus.emailServiceConfigured && (
                <div className="rounded-xl bg-amber-500/10 border border-amber-400/40 p-3.5 text-xs text-amber-100 flex items-start gap-2.5 leading-relaxed">
                  <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                  <div>
                    <strong>Servicio SMTP pendiente de configurar:</strong> Para entregar correos reales a Gmail, Outlook o Hotmail con tu código de 6 dígitos, configura las variables{' '}
                    <code className="text-white">SMTP_HOST</code>, <code className="text-white">SMTP_PORT</code>,{' '}
                    <code className="text-white">SMTP_USER</code> y <code className="text-white">SMTP_PASS</code> en Secrets del proyecto. También puedes registrarte al instante con Google.
                  </div>
                </div>
              )}

              {user ? (
                <div className="rounded-xl bg-[#05080f] border border-[#0066ff]/40 p-4 space-y-3">
                  <p className="text-xs text-slate-200">
                    Ya has iniciado sesión como <strong>{displayFullName}</strong> ({user.email}).
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => switchTab('profile')}
                      className="min-h-[40px] px-4 py-2 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] text-white text-xs font-bold"
                    >
                      Ir a Mi perfil
                    </button>
                    <button
                      type="button"
                      onClick={() => void signOutUser()}
                      className="min-h-[40px] px-4 py-2 rounded-lg bg-[#101a2d] border border-[#1d2c4a] text-slate-200 text-xs font-semibold"
                    >
                      Cerrar sesión para crear otra cuenta
                    </button>
                  </div>
                </div>
              ) : verificationChallenge ? (
                <EmailVerificationStep
                  email={verificationChallenge.email}
                  fullName={verificationChallenge.fullName}
                  username={verificationChallenge.username}
                  providerLabel={verificationChallenge.providerLabel}
                  expiresAt={verificationChallenge.expiresAt}
                  resendCooldownSeconds={verificationChallenge.resendCooldownSeconds}
                  maxAttempts={verificationChallenge.maxAttempts}
                  busy={busy}
                  onBack={() => {
                    clearAuthError();
                    setFormError(null);
                    setVerificationChallenge(null);
                  }}
                  onVerified={handleVerifiedActivate}
                />
              ) : (
                <form onSubmit={handleCreateAccountSubmit} className="space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-200 mb-1.5">
                        Nombre y apellidos
                      </label>
                      <div className="relative">
                        <UserIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          required
                          maxLength={100}
                          value={regFullName}
                          onChange={(e) => setRegFullName(e.target.value)}
                          placeholder="Ej. Haytam Ahrouch"
                          className="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-lg bg-[#05080f] border border-[#1d2c4a] focus:border-[#00a3ff] focus:outline-none text-sm text-white placeholder:text-slate-500"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-200 mb-1.5">
                        Nombre de usuario
                      </label>
                      <div className="relative">
                        <AtSign className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          required
                          maxLength={30}
                          value={regUsername}
                          onChange={(e) => setRegUsername(e.target.value.replace(/\s+/g, ''))}
                          placeholder="hym_koora"
                          className="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-lg bg-[#05080f] border border-[#1d2c4a] focus:border-[#00a3ff] focus:outline-none text-sm text-white placeholder:text-slate-500"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-200 mb-1.5">
                      Correo electrónico (Gmail, Microsoft Outlook o Hotmail)
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="email"
                        required
                        maxLength={180}
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        placeholder="nombre@gmail.com / nombre@outlook.com / nombre@hotmail.com"
                        className="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-lg bg-[#05080f] border border-[#1d2c4a] focus:border-[#00a3ff] focus:outline-none text-sm text-white placeholder:text-slate-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-200 mb-1.5">
                        Contraseña
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type={showRegPassword ? 'text' : 'password'}
                          required
                          minLength={6}
                          maxLength={128}
                          value={regPassword}
                          onChange={(e) => setRegPassword(e.target.value)}
                          placeholder="Mínimo 6 caracteres"
                          className="w-full min-h-[44px] pl-9 pr-10 py-2 rounded-lg bg-[#05080f] border border-[#1d2c4a] focus:border-[#00a3ff] focus:outline-none text-sm text-white placeholder:text-slate-500"
                        />
                        <button
                          type="button"
                          onClick={() => setShowRegPassword((v) => !v)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white"
                          aria-label={showRegPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                        >
                          {showRegPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-200 mb-1.5">
                        Confirmar contraseña
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type={showRegConfirm ? 'text' : 'password'}
                          required
                          minLength={6}
                          maxLength={128}
                          value={regConfirmPassword}
                          onChange={(e) => setRegConfirmPassword(e.target.value)}
                          placeholder="Repite tu contraseña"
                          className="w-full min-h-[44px] pl-9 pr-10 py-2 rounded-lg bg-[#05080f] border border-[#1d2c4a] focus:border-[#00a3ff] focus:outline-none text-sm text-white placeholder:text-slate-500"
                        />
                        <button
                          type="button"
                          onClick={() => setShowRegConfirm((v) => !v)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white"
                          aria-label={showRegConfirm ? 'Ocultar confirmación' : 'Ver confirmación'}
                        >
                          {showRegConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="flex items-start gap-2.5 text-xs text-slate-200 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={acceptTerms}
                        onChange={(e) => setAcceptTerms(e.target.checked)}
                        className="mt-0.5 w-4 h-4 rounded border-[#1d2c4a] bg-[#05080f] text-[#0066ff] focus:ring-[#00a3ff]"
                      />
                      <span>
                        Aceptar términos y condiciones de HYMKOORA.{' '}
                        <button
                          type="button"
                          onClick={() => setShowTermsDetail((v) => !v)}
                          className="text-[#00a3ff] hover:underline font-medium"
                        >
                          {showTermsDetail ? 'Ocultar resumen' : 'Ver resumen'}
                        </button>
                      </span>
                    </label>

                    {showTermsDetail && (
                      <div className="rounded-lg bg-[#05080f] border border-[#1d2c4a] p-3 text-[11px] text-slate-300 leading-relaxed">
                        Tu cuenta HYMKOORA almacena de forma privada tu nombre, nombre de usuario, correo verificado, equipos/competiciones favoritas y preferencias de alertas deportivas. Nunca compartimos ni vendemos tu correo electrónico y puedes eliminar tu cuenta en cualquier momento desde Mi perfil.
                      </div>
                    )}
                  </div>

                  {activeError && (
                    <div className="rounded-lg bg-red-500/10 border border-red-500/35 px-3 py-2.5 text-xs text-red-200 leading-relaxed">
                      {activeError}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={busy || sendingCode}
                    className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#0066ff] hover:bg-[#00a3ff] disabled:opacity-60 text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    {(busy || sendingCode) && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>CREAR CUENTA</span>
                  </button>
                </form>
              )}
            </section>
          )}

          {/* TAB 4: RECUPERAR CONTRASEÑA */}
          {activeTab === 'reset' && (
            <section className="max-w-xl mx-auto rounded-xl bg-[#0a1222] border border-[#1d2c4a] p-5 sm:p-6 space-y-4">
              <div className="space-y-1">
                <h2 className="text-base sm:text-lg font-display font-bold text-white">
                  Recuperar contraseña
                </h2>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Introduce el correo electrónico asociado a tu cuenta HYMKOORA y te enviaremos un enlace seguro para restablecer tu contraseña.
                </p>
              </div>

              <form onSubmit={handleResetSubmit} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-200 mb-1.5">
                    Correo electrónico
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      maxLength={180}
                      value={resetEmail}
                      onChange={(e) => {
                        setFormError(null);
                        setResetSuccessEmail(null);
                        setResetEmail(e.target.value);
                      }}
                      placeholder="tu.correo@gmail.com"
                      className="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-lg bg-[#05080f] border border-[#1d2c4a] focus:border-[#00a3ff] focus:outline-none text-sm text-white placeholder:text-slate-500"
                    />
                  </div>
                </div>

                {activeError && (
                  <div className="rounded-lg bg-red-500/10 border border-red-500/35 px-3 py-2.5 text-xs text-red-200 leading-relaxed">
                    {activeError}
                  </div>
                )}

                {resetSuccessEmail && (
                  <div className="rounded-lg bg-[#0066ff]/15 border border-[#00a3ff]/40 px-3 py-3 text-xs text-sky-100 flex items-start gap-2.5 leading-relaxed">
                    <CheckCircle2 className="w-4 h-4 text-[#00a3ff] shrink-0 mt-0.5" />
                    <span>
                      Enlace enviado a <strong>{resetSuccessEmail}</strong>. Abre el mensaje en tu bandeja de Gmail, Outlook o Hotmail (o en Spam) para elegir una nueva contraseña.
                    </span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#0066ff] hover:bg-[#00a3ff] disabled:opacity-60 text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors"
                >
                  {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                  <span>Enviar enlace de recuperación</span>
                </button>
              </form>
            </section>
          )}

          {/* TAB 5: MI PERFIL */}
          {activeTab === 'profile' && (
            !user ? (
              <section className="rounded-xl bg-[#0a1222] border border-[#1d2c4a] p-6 space-y-4">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#0066ff]/15 border border-[#00a3ff]/35 text-[#00a3ff] flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <h2 className="text-base font-display font-bold text-white">
                      Inicia sesión para ver Mi perfil
                    </h2>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      Desde Mi perfil podrás cambiar tu fotografía, editar tu nombre de usuario, consultar tus partidos favoritos, guardar equipos y competiciones y configurar tus alertas.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() => switchTab('login')}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0066ff] hover:bg-[#00a3ff] text-white text-xs font-bold inline-flex items-center gap-2"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>Ir a Iniciar sesión</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => switchTab('create')}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#05080f] border border-[#1d2c4a] hover:border-[#00a3ff] text-white text-xs font-semibold inline-flex items-center gap-2"
                  >
                    <UserPlus className="w-4 h-4 text-[#00a3ff]" />
                    <span>Crear una nueva cuenta</span>
                  </button>
                </div>
              </section>
            ) : (
              <div className="space-y-4">
                {/* Summary + Cloud Sync */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                  <section className="lg:col-span-2 rounded-xl bg-[#0a1222] border border-[#1d2c4a] p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div className="flex items-center gap-3.5 min-w-0">
                        {user.photoURL ? (
                          <img
                            src={user.photoURL}
                            alt={displayFullName}
                            referrerPolicy="no-referrer"
                            className="w-16 h-16 rounded-full object-cover border-2 border-[#00a3ff] bg-[#05080f]"
                          />
                        ) : (
                          <div className="w-16 h-16 rounded-full bg-[#0066ff]/20 border-2 border-[#00a3ff] text-[#00a3ff] font-display font-bold text-xl flex items-center justify-center">
                            {displayFullName.slice(0, 1).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0 space-y-0.5">
                          <h2 className="text-base sm:text-lg font-display font-bold text-white truncate">
                            {displayFullName}
                          </h2>
                          {displayUsername && (
                            <div className="text-xs font-mono text-[#00a3ff] truncate">
                              @{displayUsername}
                            </div>
                          )}
                          {user.email && (
                            <p className="text-xs text-slate-300 truncate">{user.email}</p>
                          )}
                          <div className="pt-1 flex flex-wrap items-center gap-2 text-[11px]">
                            <span className="inline-flex items-center gap-1 text-[#00a3ff] font-medium">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>{providerLabel(user.providerData?.[0]?.providerId)}</span>
                            </span>
                            {isAccountVerified && (
                              <span className="inline-flex items-center gap-1 text-emerald-300 font-medium">
                                · Correo verificado
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {pinEnabled && (
                          <button
                            type="button"
                            onClick={lockWithPin}
                            className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#05080f] hover:bg-[#101c33] border border-[#00a3ff]/40 text-xs font-semibold text-[#00a3ff] inline-flex items-center gap-1.5 transition-colors"
                          >
                            <Lock className="w-3.5 h-3.5" />
                            <span>Bloquear con PIN</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => switchTab('logout')}
                          className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#141f35] hover:bg-red-500/15 border border-[#2b3c5c] hover:border-red-400/50 text-xs font-semibold text-slate-200 hover:text-red-200 inline-flex items-center gap-1.5 transition-colors"
                        >
                          <LogOut className="w-3.5 h-3.5" />
                          <span>Cerrar sesión</span>
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-3 pt-3 border-t border-[#1d2c4a]">
                      <div className="rounded-lg bg-[#05080f] border border-[#1d2c4a] p-3">
                        <div className="text-[11px] text-slate-400">Equipos favoritos</div>
                        <div className="text-xl font-mono font-bold text-white mt-0.5 tabular-nums">
                          {favoriteTeamIds.length}
                        </div>
                      </div>
                      <div className="rounded-lg bg-[#05080f] border border-[#1d2c4a] p-3">
                        <div className="text-[11px] text-slate-400">Competiciones</div>
                        <div className="text-xl font-mono font-bold text-white mt-0.5 tabular-nums">
                          {favoriteLeagueIds.length}
                        </div>
                      </div>
                      <div className="rounded-lg bg-[#05080f] border border-[#1d2c4a] p-3">
                        <div className="text-[11px] text-slate-400">Partidos favoritos</div>
                        <div className="text-xl font-mono font-bold text-[#00a3ff] mt-0.5 tabular-nums">
                          {favoriteMatchIds.length}
                        </div>
                      </div>
                    </div>
                  </section>

                  <section className="rounded-xl bg-[#0a1222] border border-[#1d2c4a] p-5 space-y-3 flex flex-col justify-between">
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-xs font-bold text-white">
                        <Cloud className="w-4 h-4 text-[#00a3ff]" />
                        <span>Sincronización en la nube</span>
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        {syncedToCloud
                          ? 'Tu perfil, equipos, competiciones y alertas están sincronizados en tiempo real con Firebase.'
                          : 'Sincronizando preferencias con la nube...'}
                      </p>
                    </div>
                    <div className="space-y-2 pt-2">
                      <Link
                        to="/favoritos"
                        className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <Star className="w-3.5 h-3.5" />
                        <span>Abrir página Favoritos</span>
                      </Link>
                      <Link
                        to="/notificaciones"
                        className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-[#05080f] hover:bg-[#111e36] border border-[#1d2c4a] text-xs font-semibold text-slate-200 flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <Bell className="w-3.5 h-3.5 text-[#00a3ff]" />
                        <span>Centro de alertas</span>
                      </Link>
                    </div>
                  </section>
                </div>

                {/* Edit Profile & Photo */}
                <section className="rounded-xl bg-[#0a1222] border border-[#1d2c4a] p-5 space-y-4">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-lg bg-[#0066ff]/15 border border-[#00a3ff]/35 text-[#00a3ff] flex items-center justify-center shrink-0">
                      <Camera className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-display font-bold text-white">
                        Editar perfil, fotografía y nombre de usuario
                      </h3>
                      <p className="text-xs text-slate-400">
                        Actualiza tu foto de perfil, tu nombre completo y tu alias único (@usuario).
                      </p>
                    </div>
                  </div>

                  <form onSubmit={handleProfileSave} className="space-y-3.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-medium text-slate-300 mb-1">
                          Nombre y apellidos
                        </label>
                        <input
                          type="text"
                          required
                          maxLength={100}
                          value={editFullName}
                          onChange={(e) => setEditFullName(e.target.value)}
                          placeholder="Tu nombre completo"
                          className="w-full min-h-[42px] px-3 py-2 rounded-lg bg-[#05080f] border border-[#1d2c4a] focus:border-[#00a3ff] focus:outline-none text-sm text-white placeholder:text-slate-500"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-slate-300 mb-1">
                          Nombre de usuario
                        </label>
                        <div className="relative">
                          <AtSign className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            maxLength={30}
                            value={editUsername}
                            onChange={(e) => setEditUsername(e.target.value.replace(/\s+/g, ''))}
                            placeholder="hym_koora"
                            className="w-full min-h-[42px] pl-9 pr-3 py-2 rounded-lg bg-[#05080f] border border-[#1d2c4a] focus:border-[#00a3ff] focus:outline-none text-sm text-white placeholder:text-slate-500"
                          />
                        </div>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-slate-300 mb-1">
                        URL de fotografía (https:// o elige un avatar rápido abajo)
                      </label>
                      <div className="flex flex-wrap gap-2">
                        <input
                          type="text"
                          maxLength={500}
                          value={editPhotoUrl}
                          onChange={(e) => setEditPhotoUrl(e.target.value)}
                          placeholder="https://..."
                          className="flex-1 min-w-[220px] min-h-[42px] px-3 py-2 rounded-lg bg-[#05080f] border border-[#1d2c4a] focus:border-[#00a3ff] focus:outline-none text-sm text-white placeholder:text-slate-500"
                        />
                        {editPhotoUrl && (
                          <button
                            type="button"
                            onClick={() => setEditPhotoUrl('')}
                            className="min-h-[42px] px-3 py-2 rounded-lg bg-[#05080f] hover:bg-red-500/15 border border-[#1d2c4a] text-xs font-semibold text-slate-300 hover:text-red-200"
                          >
                            Quitar foto
                          </button>
                        )}
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        {AVATAR_PRESETS.map((preset) => (
                          <button
                            key={preset.url}
                            type="button"
                            onClick={() => setEditPhotoUrl(preset.url)}
                            className="min-h-[36px] px-2.5 py-1 rounded-lg bg-[#05080f] hover:bg-[#111e36] border border-[#1d2c4a] text-[11px] text-slate-200 inline-flex items-center gap-1.5"
                          >
                            <img src={preset.url} alt="" className="w-4 h-4 rounded-full object-cover" />
                            <span>{preset.label}</span>
                          </button>
                        ))}
                        {favoriteTeamsList.slice(0, 4).map(
                          (team) =>
                            team.logo && (
                              <button
                                key={team.id}
                                type="button"
                                onClick={() => setEditPhotoUrl(team.logo || '')}
                                className="min-h-[36px] px-2.5 py-1 rounded-lg bg-[#05080f] hover:bg-[#111e36] border border-[#1d2c4a] text-[11px] text-slate-200 inline-flex items-center gap-1.5"
                              >
                                <img
                                  src={team.logo}
                                  alt={team.name}
                                  referrerPolicy="no-referrer"
                                  className="w-4 h-4 object-contain"
                                />
                                <span>{team.name}</span>
                              </button>
                            ),
                        )}
                      </div>
                    </div>

                    {(profileErrorMsg || authError) && (
                      <div className="rounded-lg bg-red-500/10 border border-red-500/35 px-3 py-2 text-xs text-red-200">
                        {profileErrorMsg || authError}
                      </div>
                    )}

                    {profileSavedMsg && (
                      <div className="rounded-lg bg-[#0066ff]/15 border border-[#00a3ff]/40 px-3 py-2 text-xs text-sky-100 flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-[#00a3ff] shrink-0" />
                        <span>{profileSavedMsg}</span>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={busy}
                      className="min-h-[44px] px-5 py-2 rounded-xl bg-[#0066ff] hover:bg-[#00a3ff] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-2 transition-colors"
                    >
                      {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                      <span>Guardar cambios del perfil</span>
                    </button>
                  </form>
                </section>

                {/* Favorite Matches */}
                <section className="rounded-xl bg-[#0a1222] border border-[#1d2c4a] p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Star className="w-4 h-4 text-[#00a3ff]" />
                      <h3 className="text-sm font-display font-bold text-white">
                        Partidos favoritos ({favoriteMatchIds.length})
                      </h3>
                    </div>
                    <Link to="/" className="text-xs text-[#00a3ff] hover:underline font-medium">
                      Explorar partidos →
                    </Link>
                  </div>

                  {favoriteMatchIds.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      Todavía no has marcado partidos concretos como favoritos. Pulsa la estrella en cualquier encuentro para seguirlo aquí.
                    </p>
                  ) : favoriteMatchesList.length === 0 ? (
                    <p className="text-xs text-slate-300">
                      Tienes {favoriteMatchIds.length} partido(s) guardados. Los marcadores aparecerán aquí cuando estén en el calendario de hoy o reciente.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {favoriteMatchesList.map((m) => (
                        <div
                          key={m.id}
                          className="rounded-lg bg-[#05080f] border border-[#1d2c4a] p-3 flex items-center justify-between gap-3"
                        >
                          <Link to={`/partido/${m.id}`} className="min-w-0 flex-1 space-y-1">
                            <div className="text-[11px] text-[#00a3ff] truncate">
                              {m.leagueName} · {m.statusLabel || m.kickoffTime}
                            </div>
                            <div className="text-xs font-semibold text-white truncate">
                              {m.homeTeam.name} {m.homeScore ?? '-'} : {m.awayScore ?? '-'} {m.awayTeam.name}
                            </div>
                          </Link>
                          <button
                            type="button"
                            onClick={() => toggleFavoriteMatch(m.id)}
                            className="min-h-[36px] px-2.5 py-1 rounded-lg bg-[#0a1222] hover:bg-red-500/15 border border-[#1d2c4a] text-[11px] text-slate-300 hover:text-red-200 shrink-0"
                          >
                            Quitar
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* Favorite Teams & Favorite Competitions */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {/* Favorite Teams */}
                  <section className="rounded-xl bg-[#0a1222] border border-[#1d2c4a] p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-display font-bold text-white">
                        Equipos favoritos ({favoriteTeamIds.length})
                      </h3>
                      <Link to="/equipos" className="text-xs text-[#00a3ff] hover:underline">
                        Ver todos →
                      </Link>
                    </div>

                    {favoriteTeamsList.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {favoriteTeamsList.map((team) => (
                          <button
                            key={team.id}
                            type="button"
                            onClick={() => toggleFavoriteTeam(team.id)}
                            className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-[#0066ff]/15 border border-[#00a3ff]/40 text-xs text-white inline-flex items-center gap-2 hover:bg-red-500/15 hover:border-red-400/50 transition-colors"
                            title="Pulsa para quitar de favoritos"
                          >
                            <TeamBadge
                              teamId={team.id}
                              name={team.name}
                              shortCode={team.shortCode}
                              logo={team.logo}
                              size="sm"
                            />
                            <span className="font-medium">{team.name}</span>
                            <span className="text-slate-400">×</span>
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="relative">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="search"
                        value={teamQuery}
                        onChange={(e) => setTeamQuery(e.target.value)}
                        placeholder="Buscar club para añadir o quitar..."
                        className="w-full min-h-[40px] pl-9 pr-3 py-1.5 rounded-lg bg-[#05080f] border border-[#1d2c4a] focus:border-[#00a3ff] focus:outline-none text-xs text-white placeholder:text-slate-500"
                      />
                    </div>

                    <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
                      {filteredTeamsCatalog.map((team) => {
                        const selected = favoriteTeamIds.includes(team.id);
                        return (
                          <button
                            key={team.id}
                            type="button"
                            onClick={() => toggleFavoriteTeam(team.id)}
                            className={`w-full min-h-[42px] px-3 py-1.5 rounded-lg border text-left flex items-center justify-between gap-2 transition-colors ${
                              selected
                                ? 'bg-[#0066ff]/15 border-[#00a3ff]/45 text-white'
                                : 'bg-[#05080f] border-[#1d2c4a] text-slate-200 hover:border-[#0066ff]/50'
                            }`}
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              <TeamBadge
                                teamId={team.id}
                                name={team.name}
                                shortCode={team.shortCode}
                                logo={team.logo}
                                size="sm"
                              />
                              <span className="text-xs font-medium truncate">
                                {team.name}{' '}
                                <span className="text-[11px] text-slate-400">· {team.leagueName}</span>
                              </span>
                            </span>
                            <Star
                              className={`w-4 h-4 shrink-0 ${
                                selected ? 'text-[#00a3ff] fill-[#00a3ff]' : 'text-slate-500'
                              }`}
                            />
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  {/* Favorite Competitions */}
                  <section className="rounded-xl bg-[#0a1222] border border-[#1d2c4a] p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-display font-bold text-white flex items-center gap-2">
                        <Trophy className="w-4 h-4 text-[#00a3ff]" />
                        <span>Competiciones favoritas ({favoriteLeagueIds.length})</span>
                      </h3>
                      <Link to="/ligas" className="text-xs text-[#00a3ff] hover:underline">
                        Ver todas →
                      </Link>
                    </div>

                    <div className="relative">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="search"
                        value={leagueQuery}
                        onChange={(e) => setLeagueQuery(e.target.value)}
                        placeholder="Filtrar entre las 38 competiciones..."
                        className="w-full min-h-[40px] pl-9 pr-3 py-1.5 rounded-lg bg-[#05080f] border border-[#1d2c4a] focus:border-[#00a3ff] focus:outline-none text-xs text-white placeholder:text-slate-500"
                      />
                    </div>

                    <div className="max-h-72 overflow-y-auto space-y-1.5 pr-1">
                      {filteredCompetitions.map((comp) => {
                        const selected = favoriteLeagueIds.includes(comp.id);
                        return (
                          <button
                            key={comp.id}
                            type="button"
                            onClick={() => toggleFavoriteLeague(comp.id)}
                            className={`w-full min-h-[42px] px-3 py-1.5 rounded-lg border text-left flex items-center justify-between gap-2 transition-colors ${
                              selected
                                ? 'bg-[#0066ff]/15 border-[#00a3ff]/45 text-white'
                                : 'bg-[#05080f] border-[#1d2c4a] text-slate-200 hover:border-[#0066ff]/50'
                            }`}
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              <LeagueBadge
                                leagueId={comp.id}
                                name={comp.name}
                                country={comp.country}
                                countryCode={comp.countryCode}
                                logo={comp.logo}
                                size="sm"
                              />
                              <span className="text-xs font-medium truncate">
                                {comp.name}{' '}
                                <span className="text-[11px] text-slate-400">· {comp.country}</span>
                              </span>
                            </span>
                            <Star
                              className={`w-4 h-4 shrink-0 ${
                                selected ? 'text-[#00a3ff] fill-[#00a3ff]' : 'text-slate-500'
                              }`}
                            />
                          </button>
                        );
                      })}
                    </div>
                  </section>
                </div>

                {/* Query History (Historial de consultas) */}
                <section className="rounded-xl bg-[#0a1222] border border-[#1d2c4a] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-lg bg-[#0066ff]/15 border border-[#00a3ff]/35 text-[#00a3ff] flex items-center justify-center shrink-0">
                        <Clock className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="text-sm font-display font-bold text-white">
                          Historial de consultas ({queryHistory.length})
                        </h3>
                        <p className="text-xs text-slate-400">
                          Últimos partidos, equipos, jugadores y búsquedas visitadas en HYMKOORA.
                        </p>
                      </div>
                    </div>

                    {queryHistory.length > 0 && (
                      <button
                        type="button"
                        onClick={() => clearQueryHistory(user?.uid)}
                        className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#05080f] hover:bg-red-500/15 border border-[#1d2c4a] hover:border-red-400/50 text-xs font-medium text-slate-300 hover:text-red-200 inline-flex items-center gap-1.5 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Limpiar historial</span>
                      </button>
                    )}
                  </div>

                  {queryHistory.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      Todavía no hay consultas registradas en esta cuenta. Al abrir un partido, club, futbolista o realizar una búsqueda aparecerán aquí.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-1">
                      {queryHistory.slice(0, 16).map((item) => {
                        const kindLabel =
                          item.type === 'match'
                            ? 'Partido'
                            : item.type === 'team'
                              ? 'Equipo'
                              : item.type === 'player'
                                ? 'Jugador'
                                : item.type === 'league'
                                  ? 'Liga'
                                  : 'Búsqueda';
                        return (
                          <Link
                            key={item.id}
                            to={item.url}
                            className="p-3 rounded-lg bg-[#05080f] border border-[#1d2c4a] hover:border-[#00a3ff]/60 flex items-center justify-between gap-3 transition-colors"
                          >
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex items-center gap-1.5">
                                <span className="px-1.5 py-0.5 rounded bg-[#0066ff]/20 text-[#00a3ff] text-[10px] font-bold uppercase shrink-0">
                                  {kindLabel}
                                </span>
                                <span className="text-xs font-semibold text-white truncate">
                                  {item.title}
                                </span>
                              </div>
                              {item.subtitle && (
                                <div className="text-[11px] text-slate-400 truncate">
                                  {item.subtitle}
                                </div>
                              )}
                            </div>
                            <span className="text-[10px] font-mono text-slate-500 shrink-0">
                              {new Date(item.timestamp).toLocaleDateString('es-ES', {
                                day: '2-digit',
                                month: '2-digit',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </section>

                {/* Notifications Settings */}
                <section className="rounded-xl bg-[#0a1222] border border-[#1d2c4a] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-lg bg-[#0066ff]/15 border border-[#00a3ff]/35 text-[#00a3ff] flex items-center justify-center shrink-0">
                        <Bell className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="text-sm font-display font-bold text-white">
                          Configurar notificaciones
                        </h3>
                        <p className="text-xs text-slate-400">
                          Personaliza qué eventos de tus equipos y ligas favoritas generan avisos.
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={toggleSound}
                        className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#05080f] border border-[#1d2c4a] hover:border-[#00a3ff] text-xs font-semibold text-white inline-flex items-center gap-1.5"
                      >
                        {soundEnabled ? (
                          <Volume2 className="w-3.5 h-3.5 text-[#00a3ff]" />
                        ) : (
                          <VolumeX className="w-3.5 h-3.5 text-slate-400" />
                        )}
                        <span>{soundEnabled ? 'Sonido activo' : 'Silenciado'}</span>
                      </button>

                      {pushSupported && (
                        <button
                          type="button"
                          disabled={pushBusy}
                          onClick={() => void togglePushNotifications()}
                          className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                            pushEnabled && pushPermission === 'granted'
                              ? 'bg-[#0066ff] text-white'
                              : 'bg-[#05080f] border border-[#1d2c4a] text-slate-200 hover:border-[#00a3ff]'
                          }`}
                        >
                          {pushEnabled && pushPermission === 'granted' ? (
                            <Bell className="w-3.5 h-3.5" />
                          ) : (
                            <BellOff className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {pushEnabled && pushPermission === 'granted'
                              ? 'Push activas'
                              : 'Activar Push'}
                          </span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => triggerTestAlert('goal')}
                        className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#05080f] border border-[#1d2c4a] hover:border-[#00a3ff] text-xs font-semibold text-[#00a3ff] inline-flex items-center gap-1.5"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Probar alerta</span>
                      </button>
                    </div>
                  </div>

                  {pushStatusMessage && (
                    <div className="rounded-lg bg-[#0066ff]/15 border border-[#00a3ff]/40 px-3 py-2 text-xs text-sky-100 flex items-center justify-between gap-2">
                      <span>{pushStatusMessage}</span>
                      <button
                        type="button"
                        onClick={clearPushStatusMessage}
                        className="text-sky-200 hover:text-white font-bold"
                      >
                        Cerrar
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {NOTIFICATION_SWITCHES.map((item) => {
                      const enabled = Boolean(prefs[item.key]);
                      return (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() => updatePref(item.key, !enabled)}
                          className={`min-h-[56px] p-3 rounded-lg border text-left flex items-center justify-between gap-3 transition-colors ${
                            enabled
                              ? 'bg-[#0066ff]/12 border-[#00a3ff]/45 text-white'
                              : 'bg-[#05080f] border-[#1d2c4a] text-slate-300 hover:border-[#2a3f66]'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold truncate">{item.label}</div>
                            <div className="text-[11px] text-slate-400 truncate">{item.hint}</div>
                          </div>
                          <span
                            className={`w-10 h-5 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
                              enabled ? 'bg-[#0066ff] justify-end' : 'bg-[#1d2c4a] justify-start'
                            }`}
                          >
                            <span className="w-4 h-4 rounded-full bg-white shadow" />
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* Personal HYMKOORA PIN Management */}
                <section className="rounded-xl bg-[#0a1222] border border-[#1d2c4a] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-lg bg-[#0066ff]/15 border border-[#00a3ff]/35 text-[#00a3ff] flex items-center justify-center shrink-0">
                        <KeyRound className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="text-sm font-display font-bold text-white">
                          Seguridad · PIN HYMKOORA
                        </h3>
                        <p className="text-xs text-slate-400">
                          {pinEnabled
                            ? 'PIN activo: protege tu perfil en este dispositivo sin bloquear los partidos.'
                            : 'Crea un PIN numérico de 4 a 6 dígitos para bloquear tu cuenta cuando quieras.'}
                        </p>
                      </div>
                    </div>

                    {pinEnabled && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setPinSavedMsg(null);
                          void disablePin();
                        }}
                        className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#05080f] hover:bg-red-500/15 border border-[#1d2c4a] hover:border-red-400/50 text-xs font-medium text-slate-300 hover:text-red-200 inline-flex items-center gap-1.5 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Quitar PIN</span>
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-300 mb-1">
                        {pinEnabled ? 'Nuevo PIN (4–6 dígitos)' : 'Tu PIN HYMKOORA (4–6 dígitos)'}
                      </label>
                      <input
                        type="password"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        maxLength={6}
                        value={newPin}
                        onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="••••"
                        className="w-full min-h-[42px] px-3 py-2 rounded-lg bg-[#05080f] border border-[#1d2c4a] focus:border-[#00a3ff] focus:outline-none text-sm font-mono tracking-widest text-white placeholder:text-slate-500"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-slate-300 mb-1">
                        Confirmar PIN
                      </label>
                      <input
                        type="password"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        maxLength={6}
                        value={confirmPin}
                        onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="••••"
                        className="w-full min-h-[42px] px-3 py-2 rounded-lg bg-[#05080f] border border-[#1d2c4a] focus:border-[#00a3ff] focus:outline-none text-sm font-mono tracking-widest text-white placeholder:text-slate-500"
                      />
                    </div>

                    <button
                      type="button"
                      disabled={busy || newPin.length < 4}
                      onClick={() => void handleSavePin()}
                      className="min-h-[42px] px-4 py-2 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] disabled:opacity-50 text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>{pinEnabled ? 'Cambiar PIN' : 'Activar PIN'}</span>
                    </button>
                  </div>

                  {pinLocalError && (
                    <div className="rounded-lg bg-red-500/10 border border-red-500/35 px-3 py-2 text-xs text-red-200">
                      {pinLocalError}
                    </div>
                  )}

                  {pinSavedMsg && (
                    <div className="rounded-lg bg-[#0066ff]/15 border border-[#00a3ff]/40 px-3 py-2 text-xs text-sky-100 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#00a3ff] shrink-0" />
                      <span>{pinSavedMsg}</span>
                    </div>
                  )}

                  {/* Delete account zone */}
                  <div className="pt-3 border-t border-[#1d2c4a] flex flex-wrap items-center justify-between gap-3">
                    <span className="text-[11px] text-slate-400">
                      ¿Deseas eliminar permanentemente tu cuenta HYMKOORA y todos tus datos privados?
                    </span>
                    {!confirmDeleteOpen ? (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteOpen(true)}
                        className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#05080f] hover:bg-red-500/15 border border-[#1d2c4a] hover:border-red-400/50 text-xs font-semibold text-slate-300 hover:text-red-200"
                      >
                        Eliminar cuenta
                      </button>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void deleteUserAccount()}
                          className="min-h-[36px] px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold"
                        >
                          Sí, eliminar definitivamente
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteOpen(false)}
                          className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#05080f] border border-[#1d2c4a] text-xs text-slate-300"
                        >
                          Cancelar
                        </button>
                      </div>
                    )}
                  </div>
                </section>
              </div>
            )
          )}

          {/* TAB 6: CERRAR SESIÓN */}
          {activeTab === 'logout' && (
            <section className="max-w-xl mx-auto rounded-xl bg-[#0a1222] border border-[#1d2c4a] p-5 sm:p-6 space-y-4">
              {user ? (
                <>
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-red-500/15 border border-red-400/40 text-red-300 flex items-center justify-center shrink-0">
                      <LogOut className="w-5 h-5" />
                    </div>
                    <div className="space-y-1">
                      <h2 className="text-base font-display font-bold text-white">
                        Cerrar sesión de HYMKOORA
                      </h2>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        Sesión actual: <strong>{displayFullName}</strong> ({user.email || 'Cuenta HYMKOORA'}). Seguirás pudiendo ver todos los partidos y marcadores públicos sin iniciar sesión.
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2.5 pt-1">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void signOutUser()}
                      className="min-h-[44px] px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-2 transition-colors"
                    >
                      {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogOut className="w-4 h-4" />}
                      <span>Cerrar sesión ahora</span>
                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void signOutAllSessions()}
                      className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#05080f] hover:bg-[#101c33] border border-[#1d2c4a] text-slate-200 text-xs font-semibold inline-flex items-center gap-2 transition-colors"
                    >
                      <span>Cerrar sesión y limpiar bloqueo local</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => switchTab('profile')}
                      className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0066ff]/15 border border-[#00a3ff]/40 text-[#00a3ff] text-xs font-semibold"
                    >
                      Volver a Mi perfil
                    </button>
                  </div>
                </>
              ) : (
                <div className="space-y-3">
                  <h2 className="text-base font-display font-bold text-white">
                    No hay ninguna sesión activa
                  </h2>
                  <p className="text-xs text-slate-300">
                    Ya has cerrado sesión en este navegador. Inicia sesión o crea una cuenta nueva cuando quieras gestionar tu perfil.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => switchTab('login')}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-[#0066ff] hover:bg-[#00a3ff] text-white text-xs font-bold"
                    >
                      Iniciar sesión
                    </button>
                    <button
                      type="button"
                      onClick={() => switchTab('create')}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-[#05080f] border border-[#1d2c4a] text-white text-xs font-semibold"
                    >
                      Crear una nueva cuenta
                    </button>
                  </div>
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
