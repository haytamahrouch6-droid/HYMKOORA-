import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Loader2,
  MailCheck,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import {
  sendEmailVerificationCodeApi,
  verifyEmailVerificationCodeApi,
} from '../lib/api';

interface EmailVerificationStepProps {
  email: string;
  fullName: string;
  username: string;
  providerLabel: string;
  expiresAt: number;
  resendCooldownSeconds?: number;
  maxAttempts?: number;
  busy: boolean;
  onBack: () => void;
  onVerified: (result: {
    activationToken: string;
    email: string;
    fullName: string;
    username: string;
  }) => Promise<void>;
}

function formatCountdown(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function EmailVerificationStep({
  email,
  fullName,
  username,
  providerLabel,
  expiresAt,
  resendCooldownSeconds = 60,
  maxAttempts = 5,
  busy,
  onBack,
  onVerified,
}: EmailVerificationStepProps) {
  const [code, setCode] = useState('');
  const [currentExpiresAt, setCurrentExpiresAt] = useState(expiresAt);
  const [secondsLeft, setSecondsLeft] = useState(() =>
    Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000)),
  );
  const [resendCooldown, setResendCooldown] = useState(resendCooldownSeconds);
  const [remainingAttempts, setRemainingAttempts] = useState(maxAttempts);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    setCurrentExpiresAt(expiresAt);
    setSecondsLeft(Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000)));
  }, [expiresAt]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSecondsLeft(Math.max(0, Math.ceil((currentExpiresAt - Date.now()) / 1000)));
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [currentExpiresAt]);

  const isExpired = secondsLeft <= 0;
  const isLocked = remainingAttempts <= 0;
  const working = busy || submitting || resending;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    const cleaned = code.replace(/\D/g, '');
    if (cleaned.length !== 6) {
      setErrorMsg('Introduce el código completo de 6 dígitos que enviamos a tu correo.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await verifyEmailVerificationCodeApi({ email, code: cleaned });
      await onVerified({
        activationToken: res.activationToken,
        email: res.email,
        fullName: res.fullName,
        username: res.username,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo comprobar el código.';
      setErrorMsg(msg);
      const match = msg.match(/Te quedan (\d+) intento/i);
      if (match) {
        setRemainingAttempts(Number(match[1]));
      } else if (/agotaron los 5 intentos|máximo de intentos/i.test(msg)) {
        setRemainingAttempts(0);
      } else if (/caducado/i.test(msg)) {
        setSecondsLeft(0);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (resendCooldown > 0 || working) return;
    setErrorMsg(null);
    setInfoMsg(null);
    setResending(true);
    try {
      const res = await sendEmailVerificationCodeApi({ email, fullName, username });
      setCurrentExpiresAt(res.expiresAt);
      setSecondsLeft(Math.max(0, Math.ceil((res.expiresAt - Date.now()) / 1000)));
      setResendCooldown(res.resendCooldownSeconds);
      setRemainingAttempts(res.maxAttempts);
      setCode('');
      setInfoMsg(
        `Hemos enviado un nuevo código de 6 dígitos a ${res.email}. Caduca en 8 minutos.`,
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'No se pudo reenviar el código en este momento.',
      );
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl bg-[#05080f] border border-[#0066ff]/50 p-4 space-y-2.5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#0066ff]/20 border border-[#00a3ff]/40 text-[#00a3ff] flex items-center justify-center shrink-0">
              <MailCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-display font-bold text-white">
                Verifica tu cuenta de HYMKOORA
              </h3>
              <p className="text-xs text-slate-300 mt-0.5 break-words">
                Enviamos un código de 6 dígitos a{' '}
                <strong className="text-white">{email}</strong> ({providerLabel}).
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-2 border-t border-[#1d2c4a] text-[11px] text-slate-300">
          <span className="inline-flex items-center gap-1.5">
            <Clock className={`w-3.5 h-3.5 ${isExpired ? 'text-red-400' : 'text-[#00a3ff]'}`} />
            <span>
              Caducidad:{' '}
              <strong className={`font-mono tabular-nums ${isExpired ? 'text-red-300' : 'text-white'}`}>
                {isExpired ? 'Caducado (00:00)' : formatCountdown(secondsLeft)}
              </strong>
            </span>
          </span>
          <span className="text-slate-600" aria-hidden="true">·</span>
          <span>
            Intentos disponibles:{' '}
            <strong className={`font-mono tabular-nums ${remainingAttempts <= 1 ? 'text-amber-300' : 'text-white'}`}>
              {remainingAttempts}/{maxAttempts}
            </strong>
          </span>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <div>
          <label
            htmlFor="hymkoora-verify-code"
            className="block text-xs font-semibold text-slate-200 mb-1.5"
          >
            Código de verificación (6 dígitos)
          </label>
          <input
            id="hymkoora-verify-code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            disabled={working}
            onChange={(e) => {
              setErrorMsg(null);
              setCode(e.target.value.replace(/\D/g, '').slice(0, 6));
            }}
            placeholder="000000"
            className="w-full min-h-[52px] px-4 py-2 rounded-xl bg-[#05080f] border border-[#1d2c4a] focus:border-[#00a3ff] focus:outline-none text-center font-mono text-2xl font-extrabold tracking-[0.5em] text-white placeholder:text-slate-600"
          />
          <p className="text-[11px] text-slate-400 mt-1.5">
            Revisa tu bandeja de entrada de Gmail, Outlook o Hotmail (y la carpeta de Spam o Correo no deseado si tarda unos segundos).
          </p>
        </div>

        {errorMsg && (
          <div className="rounded-lg bg-red-500/10 border border-red-500/40 px-3 py-2.5 text-xs text-red-200 flex items-start gap-2 leading-relaxed">
            <ShieldAlert className="w-4 h-4 text-red-300 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {infoMsg && (
          <div className="rounded-lg bg-[#0066ff]/15 border border-[#00a3ff]/40 px-3 py-2.5 text-xs text-sky-100 flex items-start gap-2 leading-relaxed">
            <CheckCircle2 className="w-4 h-4 text-[#00a3ff] shrink-0 mt-0.5" />
            <span>{infoMsg}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={working || code.length !== 6 || isExpired || isLocked}
          className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#0066ff] hover:bg-[#00a3ff] disabled:opacity-50 text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors"
        >
          {working && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>ACTIVAR CUENTA HYMKOORA</span>
        </button>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <button
            type="button"
            disabled={working}
            onClick={onBack}
            className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#05080f] hover:bg-[#101c33] border border-[#1d2c4a] text-xs font-medium text-slate-300 hover:text-white inline-flex items-center gap-1.5 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Editar datos</span>
          </button>

          <button
            type="button"
            disabled={working || resendCooldown > 0}
            onClick={() => void handleResend()}
            className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-[#05080f] hover:bg-[#101c33] disabled:opacity-50 border border-[#0066ff]/40 text-xs font-semibold text-[#00a3ff] inline-flex items-center gap-1.5 transition-colors"
          >
            {resending ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" />
            )}
            <span>
              {resendCooldown > 0
                ? `Reenviar código (${resendCooldown}s)`
                : 'Reenviar código'}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
}
