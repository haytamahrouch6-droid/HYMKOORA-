import { useEffect } from 'react';
import { Delete, Loader2, Lock } from 'lucide-react';

interface PinPadProps {
  value: string;
  onChange: (next: string) => void;
  onSubmit: () => void;
  maxLength?: number;
  minLength?: number;
  busy?: boolean;
  error?: string | null;
  submitLabel?: string;
  title?: string;
  subtitle?: string;
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

export function PinPad({
  value,
  onChange,
  onSubmit,
  maxLength = 6,
  minLength = 4,
  busy = false,
  error,
  submitLabel = 'Confirmar PIN',
  title = 'PIN HYMKOORA',
  subtitle = 'Introduce tu PIN personal de 4 a 6 dígitos',
}: PinPadProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      if (/^\d$/.test(e.key) && value.length < maxLength) {
        onChange(`${value}${e.key}`);
      } else if (e.key === 'Backspace') {
        onChange(value.slice(0, -1));
      } else if (e.key === 'Enter' && value.length >= minLength && !busy) {
        onSubmit();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [value, onChange, onSubmit, maxLength, minLength, busy]);

  const appendDigit = (digit: string) => {
    if (busy || value.length >= maxLength) return;
    onChange(`${value}${digit}`);
  };

  const handleBackspace = () => {
    if (busy || value.length === 0) return;
    onChange(value.slice(0, -1));
  };

  return (
    <div className="space-y-4">
      <div className="text-center space-y-1">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#0066ff]/15 border border-[#00a3ff]/35 text-[11px] font-bold text-[#00a3ff]">
          <Lock className="w-3 h-3" />
          <span>{title}</span>
        </div>
        <p className="text-xs text-slate-300">{subtitle}</p>
      </div>

      {/* Masked PIN Dots */}
      <div className="flex items-center justify-center gap-2.5 py-1">
        {Array.from({ length: maxLength }).map((_, idx) => {
          const filled = idx < value.length;
          return (
            <span
              key={idx}
              className={`w-9 h-10 rounded-lg border flex items-center justify-center font-mono text-lg font-bold transition-colors ${
                filled
                  ? 'bg-[#0066ff]/20 border-[#00a3ff] text-[#f5c451]'
                  : idx < minLength
                    ? 'bg-[#0a1222] border-[#1d2c4a] text-slate-600'
                    : 'bg-[#05080f] border-[#1d2c4a] text-slate-700'
              }`}
            >
              {filled ? '•' : ''}
            </span>
          );
        })}
      </div>

      {error && (
        <div className="rounded-lg bg-red-500/10 border border-red-500/35 px-3 py-2 text-xs text-red-200 text-center">
          {error}
        </div>
      )}

      {/* Tactile Numeric Keypad */}
      <div className="grid grid-cols-3 gap-2 max-w-[260px] mx-auto">
        {KEYS.map((digit) => (
          <button
            key={digit}
            type="button"
            disabled={busy || value.length >= maxLength}
            onClick={() => appendDigit(digit)}
            className="min-h-[46px] rounded-xl bg-[#0a1222] hover:bg-[#101c33] active:scale-95 border border-[#1d2c4a] hover:border-[#00a3ff]/60 text-base font-mono font-bold text-white transition-all disabled:opacity-50"
          >
            {digit}
          </button>
        ))}

        <button
          type="button"
          disabled={busy || value.length === 0}
          onClick={() => onChange('')}
          className="min-h-[46px] rounded-xl bg-[#05080f] hover:bg-[#101c33] border border-[#1d2c4a] text-[11px] font-semibold text-slate-300 transition-colors disabled:opacity-40"
        >
          Borrar
        </button>

        <button
          type="button"
          disabled={busy || value.length >= maxLength}
          onClick={() => appendDigit('0')}
          className="min-h-[46px] rounded-xl bg-[#0a1222] hover:bg-[#101c33] active:scale-95 border border-[#1d2c4a] hover:border-[#00a3ff]/60 text-base font-mono font-bold text-white transition-all disabled:opacity-50"
        >
          0
        </button>

        <button
          type="button"
          disabled={busy || value.length === 0}
          onClick={handleBackspace}
          aria-label="Eliminar último dígito"
          className="min-h-[46px] rounded-xl bg-[#05080f] hover:bg-[#101c33] border border-[#1d2c4a] text-slate-300 hover:text-white flex items-center justify-center transition-colors disabled:opacity-40"
        >
          <Delete className="w-4 h-4" />
        </button>
      </div>

      <button
        type="button"
        disabled={busy || value.length < minLength}
        onClick={onSubmit}
        className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-[#0066ff] hover:bg-[#00a3ff] disabled:opacity-50 text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors"
      >
        {busy && <Loader2 className="w-4 h-4 animate-spin" />}
        <span>{submitLabel}</span>
      </button>
    </div>
  );
}
