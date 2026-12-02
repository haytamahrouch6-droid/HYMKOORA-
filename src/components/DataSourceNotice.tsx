import { AlertTriangle, Database, RefreshCw, Wifi, WifiOff } from 'lucide-react';
import { useLocale } from '../context/LocaleContext';
import { useOfflineMode } from '../hooks/useOnlineStatus';
import type { DataSourceMode } from '../types/football';

interface DataSourceNoticeProps {
  source: DataSourceMode;
  notice?: string;
  updatedAt?: string;
  onRefresh?: () => void;
  refreshing?: boolean;
}

export function DataSourceNotice({
  source,
  notice,
  updatedAt,
  onRefresh,
  refreshing,
}: DataSourceNoticeProps) {
  const { isOffline } = useOfflineMode();
  const { resolvedTimeZone, intlLocale, timeFormat, formatClockTime, t } = useLocale();

  const timeText = updatedAt ? formatClockTime(updatedAt) : null;

  const isLiveApi = !isOffline && (source === 'api-football' || source === 'espn');
  const isDatabase = !isOffline && source === 'database';
  const sourceLabel = isOffline
    ? 'SIN CONEXIÓN · Datos guardados'
    : source === 'api-football'
      ? 'ONLINE · API-FOOTBALL'
      : source === 'espn'
        ? 'ONLINE · Datos en tiempo real'
        : source === 'database'
          ? 'BASE DE DATOS · Datos guardados'
          : 'Datos no disponibles';

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 px-4 py-2 rounded-lg border text-xs ${
        isOffline
          ? 'bg-[#05080f] border-[#0066ff]/70'
          : source === 'unavailable'
            ? 'bg-amber-950/20 border-amber-500/40'
            : 'bg-[#0a1222] border-[#1d2c4a]'
      }`}
    >
      <div className="flex items-center gap-2 text-slate-300 min-w-0">
        {isOffline ? (
          <WifiOff className="w-3.5 h-3.5 text-[#00a3ff] shrink-0" />
        ) : isDatabase ? (
          <Database className="w-3.5 h-3.5 text-[#f5c451] shrink-0" />
        ) : source === 'unavailable' ? (
          <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
        ) : (
          <Wifi className="w-3.5 h-3.5 text-[#00a3ff] shrink-0" />
        )}
        <span
          className={`font-semibold shrink-0 ${
            isOffline
              ? 'text-[#00a3ff]'
              : isLiveApi
                ? 'text-[#f5c451]'
                : isDatabase
                  ? 'text-[#f5c451]'
                  : 'text-amber-400'
          }`}
        >
          {sourceLabel}
        </span>
        <span aria-hidden="true" className="text-slate-600">
          ·
        </span>
        <span className="text-slate-300 truncate">
          {isOffline
            ? notice || 'Sin conexión — Mostrando últimos partidos guardados (no son datos en directo actuales).'
            : notice ||
              (isLiveApi
                ? `Marcadores y estadísticas reales sincronizados (${resolvedTimeZone} · ${timeFormat}).`
                : isDatabase
                  ? 'Mostrando datos verificados guardados en la base de datos local.'
                  : 'Datos no disponibles en la API en este momento.')}
        </span>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        {timeText && (
          <span className="text-slate-400 font-mono tabular-nums" title={intlLocale}>
            {isOffline ? `Guardado ${timeText}` : `Actualizado ${timeText}`}
          </span>
        )}
        {onRefresh && !isOffline && (
          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 text-slate-200 hover:text-[#00a3ff] transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>{t('refreshButton')}</span>
          </button>
        )}
      </div>
    </div>
  );
}
