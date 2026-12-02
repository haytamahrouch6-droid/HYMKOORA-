import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  AtSign,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { sendEmailVerificationCodeApi } from '../lib/api';
import { BrandLogoMark } from './BrandLogo';
import { EmailVerificationStep } from './EmailVerificationStep';
import { PinPad } from './PinPad';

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

export function AuthModal() {
  const {
    user,
    authModalOpen,
    authModalMode,
    pinEnabled,
    busy,
    authError,
    providerGuide,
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
  } = useAuth();

  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [pinInput, setPinInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [sendingCode, setSendingCode] = useState(false);
  const [challenge, setChallenge] = useState<VerificationChallengeState | null>(null);
  const [resetSentTo, setResetSentTo] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  useEffect(() => {
    if (!authModalOpen) {
      setPinInput('');
      setLocalError(null);
      setChallenge(null);
      setResetSentTo(null);
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeAuthModal();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [authModalOpen, closeAuthModal]);

  if (!authModalOpen) return null;

  const isRegister = authModalMode === 'register';
  const isReset = authModalMode === 'reset';
  const isPinMode = authModalMode === 'pin';

  const switchMode = (next: 'login' | 'register' | 'reset' | 'pin') => {
    clearAuthError();
    setLocalError(null);
    setChallenge(null);
    setResetSentTo(null);
    if (next === 'pin') setPinInput('');
    setAuthModalMode(next);
  };

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    clearAuthError();
    if (!EMAIL_REGEX.test(email.trim())) {
      setLocalError('Introduce un correo electrónico válido.');
      return;
    }
    if (!password) {
      setLocalError('Introduce tu contraseña.');
      return;
    }
    await loginWithEmail(email, password, rememberMe);
  };

  const handleRegisterStart = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    clearAuthError();

    const cleanFullName = fullName.trim();
    const cleanUsername = username.trim().replace(/^@+/, '');
    const cleanEmail = email.trim().toLowerCase();

    if (cleanFullName.length < 2) {
      setLocalError('Escribe tu nombre y apellidos (mínimo 2 caracteres).');
      return;
    }
    if (!USERNAME_REGEX.test(cleanUsername)) {
      setLocalError(
        'El nombre de usuario debe tener entre 3 y 30 caracteres (letras, números, ".", "_" o "-").',
      );
      return;
    }
    if (!EMAIL_REGEX.test(cleanEmail)) {
      setLocalError('Introduce un correo electrónico válido (Gmail, Outlook, Hotmail, etc.).');
      return;
    }
    if (password.length < 6) {
      setLocalError('La contraseña debe tener al menos 6 caracteres.');
      return;
    }
    if (password !== confirmPassword) {
      setLocalError('Las contraseñas no coinciden. Compruébalas antes de continuar.');
      return;
    }
    if (!acceptTerms) {
      setLocalError('Debes aceptar los términos y condiciones de HYMKOORA para crear tu cuenta.');
      return;
    }

    setSendingCode(true);
    try {
      const res = await sendEmailVerificationCodeApi({
        email: cleanEmail,
        fullName: cleanFullName,
        username: cleanUsername,
      });
      setChallenge({
        email: res.email,
        fullName: cleanFullName,
        username: cleanUsername,
        password,
        providerLabel: res.providerLabel,
        expiresAt: res.expiresAt,
        resendCooldownSeconds: res.resendCooldownSeconds,
        maxAttempts: res.maxAttempts,
      });
    } catch (err) {
      setLocalError(
        err instanceof Error
          ? err.message
          : 'No se pudo enviar el código de verificación a tu correo.',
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
    if (!challenge) return;
    const ok = await registerWithEmail({
      fullName: verified.fullName,
      username: verified.username,
      email: verified.email,
      password: challenge.password,
      emailVerifiedCode: true,
      rememberMe: true,
    });
    if (ok) {
      setChallenge(null);
      setPassword('');
      setConfirmPassword('');
    }
  };

  const handleResetSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setResetSentTo(null);
    const res = await resetPassword(email);
    if (res.ok) {
      setResetSentTo(email.trim());
    }
  };

  const handlePinSubmit = async () => {
    if (!user) return;
    if (pinEnabled) {
      const ok = await verifyPin(pinInput);
      if (ok) setPinInput('');
    } else {
      const ok = await setupPin(pinInput);
      if (ok) {
        setPinInput('');
        closeAuthModal();
      }
    }
  };

  const handleCopyCallback = () => {
    if (!providerGuide?.callbackUrl) return;
    void navigator.clipboard.writeText(providerGuide.callbackUrl).then(() => {
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    });
  };

  const displayError = localError || authError;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm"
      onClick={closeAuthModal}
      role="dialog"
      aria-modal="true"
      aria-label="Acceso a cuenta HYMKOORA"
    >
      <div
        className="w-full max-w-md rounded-2xl bg-[#0a1222] border border-[#1d2c4a] shadow-2xl overflow-hidden max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-gradient-to-br from-[#05080f] via-[#0a1222] to-[#002b73] px-5 py-4 border-b border-[#1d2c4a] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <BrandLogoMark className="w-9 h-9 shrink-0 shadow ring-1 ring-[#00a3ff]/40" />
            <div className="min-w-0">
              <div className="text-base font-display font-extrabold text-white truncate">
                HYM<span className="text-[#00a3ff]">KOORA</span>
              </div>
              <p className="text-[11px] text-blue-200/90 truncate">
                {isPinMode
                  ? 'PIN HYMKOORA · Desbloqueo personal'
                  : isReset
                    ? 'Recuperar contraseña'
                    : isRegister
                      ? challenge
                        ? 'Verificación de correo (6 dígitos)'
                        : 'Crear una nueva cuenta HYMKOORA'
                      : 'Iniciar sesión en tu cuenta'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={closeAuthModal}
            className="min-h-[40px] min-w-[40px] rounded-lg bg-[#05080f]/80 hover:bg-[#05080f] text-slate-200 hover:text-white flex items-center justify-center transition-colors"
            aria-label="Cerrar ventana"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          <div className="rounded-lg bg-[#0066ff]/10 border border-[#00a3ff]/30 px-3 py-2 flex items-start gap-2 text-xs text-blue-100">
            <ShieldCheck className="w-4 h-4 text-[#00a3ff] shrink-0 mt-0.5" />
            <span>
              Puedes <strong>ver todos los partidos siempre</strong> sin cuenta. Crea tu perfil HYMKOORA para guardar favoritos, notificaciones y sincronizar tus datos.
            </span>
          </div>

          <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#05080f] border border-[#1d2c4a]">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`min-h-[38px] px-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-colors ${
                authModalMode === 'login'
                  ? 'bg-[#0066ff] text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Entrar
            </button>
            <button
              type="button"
              onClick={() => switchMode('register')}
              className={`min-h-[38px] px-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-colors ${
                authModalMode === 'register'
                  ? 'bg-[#0066ff] text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Crear cuenta
            </button>
            <button
              type="button"
              onClick={() => switchMode('reset')}
              className={`min-h-[38px] px-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-colors ${
                authModalMode === 'reset'
                  ? 'bg-[#0066ff] text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Recuperar
            </button>
            <button
              type="button"
              onClick={() => switchMode('pin')}
              className={`min-h-[38px] px-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap inline-flex items-center justify-center gap-1 transition-colors ${
                authModalMode === 'pin'
                  ? 'bg-[#0066ff] text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>PIN</span>
            </button>
          </div>

          {isPinMode ? (
            user ? (
              <div className="space-y-4">
                <div className="rounded-xl bg-[#05080f] border border-[#1d2c4a] p-3 flex items-center gap-3">
                  {user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName || 'Cuenta'}
                      referrerPolicy="no-referrer"
                      className="w-9 h-9 rounded-full object-cover border border-[#00a3ff]"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-full bg-[#0066ff]/20 text-[#00a3ff] flex items-center justify-center">
                      <Lock className="w-4 h-4" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">
                      {user.displayName || 'Mi cuenta HYMKOORA'}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {pinEnabled
                        ? 'Introduce tu PIN HYMKOORA para desbloquear tu cuenta'
                        : 'Crea tu PIN personal de 4 a 6 dígitos para Mi cuenta'}
                    </div>
                  </div>
                </div>

                <PinPad
                  value={pinInput}
                  onChange={(next) => {
                    clearAuthError();
                    setPinInput(next);
                  }}
                  onSubmit={() => void handlePinSubmit()}
                  busy={busy}
                  error={authError}
                  title="PIN HYMKOORA"
                  subtitle={
                    pinEnabled
                      ? 'Desbloqueo personal en este dispositivo'
                      : 'Elige un PIN numérico de 4 a 6 dígitos'
                  }
                  submitLabel={pinEnabled ? 'Desbloquear Mi cuenta' : 'Guardar PIN HYMKOORA'}
                />
              </div>
            ) : (
              <div className="space-y-3">
                <div className="rounded-xl bg-[#05080f] border border-[#1d2c4a] p-4 space-y-2 text-xs text-slate-300 leading-relaxed">
                  <div className="flex items-center gap-2 font-bold text-white">
                    <KeyRound className="w-4 h-4 text-[#00a3ff]" />
                    <span>Activa tu PIN personal HYMKOORA</span>
                  </div>
                  <p>
                    Inicia sesión primero con tu correo o con <strong>Google</strong> / <strong>Facebook</strong> y configura tu <strong>PIN HYMKOORA</strong> (4–6 dígitos) en la pestaña <strong>CUENTA</strong>.
                  </p>
                </div>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void signInWithGoogle()}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-white hover:bg-slate-100 disabled:opacity-60 text-slate-900 font-semibold text-sm flex items-center justify-center gap-2.5 transition-colors shadow-sm"
                >
                  {busy ? <Loader2 className="w-4 h-4 animate-spin text-slate-700" /> : <GoogleIcon />}
                  <span>Entrar con Google y usar PIN</span>
                </button>
              </div>
            )
          ) : isReset ? (
            <form onSubmit={handleResetSubmit} className="space-y-3">
              <p className="text-xs text-slate-300 leading-relaxed">
                Introduce tu correo electrónico (Gmail, Outlook, Hotmail u otro) y te enviaremos un enlace seguro para restablecer tu contraseña.
              </p>
              <div>
                <label className="block text-[11px] font-medium text-slate-300 mb-1">
                  Correo electrónico
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    maxLength={180}
                    value={email}
                    onChange={(e) => {
                      setLocalError(null);
                      setResetSentTo(null);
                      setEmail(e.target.value);
                    }}
                    placeholder="tu.correo@gmail.com"
                    className="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-lg bg-[#05080f] border border-[#1d2c4a] focus:border-[#00a3ff] focus:outline-none text-sm text-white placeholder:text-slate-500"
                  />
                </div>
              </div>

              {displayError && (
                <div className="rounded-lg bg-red-500/10 border border-red-500/35 px-3 py-2 text-xs text-red-200 leading-relaxed">
                  {displayError}
                </div>
              )}

              {resetSentTo && (
                <div className="rounded-lg bg-[#0066ff]/15 border border-[#00a3ff]/40 px-3 py-2.5 text-xs text-sky-100 flex items-start gap-2 leading-relaxed">
                  <CheckCircle2 className="w-4 h-4 text-[#00a3ff] shrink-0 mt-0.5" />
                  <span>
                    Hemos enviado un enlace seguro a <strong>{resetSentTo}</strong>. Revisa tu bandeja de entrada y correo no deseado.
                  </span>
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-[#0066ff] hover:bg-[#00a3ff] disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Enviar enlace de recuperación</span>
              </button>
            </form>
          ) : isRegister && challenge ? (
            <EmailVerificationStep
              email={challenge.email}
              fullName={challenge.fullName}
              username={challenge.username}
              providerLabel={challenge.providerLabel}
              expiresAt={challenge.expiresAt}
              resendCooldownSeconds={challenge.resendCooldownSeconds}
              maxAttempts={challenge.maxAttempts}
              busy={busy}
              onBack={() => {
                clearAuthError();
                setLocalError(null);
                setChallenge(null);
              }}
              onVerified={handleVerifiedActivate}
            />
          ) : (
            <>
              <div className="space-y-2">
                <button
                  type="button"
                  disabled={busy || sendingCode}
                  onClick={() => void signInWithGoogle()}
                  className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-white hover:bg-slate-100 disabled:opacity-60 text-slate-900 font-semibold text-sm flex items-center justify-center gap-2.5 transition-colors shadow-sm"
                >
                  {busy ? <Loader2 className="w-4 h-4 animate-spin text-slate-700" /> : <GoogleIcon />}
                  <span>{isRegister ? 'Registrarse con Google' : 'Continuar con Google'}</span>
                </button>

                <button
                  type="button"
                  disabled={busy || sendingCode}
                  onClick={() => void signInWithFacebook()}
                  className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-[#1877F2] hover:bg-[#166FE5] disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2.5 transition-colors shadow-sm"
                >
                  {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <FacebookIcon />}
                  <span>{isRegister ? 'Registrarse con Facebook' : 'Continuar con Facebook'}</span>
                </button>
              </div>

              <div className="relative flex items-center py-0.5">
                <div className="flex-grow border-t border-[#29374c]" />
                <span className="shrink mx-3 text-[11px] text-slate-400">
                  {isRegister
                    ? 'o crea cuenta con Gmail / Outlook / Hotmail'
                    : 'o inicia sesión con tu correo'}
                </span>
                <div className="flex-grow border-t border-[#29374c]" />
              </div>

              {isRegister ? (
                <form onSubmit={handleRegisterStart} className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-300 mb-1">
                      Nombre y apellidos
                    </label>
                    <div className="relative">
                      <UserIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        maxLength={100}
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Ej. Haytam Ahrouch"
                        className="w-full min-h-[42px] pl-9 pr-3 py-2 rounded-lg bg-[#05080f] border border-[#1d2c4a] focus:border-[#00a3ff] focus:outline-none text-sm text-white placeholder:text-slate-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-300 mb-1">
                      Nombre de usuario
                    </label>
                    <div className="relative">
                      <AtSign className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        maxLength={30}
                        value={username}
                        onChange={(e) => setUsername(e.target.value.replace(/\s+/g, ''))}
                        placeholder="hym_koora"
                        className="w-full min-h-[42px] pl-9 pr-3 py-2 rounded-lg bg-[#05080f] border border-[#1d2c4a] focus:border-[#00a3ff] focus:outline-none text-sm text-white placeholder:text-slate-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-300 mb-1">
                      Correo electrónico (Gmail, Outlook, Hotmail)
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="email"
                        required
                        maxLength={180}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="tu.correo@gmail.com"
                        className="w-full min-h-[42px] pl-9 pr-3 py-2 rounded-lg bg-[#05080f] border border-[#1d2c4a] focus:border-[#00a3ff] focus:outline-none text-sm text-white placeholder:text-slate-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-300 mb-1">
                        Contraseña
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type={showPassword ? 'text' : 'password'}
                          required
                          minLength={6}
                          maxLength={128}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Mín. 6 caracteres"
                          className="w-full min-h-[42px] pl-9 pr-9 py-2 rounded-lg bg-[#05080f] border border-[#1d2c4a] focus:border-[#00a3ff] focus:outline-none text-sm text-white placeholder:text-slate-500"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white"
                          aria-label={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-slate-300 mb-1">
                        Confirmar contraseña
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type={showConfirmPassword ? 'text' : 'password'}
                          required
                          minLength={6}
                          maxLength={128}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Repite contraseña"
                          className="w-full min-h-[42px] pl-9 pr-9 py-2 rounded-lg bg-[#05080f] border border-[#1d2c4a] focus:border-[#00a3ff] focus:outline-none text-sm text-white placeholder:text-slate-500"
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword((v) => !v)}
                          className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white"
                          aria-label={showConfirmPassword ? 'Ocultar confirmación' : 'Ver confirmación'}
                        >
                          {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  </div>

                  <label className="flex items-start gap-2.5 text-xs text-slate-300 cursor-pointer select-none pt-0.5">
                    <input
                      type="checkbox"
                      checked={acceptTerms}
                      onChange={(e) => setAcceptTerms(e.target.checked)}
                      className="mt-0.5 w-4 h-4 rounded border-[#1d2c4a] bg-[#05080f] text-[#0066ff] focus:ring-[#00a3ff]"
                    />
                    <span>
                      Aceptar términos y condiciones de uso y verificación por correo electrónico de HYMKOORA.
                    </span>
                  </label>

                  {displayError && (
                    <div className="rounded-lg bg-red-500/10 border border-red-500/35 px-3 py-2 text-xs text-red-200 leading-relaxed">
                      {displayError}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={busy || sendingCode}
                    className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-[#0066ff] hover:bg-[#00a3ff] disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors"
                  >
                    {(busy || sendingCode) && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>CREAR CUENTA</span>
                  </button>
                </form>
              ) : (
                <form onSubmit={handleLoginSubmit} className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-300 mb-1">
                      Correo electrónico
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="email"
                        required
                        maxLength={180}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="hymkoora@gmail.com"
                        className="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-lg bg-[#05080f] border border-[#1d2c4a] focus:border-[#00a3ff] focus:outline-none text-sm text-white placeholder:text-slate-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-300 mb-1">
                      Contraseña
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        maxLength={128}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Tu contraseña"
                        className="w-full min-h-[44px] pl-9 pr-10 py-2 rounded-lg bg-[#05080f] border border-[#1d2c4a] focus:border-[#00a3ff] focus:outline-none text-sm text-white placeholder:text-slate-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white"
                        aria-label={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-xs">
                    <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="w-4 h-4 rounded border-[#1d2c4a] bg-[#05080f] text-[#0066ff] focus:ring-[#00a3ff]"
                      />
                      <span>Recordar sesión</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => switchMode('reset')}
                      className="text-[#00a3ff] hover:underline font-medium"
                    >
                      Recuperar contraseña
                    </button>
                  </div>

                  {displayError && (
                    <div className="rounded-lg bg-red-500/10 border border-red-500/35 px-3 py-2 text-xs text-red-200 leading-relaxed">
                      {displayError}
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
                            Pulsa <strong>Añadir nuevo proveedor → Correo electrónico / contraseña</strong> y actívalo.
                          </li>
                        </ol>
                      )}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-[#0066ff] hover:bg-[#00a3ff] disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors"
                  >
                    {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>INICIAR SESIÓN</span>
                  </button>
                </form>
              )}
            </>
          )}

          <div className="pt-2 border-t border-[#1d2c4a] flex items-center justify-between text-[11px] text-slate-400">
            <span>Gestor completo de perfil y favoritos</span>
            <Link
              to="/cuenta"
              onClick={closeAuthModal}
              className="text-[#00a3ff] hover:underline font-semibold"
            >
              Abrir pestaña CUENTA →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
