import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ChevronDown, Clock, Globe2, Languages, Settings } from 'lucide-react';
import { useLocale } from '../context/LocaleContext';
import { SUPPORTED_LANGUAGES, WORLD_TIMEZONE_PRESETS } from '../lib/i18n';

interface LocaleSwitcherProps {
  variant?: 'compact' | 'panel';
}

export function LocaleSwitcher({ variant = 'compact' }: LocaleSwitcherProps) {
  const {
    lang,
    setLang,
    zoneId,
    setZoneId,
    timeFormat,
    setTimeFormat,
    activeZone,
    resolvedTimeZone,
    t,
  } = useLocale();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [open]);

  if (variant === 'panel') {
    return (
      <div className="rounded-lg border border-[#0066ff]/30 bg-[#0d172a] p-2.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-300">
          <span className="inline-flex items-center gap-1.5">
            <Languages className="w-3.5 h-3.5 text-[#00a3ff]" />
            <span>{t('language')}</span>
          </span>
          <span className="font-mono text-[10px] text-[#00a3ff] uppercase">{lang}</span>
        </div>

        <div className="grid grid-cols-4 gap-1">
          {SUPPORTED_LANGUAGES.map((item) => {
            const active = item.code === lang;
            return (
              <button
                key={item.code}
                type="button"
                onClick={() => setLang(item.code)}
                title={item.nativeLabel}
                className={`min-h-[30px] px-1 rounded text-[11px] font-bold transition-colors ${
                  active
                    ? 'bg-[#0066ff] text-white'
                    : 'bg-[#05080f] text-slate-300 hover:text-white border border-[#1d2c4a]'
                }`}
              >
                {item.code.toUpperCase()}
              </button>
            );
          })}
        </div>

        <div className="space-y-1">
          <label
            htmlFor="sidebar-timezone-select"
            className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-300"
          >
            <Clock className="w-3.5 h-3.5 text-[#00a3ff]" />
            <span>{t('timezone')}</span>
          </label>
          <select
            id="sidebar-timezone-select"
            value={zoneId}
            onChange={(e) => setZoneId(e.target.value)}
            className="w-full min-h-[34px] px-2 rounded-md bg-[#05080f] border border-[#1d2c4a] text-[11px] text-white focus:outline-none focus:border-[#00a3ff]"
          >
            {WORLD_TIMEZONE_PRESETS.map((z) => (
              <option key={z.id} value={z.id}>
                {z.flag} {z.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center justify-between gap-2 pt-1">
          <div className="inline-flex rounded-md bg-[#05080f] border border-[#1d2c4a] p-0.5">
            {(['24h', '12h'] as const).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => setTimeFormat(fmt)}
                className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold transition-colors ${
                  timeFormat === fmt
                    ? 'bg-[#0066ff] text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {fmt}
              </button>
            ))}
          </div>
          <Link
            to="/configuracion"
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#00a3ff] hover:underline whitespace-nowrap"
          >
            <Settings className="w-3 h-3" />
            <span>{t('navSettings')}</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="min-h-[36px] px-2.5 py-1 rounded-lg bg-[#0d172a] hover:bg-[#14233d] border border-[#1b2c4a] hover:border-[#00a3ff]/60 text-xs font-semibold text-slate-200 hover:text-white inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
        aria-expanded={open}
        aria-label={`${t('language')} / ${t('timezone')}`}
        title={`${t('language')}: ${lang.toUpperCase()} · ${resolvedTimeZone} (${timeFormat})`}
      >
        <Globe2 className="w-3.5 h-3.5 text-[#00a3ff] shrink-0" />
        <span className="uppercase">{lang}</span>
        <span className="hidden xl:inline text-slate-400 font-mono text-[11px]">
          {activeZone.shortLabel}
        </span>
        <ChevronDown className="w-3 h-3 text-slate-400 shrink-0" />
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 rounded-xl bg-[#0a1222] border border-[#0066ff]/40 shadow-2xl p-3.5 z-50 space-y-3.5">
          <div>
            <div className="text-[11px] font-semibold text-slate-400 mb-1.5 flex items-center gap-1.5">
              <Languages className="w-3.5 h-3.5 text-[#00a3ff]" />
              <span>{t('language')}</span>
            </div>
            <div className="grid grid-cols-2 gap-1">
              {SUPPORTED_LANGUAGES.map((item) => {
                const active = item.code === lang;
                return (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => setLang(item.code)}
                    className={`min-h-[34px] px-2 py-1 rounded-lg text-xs font-medium flex items-center justify-between transition-colors ${
                      active
                        ? 'bg-[#0066ff] text-white font-semibold'
                        : 'bg-[#05080f] text-slate-200 hover:bg-[#14233d]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <span aria-hidden="true">{item.flag}</span>
                      <span className="truncate">{item.nativeLabel}</span>
                    </span>
                    {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-2.5 border-t border-[#1d2c4a] space-y-2">
            <label
              htmlFor="topnav-timezone-select"
              className="text-[11px] font-semibold text-slate-400 flex items-center gap-1.5"
            >
              <Clock className="w-3.5 h-3.5 text-[#00a3ff]" />
              <span>{t('timezone')}</span>
            </label>
            <select
              id="topnav-timezone-select"
              value={zoneId}
              onChange={(e) => setZoneId(e.target.value)}
              className="w-full min-h-[36px] px-2.5 rounded-lg bg-[#05080f] border border-[#1d2c4a] text-xs text-white focus:outline-none focus:border-[#00a3ff]"
            >
              {WORLD_TIMEZONE_PRESETS.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.flag} {z.label}
                </option>
              ))}
            </select>

            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-slate-400 truncate">{resolvedTimeZone}</span>
              <div className="inline-flex rounded-md bg-[#05080f] border border-[#1d2c4a] p-0.5 shrink-0">
                {(['24h', '12h'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setTimeFormat(fmt)}
                    className={`px-2 py-0.5 rounded text-[11px] font-mono font-bold transition-colors ${
                      timeFormat === fmt
                        ? 'bg-[#0066ff] text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {fmt === '24h' ? '24h' : '12h'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-[#1d2c4a]">
            <Link
              to="/configuracion"
              onClick={() => setOpen(false)}
              className="w-full min-h-[34px] px-3 rounded-lg bg-[#05080f] hover:bg-[#0066ff] border border-[#1d2c4a] hover:border-[#00a3ff] text-xs font-semibold text-slate-200 hover:text-white flex items-center justify-center gap-2 transition-colors"
            >
              <Settings className="w-3.5 h-3.5" />
              <span>{t('navSettings')}</span>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
