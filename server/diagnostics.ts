export type ProviderId = 'api-football' | 'espn' | 'flashscore' | 'server';

export interface SanitizedErrorEntry {
  id: string;
  timestamp: string;
  provider: ProviderId;
  endpoint: string;
  statusCode?: number;
  message: string;
}

export interface ProviderMetric {
  provider: ProviderId;
  totalRequests: number;
  successCount: number;
  errorCount: number;
  retries: number;
  lastLatencyMs: number | null;
  lastSuccessAt: string | null;
  lastErrorAt: string | null;
  lastErrorMessage: string | null;
}

const MAX_ERRORS = 60;
const errorRingBuffer: SanitizedErrorEntry[] = [];
let dedupedHits = 0;

const metrics = new Map<ProviderId, ProviderMetric>([
  [
    'api-football',
    {
      provider: 'api-football',
      totalRequests: 0,
      successCount: 0,
      errorCount: 0,
      retries: 0,
      lastLatencyMs: null,
      lastSuccessAt: null,
      lastErrorAt: null,
      lastErrorMessage: null,
    },
  ],
  [
    'espn',
    {
      provider: 'espn',
      totalRequests: 0,
      successCount: 0,
      errorCount: 0,
      retries: 0,
      lastLatencyMs: null,
      lastSuccessAt: null,
      lastErrorAt: null,
      lastErrorMessage: null,
    },
  ],
  [
    'flashscore',
    {
      provider: 'flashscore',
      totalRequests: 0,
      successCount: 0,
      errorCount: 0,
      retries: 0,
      lastLatencyMs: null,
      lastSuccessAt: null,
      lastErrorAt: null,
      lastErrorMessage: null,
    },
  ],
  [
    'server',
    {
      provider: 'server',
      totalRequests: 0,
      successCount: 0,
      errorCount: 0,
      retries: 0,
      lastLatencyMs: null,
      lastSuccessAt: null,
      lastErrorAt: null,
      lastErrorMessage: null,
    },
  ],
]);

function getMetric(provider: ProviderId): ProviderMetric {
  let entry = metrics.get(provider);
  if (!entry) {
    entry = {
      provider,
      totalRequests: 0,
      successCount: 0,
      errorCount: 0,
      retries: 0,
      lastLatencyMs: null,
      lastSuccessAt: null,
      lastErrorAt: null,
      lastErrorMessage: null,
    };
    metrics.set(provider, entry);
  }
  return entry;
}

export function sanitizeDiagnosticText(raw: string): string {
  return String(raw ?? '')
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]')
    .replace(/([?&](?:api_?key|key|token|secret|password|pin)=)[^&\s]+/gi, '$1[REDACTED]')
    .replace(/x-(?:apisports|rapidapi)-key:\s*\S+/gi, 'x-api-key: [REDACTED]')
    .slice(0, 220);
}

export function recordProviderSuccess(provider: ProviderId, latencyMs?: number): void {
  const m = getMetric(provider);
  m.totalRequests += 1;
  m.successCount += 1;
  if (typeof latencyMs === 'number' && Number.isFinite(latencyMs)) {
    m.lastLatencyMs = Math.max(0, Math.round(latencyMs));
  }
  m.lastSuccessAt = new Date().toISOString();
}

export function recordProviderRetry(provider: ProviderId): void {
  const m = getMetric(provider);
  m.retries += 1;
}

export function recordDedupeHit(): void {
  dedupedHits += 1;
}

export function recordProviderError(
  provider: ProviderId,
  opts: {
    endpoint: string;
    statusCode?: number;
    message: string;
    latencyMs?: number;
  },
): void {
  const m = getMetric(provider);
  const nowIso = new Date().toISOString();
  const safeMsg = sanitizeDiagnosticText(opts.message || 'Error desconocido');
  const safeEndpoint = sanitizeDiagnosticText(opts.endpoint || '/');

  m.totalRequests += 1;
  m.errorCount += 1;
  if (typeof opts.latencyMs === 'number' && Number.isFinite(opts.latencyMs)) {
    m.lastLatencyMs = Math.max(0, Math.round(opts.latencyMs));
  }
  m.lastErrorAt = nowIso;
  m.lastErrorMessage = safeMsg;

  errorRingBuffer.unshift({
    id: `err_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: nowIso,
    provider,
    endpoint: safeEndpoint,
    statusCode: opts.statusCode,
    message: safeMsg,
  });

  if (errorRingBuffer.length > MAX_ERRORS) {
    errorRingBuffer.length = MAX_ERRORS;
  }
}

export function getDiagnosticsSnapshot(): {
  dedupedHits: number;
  providers: ProviderMetric[];
  recentErrors: SanitizedErrorEntry[];
} {
  return {
    dedupedHits,
    providers: Array.from(metrics.values()).map((m) => ({ ...m })),
    recentErrors: [...errorRingBuffer],
  };
}

export function clearServerDiagnostics(): number {
  const removed = errorRingBuffer.length;
  errorRingBuffer.length = 0;
  for (const m of metrics.values()) {
    m.lastErrorMessage = null;
  }
  return removed;
}
