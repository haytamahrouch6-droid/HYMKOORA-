import crypto from 'node:crypto';
import nodemailer from 'nodemailer';
import {
  deleteEmailVerificationRecord,
  getEmailVerificationRecord,
  incrementEmailVerificationAttempt,
  markEmailVerificationVerified,
  upsertEmailVerificationRecord,
} from './db.ts';

const CODE_TTL_MS = 8 * 60 * 1000; // Exact 8 minutes
const MAX_VERIFY_ATTEMPTS = 5;
const RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds between sends
const SEND_WINDOW_MS = 60 * 60 * 1000; // 1 hour window
const MAX_SENDS_PER_WINDOW = 5;
const IP_WINDOW_MS = 15 * 60 * 1000;
const MAX_IP_SENDS_PER_WINDOW = 12;
const ACTIVATION_TOKEN_TTL_MS = 15 * 60 * 1000;

const ACTIVATION_SECRET: Buffer = (() => {
  const envSecret = (process.env.AUTH_ACTIVATION_SECRET ?? process.env.ADMIN_SESSION_SECRET ?? '').trim();
  if (envSecret.length >= 16) {
    return crypto.createHash('sha256').update(envSecret).digest();
  }
  return crypto.randomBytes(32);
})();

const ipSendRate = new Map<string, { count: number; windowStart: number }>();

interface SmtpSettings {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
}

function resolveSmtpSettings(): SmtpSettings | null {
  const user = (process.env.SMTP_USER ?? '').trim();
  const pass = (process.env.SMTP_PASS ?? '').trim();
  let host = (process.env.SMTP_HOST ?? '').trim();
  const rawPort = Number((process.env.SMTP_PORT ?? '').trim() || '587');
  const port = Number.isInteger(rawPort) && rawPort > 0 && rawPort <= 65535 ? rawPort : 587;
  const secureEnv = (process.env.SMTP_SECURE ?? '').trim().toLowerCase();
  const secure = secureEnv === 'true' || port === 465;

  if (!user || !pass || user === 'MY_SMTP_USER' || pass === 'MY_SMTP_PASS') {
    return null;
  }

  if (!host) {
    const lowerUser = user.toLowerCase();
    if (lowerUser.endsWith('@gmail.com') || lowerUser.endsWith('@googlemail.com')) {
      host = 'smtp.gmail.com';
    } else if (
      /@(outlook|hotmail|live|msn)\./i.test(lowerUser) ||
      lowerUser.endsWith('@outlook.com') ||
      lowerUser.endsWith('@hotmail.com')
    ) {
      host = 'smtp-mail.outlook.com';
    } else {
      return null;
    }
  }

  const rawFrom = (process.env.SMTP_FROM ?? '').trim();
  const from = rawFrom || `HYMKOORA <${user}>`;
  return { host, port, secure, user, pass, from };
}

export function isEmailVerificationServiceConfigured(): boolean {
  return resolveSmtpSettings() !== null;
}

export function getEmailVerificationStatusPayload() {
  return {
    emailServiceConfigured: isEmailVerificationServiceConfigured(),
    codeTtlMinutes: 8,
    maxAttempts: MAX_VERIFY_ATTEMPTS,
    resendCooldownSeconds: Math.round(RESEND_COOLDOWN_MS / 1000),
    supportedProviders: ['Gmail', 'Microsoft Outlook', 'Hotmail', 'Live', 'Otros correos válidos'],
  };
}

export function normalizeEmailAddress(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim().toLowerCase() : '';
}

export function isValidEmailAddress(email: string): boolean {
  if (!email || email.length > 180) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

export function classifyEmailProvider(email: string): 'Gmail' | 'Outlook / Hotmail' | 'Correo electrónico' {
  const domain = email.split('@')[1]?.toLowerCase() ?? '';
  if (domain === 'gmail.com' || domain === 'googlemail.com') {
    return 'Gmail';
  }
  if (/^(outlook|hotmail|live|msn)\./.test(domain)) {
    return 'Outlook / Hotmail';
  }
  return 'Correo electrónico';
}

export function normalizeFullName(raw: unknown): string {
  return typeof raw === 'string' ? raw.replace(/\s+/g, ' ').trim().slice(0, 100) : '';
}

export function normalizeUsername(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim().replace(/^@+/, '').slice(0, 30) : '';
}

export function isValidUsername(username: string): boolean {
  return /^[a-zA-Z0-9._-]{3,30}$/.test(username);
}

function checkIpSendLimit(clientKey: string): { allowed: boolean; retryAfterSec?: number } {
  const now = Date.now();
  const current = ipSendRate.get(clientKey);
  if (!current || now - current.windowStart >= IP_WINDOW_MS) {
    ipSendRate.set(clientKey, { count: 1, windowStart: now });
    return { allowed: true };
  }
  if (current.count >= MAX_IP_SENDS_PER_WINDOW) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((current.windowStart + IP_WINDOW_MS - now) / 1000)),
    };
  }
  current.count += 1;
  return { allowed: true };
}

function signActivationToken(email: string, fullName: string, username: string): {
  token: string;
  expiresAt: number;
} {
  const iat = Date.now();
  const exp = iat + ACTIVATION_TOKEN_TTL_MS;
  const payload = {
    scope: 'hymkoora-email-verified',
    email,
    fullName,
    username,
    jti: crypto.randomUUID(),
    iat,
    exp,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', ACTIVATION_SECRET).update(encoded).digest('base64url');
  return { token: `${encoded}.${sig}`, expiresAt: exp };
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildVerificationEmailText(code: string): string {
  return [
    '¡Bienvenido a HYMKOORA!',
    'Gracias por crear tu cuenta.',
    `Tu código de verificación es: ${code}`,
    'Introduce este código para activar tu cuenta.',
  ].join('\n');
}

function buildVerificationEmailHtml(code: string, fullName: string): string {
  const safeName = escapeHtml(fullName);
  const safeCode = escapeHtml(code);
  return `
  <div style="margin:0;padding:24px;background:#05080f;font-family:Arial,Helvetica,sans-serif;color:#ffffff;">
    <div style="max-width:520px;margin:0 auto;background:#0a1222;border:1px solid #0066ff;border-radius:16px;overflow:hidden;">
      <div style="padding:20px 24px;background:linear-gradient(135deg,#05080f 0%,#002b73 100%);border-bottom:1px solid #1d2c4a;">
        <div style="font-size:20px;font-weight:800;letter-spacing:0.5px;color:#ffffff;">
          HYM<span style="color:#00a3ff;">KOORA</span>
        </div>
        <div style="font-size:12px;color:#93c5fd;margin-top:4px;">TODO EL FÚTBOL EN UN SOLO LUGAR</div>
      </div>
      <div style="padding:24px;line-height:1.6;color:#e2e8f0;font-size:14px;">
        <p style="margin:0 0 12px 0;font-size:16px;font-weight:700;color:#ffffff;">¡Bienvenido a HYMKOORA!</p>
        <p style="margin:0 0 14px 0;">Hola ${safeName}, gracias por crear tu cuenta.</p>
        <p style="margin:0 0 12px 0;">Tu código de verificación es:</p>
        <div style="margin:16px 0;padding:16px;border-radius:12px;background:#05080f;border:1px solid #00a3ff;text-align:center;font-family:'Courier New',monospace;font-size:32px;font-weight:800;letter-spacing:8px;color:#ffffff;">
          ${safeCode}
        </div>
        <p style="margin:0 0 12px 0;">Introduce este código para activar tu cuenta.</p>
        <p style="margin:0;font-size:12px;color:#94a3b8;">Este código caduca en 8 minutos. Si no solicitaste esta cuenta, puedes ignorar este mensaje.</p>
      </div>
    </div>
  </div>`;
}

export async function sendEmailVerificationCode(params: {
  email: unknown;
  fullName: unknown;
  username: unknown;
  clientKey: string;
}): Promise<
  | {
      ok: true;
      email: string;
      expiresAt: number;
      expiresInSeconds: number;
      resendCooldownSeconds: number;
      maxAttempts: number;
      providerLabel: string;
    }
  | { ok: false; status: number; error: string; retryAfterSec?: number }
> {
  const email = normalizeEmailAddress(params.email);
  const fullName = normalizeFullName(params.fullName);
  const username = normalizeUsername(params.username);

  if (fullName.length < 2) {
    return { ok: false, status: 400, error: 'Introduce tu nombre y apellidos (mínimo 2 caracteres).' };
  }
  if (!isValidUsername(username)) {
    return {
      ok: false,
      status: 400,
      error: 'El nombre de usuario debe tener entre 3 y 30 caracteres (letras, números, ".", "_" o "-").',
    };
  }
  if (!isValidEmailAddress(email)) {
    return { ok: false, status: 400, error: 'Introduce un correo electrónico válido (Gmail, Outlook, Hotmail, etc.).' };
  }

  const smtp = resolveSmtpSettings();
  if (!smtp) {
    return {
      ok: false,
      status: 503,
      error:
        'El envío real de correos todavía no está configurado en el servidor. Añade SMTP_HOST, SMTP_USER y SMTP_PASS (por ejemplo tu contraseña de aplicación de Gmail o Outlook) en Secrets para enviar códigos de 6 dígitos.',
    };
  }

  const ipCheck = checkIpSendLimit(params.clientKey);
  if (!ipCheck.allowed) {
    return {
      ok: false,
      status: 429,
      retryAfterSec: ipCheck.retryAfterSec,
      error: `Demasiadas solicitudes de verificación desde tu conexión. Espera ${ipCheck.retryAfterSec} segundos.`,
    };
  }

  const now = Date.now();
  const prev = getEmailVerificationRecord(email);

  let sendCount = 1;
  let windowStartedAt = now;

  if (prev) {
    const elapsedSinceLast = now - prev.lastSentAt;
    if (elapsedSinceLast < RESEND_COOLDOWN_MS) {
      const waitSec = Math.max(1, Math.ceil((RESEND_COOLDOWN_MS - elapsedSinceLast) / 1000));
      return {
        ok: false,
        status: 429,
        retryAfterSec: waitSec,
        error: `Espera ${waitSec} segundos antes de solicitar un nuevo código de verificación.`,
      };
    }

    if (now - prev.windowStartedAt < SEND_WINDOW_MS) {
      if (prev.sendCount >= MAX_SENDS_PER_WINDOW) {
        const waitMin = Math.max(1, Math.ceil((prev.windowStartedAt + SEND_WINDOW_MS - now) / 60_000));
        return {
          ok: false,
          status: 429,
          error: `Has alcanzado el límite de ${MAX_SENDS_PER_WINDOW} códigos por hora para este correo. Inténtalo de nuevo en ${waitMin} min.`,
        };
      }
      sendCount = prev.sendCount + 1;
      windowStartedAt = prev.windowStartedAt;
    }
  }

  const code = String(crypto.randomInt(100000, 1000000));
  const codeSalt = crypto.randomBytes(16).toString('hex');
  const codeHash = crypto.scryptSync(code, codeSalt, 64).toString('hex');
  const expiresAt = now + CODE_TTL_MS;

  upsertEmailVerificationRecord({
    email,
    fullName,
    username,
    codeSalt,
    codeHash,
    expiresAt,
    attempts: 0,
    maxAttempts: MAX_VERIFY_ATTEMPTS,
    sendCount,
    windowStartedAt,
    lastSentAt: now,
    verifiedAt: null,
  });

  try {
    const transporter = nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.secure,
      auth: {
        user: smtp.user,
        pass: smtp.pass,
      },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    });

    await transporter.sendMail({
      from: smtp.from,
      to: email,
      subject: 'Verifica tu cuenta de HYMKOORA.',
      text: buildVerificationEmailText(code),
      html: buildVerificationEmailHtml(code, fullName),
    });

    return {
      ok: true,
      email,
      expiresAt,
      expiresInSeconds: Math.round(CODE_TTL_MS / 1000),
      resendCooldownSeconds: Math.round(RESEND_COOLDOWN_MS / 1000),
      maxAttempts: MAX_VERIFY_ATTEMPTS,
      providerLabel: classifyEmailProvider(email),
    };
  } catch (err) {
    // Roll back record on failed initial send or restore previous cooldown state
    if (!prev) {
      deleteEmailVerificationRecord(email);
    } else {
      upsertEmailVerificationRecord(prev);
    }
    console.error('Error enviando correo de verificación SMTP:', err instanceof Error ? err.message : err);
    return {
      ok: false,
      status: 502,
      error:
        'No se pudo entregar el correo de verificación mediante SMTP. Verifica las credenciales SMTP_HOST / SMTP_USER / SMTP_PASS e inténtalo de nuevo.',
    };
  }
}

export function verifyEmailVerificationCode(params: {
  email: unknown;
  code: unknown;
}):
  | {
      ok: true;
      email: string;
      fullName: string;
      username: string;
      activationToken: string;
      expiresAt: number;
    }
  | { ok: false; status: number; error: string; remainingAttempts?: number; expired?: boolean } {
  const email = normalizeEmailAddress(params.email);
  const code = typeof params.code === 'string' ? params.code.trim() : '';

  if (!isValidEmailAddress(email)) {
    return { ok: false, status: 400, error: 'Introduce un correo electrónico válido.' };
  }
  if (!/^\d{6}$/.test(code)) {
    return { ok: false, status: 400, error: 'Introduce el código numérico exacto de 6 dígitos.' };
  }

  const record = getEmailVerificationRecord(email);
  if (!record) {
    return {
      ok: false,
      status: 404,
      error: 'No hay ningún código de verificación pendiente para este correo. Solicita un nuevo código.',
    };
  }

  const now = Date.now();
  if (now > record.expiresAt) {
    return {
      ok: false,
      status: 410,
      expired: true,
      error: 'El código de 6 dígitos ha caducado (límite de 8 minutos). Pulsa «Reenviar código» para recibir uno nuevo.',
    };
  }

  if (record.attempts >= record.maxAttempts) {
    return {
      ok: false,
      status: 429,
      remainingAttempts: 0,
      error: 'Has superado el máximo de intentos para este código. Solicita un nuevo código para continuar.',
    };
  }

  const candidateBuf = crypto.scryptSync(code, record.codeSalt, 64);
  const expectedBuf = Buffer.from(record.codeHash, 'hex');
  const matches =
    candidateBuf.length === expectedBuf.length && crypto.timingSafeEqual(candidateBuf, expectedBuf);

  if (!matches) {
    const updatedAttempts = incrementEmailVerificationAttempt(email);
    const remaining = Math.max(0, record.maxAttempts - updatedAttempts);
    if (remaining === 0) {
      return {
        ok: false,
        status: 429,
        remainingAttempts: 0,
        error: 'Código incorrecto. Se agotaron los 5 intentos permitidos. Solicita un nuevo código.',
      };
    }
    return {
      ok: false,
      status: 400,
      remainingAttempts: remaining,
      error: `Código incorrecto. Te quedan ${remaining} intento${remaining === 1 ? '' : 's'}.`,
    };
  }

  markEmailVerificationVerified(email, now);
  const signed = signActivationToken(record.email, record.fullName, record.username);
  return {
    ok: true,
    email: record.email,
    fullName: record.fullName,
    username: record.username,
    activationToken: signed.token,
    expiresAt: signed.expiresAt,
  };
}
