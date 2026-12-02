import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, '..', '.data');
const PIN_STORE_PATH = path.join(DATA_DIR, 'admin-pin.json');

interface StoredAdminPin {
  salt: string;
  hash: string;
  updatedAt: string;
}

interface RateLimitEntry {
  failures: number;
  blockedUntil: number;
}

const SESSION_SECRET: Buffer = (() => {
  const envSecret = (process.env.ADMIN_SESSION_SECRET ?? '').trim();
  if (envSecret.length >= 16) {
    return crypto.createHash('sha256').update(envSecret).digest();
  }
  return crypto.randomBytes(32);
})();

const TOKEN_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours
const MAX_FAILURES = 5;
const BLOCK_DURATION_MS = 3 * 60 * 1000; // 3 minutes

const revokedTokenIds = new Set<string>();
const rateLimits = new Map<string, RateLimitEntry>();

export function isValidAdminPinFormat(pin: unknown): pin is string {
  return typeof pin === 'string' && /^\d{4,8}$/.test(pin);
}

function getEnvConfiguredPin(): string | null {
  const raw = (process.env.ADMIN_HYMKOORA_PIN ?? '').trim();
  if (!raw || raw === 'MY_ADMIN_PIN') return null;
  return isValidAdminPinFormat(raw) ? raw : null;
}

function readStoredAdminPin(): StoredAdminPin | null {
  try {
    if (!fs.existsSync(PIN_STORE_PATH)) return null;
    const raw = fs.readFileSync(PIN_STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoredAdminPin>;
    if (
      typeof parsed.salt === 'string' &&
      /^[a-f0-9]{32,64}$/.test(parsed.salt) &&
      typeof parsed.hash === 'string' &&
      /^[a-f0-9]{128}$/.test(parsed.hash)
    ) {
      return {
        salt: parsed.salt,
        hash: parsed.hash,
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

function writeStoredAdminPin(pin: string): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(pin, salt, 64).toString('hex');
  const payload: StoredAdminPin = {
    salt,
    hash,
    updatedAt: new Date().toISOString(),
  };
  const tmpPath = `${PIN_STORE_PATH}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2), { mode: 0o600 });
  fs.renameSync(tmpPath, PIN_STORE_PATH);
}

function timingSafeMatchString(a: string, b: string): boolean {
  const da = crypto.createHash('sha256').update(a).digest();
  const db = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(da, db);
}

export function getAdminPinStatus(): {
  configured: boolean;
  source: 'env' | 'claimed' | 'unclaimed';
} {
  if (getEnvConfiguredPin()) {
    return { configured: true, source: 'env' };
  }
  if (readStoredAdminPin()) {
    return { configured: true, source: 'claimed' };
  }
  return { configured: false, source: 'unclaimed' };
}

export function checkPinRateLimit(clientKey: string): { allowed: boolean; retryAfterSec?: number } {
  const now = Date.now();
  const entry = rateLimits.get(clientKey);
  if (!entry) return { allowed: true };
  if (entry.blockedUntil > now) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((entry.blockedUntil - now) / 1000)),
    };
  }
  if (entry.blockedUntil > 0 && entry.blockedUntil <= now) {
    rateLimits.delete(clientKey);
  }
  return { allowed: true };
}

function recordPinFailure(clientKey: string): void {
  const now = Date.now();
  const prev = rateLimits.get(clientKey);
  const failures = (prev?.failures ?? 0) + 1;
  rateLimits.set(clientKey, {
    failures,
    blockedUntil: failures >= MAX_FAILURES ? now + BLOCK_DURATION_MS : 0,
  });
}

function clearPinFailures(clientKey: string): void {
  rateLimits.delete(clientKey);
}

export function issueAdminBearerToken(): { token: string; expiresAt: number } {
  const iat = Date.now();
  const exp = iat + TOKEN_TTL_MS;
  const payload = {
    role: 'hymkoora-admin',
    jti: crypto.randomUUID(),
    iat,
    exp,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');
  return { token: `${encodedPayload}.${sig}`, expiresAt: exp };
}

export function verifyAdminBearerHeader(authHeader: string | undefined): {
  valid: boolean;
  jti?: string;
  expiresAt?: number;
} {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return { valid: false };
  }
  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 2) return { valid: false };
  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return { valid: false };

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');

  const bufA = Buffer.from(providedSig, 'utf8');
  const bufB = Buffer.from(expectedSig, 'utf8');
  if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) {
    return { valid: false };
  }

  try {
    const parsed = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8')) as {
      role?: string;
      jti?: string;
      exp?: number;
    };
    if (
      parsed.role !== 'hymkoora-admin' ||
      typeof parsed.jti !== 'string' ||
      typeof parsed.exp !== 'number'
    ) {
      return { valid: false };
    }
    if (Date.now() > parsed.exp || revokedTokenIds.has(parsed.jti)) {
      return { valid: false };
    }
    return { valid: true, jti: parsed.jti, expiresAt: parsed.exp };
  } catch {
    return { valid: false };
  }
}

export function revokeAdminBearerHeader(authHeader: string | undefined): void {
  const verified = verifyAdminBearerHeader(authHeader);
  if (verified.valid && verified.jti) {
    revokedTokenIds.add(verified.jti);
  }
}

export function claimOrUpdateAdminPin(
  pin: string,
  authHeader: string | undefined,
):
  | { ok: true; token: string; expiresAt: number; source: 'claimed' }
  | { ok: false; status: number; error: string } {
  if (getEnvConfiguredPin()) {
    return {
      ok: false,
      status: 403,
      error: 'El PIN administrador está bloqueado por la variable de entorno del servidor.',
    };
  }
  if (!isValidAdminPinFormat(pin)) {
    return {
      ok: false,
      status: 400,
      error: 'El PIN administrador debe tener entre 4 y 8 dígitos numéricos.',
    };
  }

  const existing = readStoredAdminPin();
  if (existing) {
    const session = verifyAdminBearerHeader(authHeader);
    if (!session.valid) {
      return {
        ok: false,
        status: 409,
        error: 'El PIN de administrador ya ha sido configurado. Inicia sesión con el PIN actual para cambiarlo.',
      };
    }
  }

  writeStoredAdminPin(pin);
  const { token, expiresAt } = issueAdminBearerToken();
  return { ok: true, token, expiresAt, source: 'claimed' };
}

export function verifyAdminPinAttempt(
  pin: string,
  clientKey: string,
):
  | { ok: true; token: string; expiresAt: number; source: 'env' | 'claimed' }
  | { ok: false; status: number; error: string } {
  const limit = checkPinRateLimit(clientKey);
  if (!limit.allowed) {
    return {
      ok: false,
      status: 429,
      error: `Demasiados intentos fallidos. Espera ${limit.retryAfterSec} segundos antes de volver a intentarlo.`,
    };
  }

  if (!isValidAdminPinFormat(pin)) {
    recordPinFailure(clientKey);
    return { ok: false, status: 400, error: 'Introduce un PIN numérico válido (4 a 8 dígitos).' };
  }

  const envPin = getEnvConfiguredPin();
  if (envPin) {
    if (timingSafeMatchString(pin, envPin)) {
      clearPinFailures(clientKey);
      const { token, expiresAt } = issueAdminBearerToken();
      return { ok: true, token, expiresAt, source: 'env' };
    }
    recordPinFailure(clientKey);
    return { ok: false, status: 401, error: 'PIN administrador HYMKOORA incorrecto.' };
  }

  const stored = readStoredAdminPin();
  if (!stored) {
    return {
      ok: false,
      status: 404,
      error: 'Todavía no hay ningún PIN de administrador configurado en el servidor.',
    };
  }

  const candidateBuf = crypto.scryptSync(pin, stored.salt, 64);
  const expectedBuf = Buffer.from(stored.hash, 'hex');
  if (candidateBuf.length === expectedBuf.length && crypto.timingSafeEqual(candidateBuf, expectedBuf)) {
    clearPinFailures(clientKey);
    const { token, expiresAt } = issueAdminBearerToken();
    return { ok: true, token, expiresAt, source: 'claimed' };
  }

  recordPinFailure(clientKey);
  return { ok: false, status: 401, error: 'PIN administrador HYMKOORA incorrecto.' };
}
