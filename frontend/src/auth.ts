import { startAuthentication, startRegistration } from '@simplewebauthn/browser';
import { config } from './config';

const TOKEN_KEY = 'drive.accessToken';
const EMAIL_KEY = 'drive.email';

interface RegisterResult {
  confirmationRequired: boolean;
}

interface PasskeyOptions {
  options: Record<string, unknown>;
  challengeToken: string;
}

async function authRequest<T>(path: string, body: unknown, token?: string): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const resp = await fetch(`${config.apiEndpoint}${path}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body)
  });

  const data = (await resp.json().catch(() => ({}))) as T & { error?: string };
  if (!resp.ok) {
    throw new Error(data.error || `Request failed with status ${resp.status}`);
  }
  return data;
}

export const register = async (email: string, password: string): Promise<RegisterResult> => {
  const result = await authRequest<RegisterResult>('/v2/auth/register', { email, password });
  return { confirmationRequired: Boolean(result.confirmationRequired) };
};

export const confirmRegistration = async (email: string, code: string): Promise<void> => {
  await authRequest<{ confirmed: boolean }>('/v2/auth/confirm', { email, code });
};

export const login = async (email: string, password: string): Promise<string> => {
  const result = await authRequest<{ token: string }>('/v2/auth/login', { email, password });
  localStorage.setItem(TOKEN_KEY, result.token);
  localStorage.setItem(EMAIL_KEY, email);
  return result.token;
};

/** Returns true when the browser supports the WebAuthn APIs passkeys need. */
export const passkeySupported = (): boolean =>
  typeof window !== 'undefined' && !!window.PublicKeyCredential;

// ---------------------------------------------------------------------------
// Passkeys
// ---------------------------------------------------------------------------

/** A passkey registered to the signed-in account (GET /v2/auth/passkey). */
export interface Passkey {
  id: string;
  /** The public WebAuthn credential id (base64url), matched against this device. */
  credentialId: string;
  name: string | null;
  createdAt: string | null;
  lastUsedAt: string | null;
}

/** Thrown when this device's authenticator already holds a passkey for the account. */
export class PasskeyAlreadyOnDeviceError extends Error {
  constructor() {
    super(
      'This device already has a passkey for your account. To add another, open Personal Drive on a different device or use a security key.'
    );
    this.name = 'PasskeyAlreadyOnDeviceError';
  }
}

/**
 * Which passkey (credential id) this browser is known to hold, per account
 * email. 'present' means the authenticator refused a duplicate, so it holds one
 * of the account's passkeys but we don't know which.
 */
const DEVICE_PASSKEY_KEY = 'drive.devicePasskeys';
type DevicePasskeyMap = Record<string, string>;

function readDevicePasskeys(): DevicePasskeyMap {
  try {
    const parsed = JSON.parse(localStorage.getItem(DEVICE_PASSKEY_KEY) ?? '{}') as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as DevicePasskeyMap) : {};
  } catch {
    return {};
  }
}

function writeDevicePasskey(email: string, credentialId: string | null): void {
  const map = readDevicePasskeys();
  const key = email.toLowerCase();
  if (credentialId) map[key] = credentialId;
  else delete map[key];
  localStorage.setItem(DEVICE_PASSKEY_KEY, JSON.stringify(map));
}

/** The credential id of the passkey on this device for `email`, 'present' if
 *  one exists but is unidentified, or null if none is known. */
export function devicePasskeyFor(email: string | null): string | null {
  if (!email) return null;
  return readDevicePasskeys()[email.toLowerCase()] ?? null;
}

/** A readable default name for a passkey made here, e.g. "iPhone · Safari". */
export function describeThisDevice(userAgent: string = navigator.userAgent): string {
  const device = /iPhone/.test(userAgent)
    ? 'iPhone'
    : /iPad/.test(userAgent)
      ? 'iPad'
      : /Android/.test(userAgent)
        ? 'Android'
        : /Mac OS X|Macintosh/.test(userAgent)
          ? 'Mac'
          : /Windows/.test(userAgent)
            ? 'Windows'
            : /CrOS/.test(userAgent)
              ? 'Chromebook'
              : /Linux/.test(userAgent)
                ? 'Linux'
                : 'This device';
  const browser = /Edg\//.test(userAgent)
    ? 'Edge'
    : /Firefox\/|FxiOS/.test(userAgent)
      ? 'Firefox'
      : /CriOS|Chrome\//.test(userAgent)
        ? 'Chrome'
        : /Safari\//.test(userAgent)
          ? 'Safari'
          : '';
  return browser ? `${device} · ${browser}` : device;
}

async function passkeyRequest<T>(method: 'GET' | 'DELETE', path: string, token: string): Promise<T> {
  const resp = await fetch(`${config.apiEndpoint}${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}` }
  });
  const data = (await resp.json().catch(() => ({}))) as T & { error?: string };
  if (!resp.ok) {
    throw new Error(data.error || `Request failed with status ${resp.status}`);
  }
  return data;
}

/** The signed-in account's passkeys, oldest first. */
export const listPasskeys = async (token: string): Promise<Passkey[]> =>
  (await passkeyRequest<{ passkeys: Passkey[] }>('GET', '/v2/auth/passkey', token)).passkeys;

/** Remove one of the account's passkeys (password sign-in is unaffected). */
export const deletePasskey = async (token: string, passkey: Passkey, email: string | null): Promise<void> => {
  await passkeyRequest('DELETE', `/v2/auth/passkey/${encodeURIComponent(passkey.id)}`, token);
  const onDevice = email ? devicePasskeyFor(email) : null;
  // 'present' means we never learned which passkey this device holds; the one
  // just removed may have been it, so let the device try adding again.
  if (email && (onDevice === passkey.credentialId || onDevice === 'present')) {
    writeDevicePasskey(email, null);
  }
};

/**
 * Register a new passkey for the signed-in account on this device. Requires
 * the access token because the credential is bound to the authenticated
 * account. Throws PasskeyAlreadyOnDeviceError when this device already has one.
 */
export const registerPasskey = async (
  token: string,
  email: string | null,
  name: string = describeThisDevice()
): Promise<void> => {
  const start = await authRequest<PasskeyOptions>(
    '/v2/auth/passkey/register/options',
    {},
    token
  );
  let credential: Awaited<ReturnType<typeof startRegistration>>;
  try {
    credential = await startRegistration({ optionsJSON: start.options as never });
  } catch (err) {
    // The server lists the account's existing passkeys as excluded; an
    // authenticator that holds one of them refuses to make a duplicate.
    const code = (err as { code?: string }).code;
    if (code === 'ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED' || (err as Error).name === 'InvalidStateError') {
      if (email && !devicePasskeyFor(email)) writeDevicePasskey(email, 'present');
      throw new PasskeyAlreadyOnDeviceError();
    }
    throw err;
  }
  await authRequest(
    '/v2/auth/passkey/register/verify',
    { credential, challengeToken: start.challengeToken, name },
    token
  );
  if (email) writeDevicePasskey(email, credential.id);
};

/**
 * Usernameless ("one-tap") passkey sign-in: the authenticator supplies the user
 * handle, so no email is needed. Stores the returned token like password login.
 */
export const loginWithPasskey = async (): Promise<string> => {
  const start = await authRequest<PasskeyOptions>('/v2/auth/passkey/login/options', {});
  const credential = await startAuthentication({ optionsJSON: start.options as never });
  const result = await authRequest<{ token: string; email: string }>(
    '/v2/auth/passkey/login/verify',
    { credential, challengeToken: start.challengeToken }
  );
  localStorage.setItem(TOKEN_KEY, result.token);
  if (result.email) {
    localStorage.setItem(EMAIL_KEY, result.email);
    // Signing in with it proves this device holds that passkey.
    writeDevicePasskey(result.email, credential.id);
  }
  return result.token;
};

/** Forget the locally stored session (token + email). */
const clearStoredSession = (): void => {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(EMAIL_KEY);
};

export const logout = (): void => {
  clearStoredSession();
  // Best-effort: also clear the shared SSO cookie so the co-hosted editor is
  // signed out too. Fire-and-forget — local state is cleared regardless.
  void fetch(`${config.apiEndpoint}/v2/auth/logout`, {
    method: 'POST',
    credentials: 'include'
  }).catch(() => undefined);
};

// ---------------------------------------------------------------------------
// Session validity
// ---------------------------------------------------------------------------

/** Treat a token this close to expiry as already expired, so a request never
 *  goes out with a token that dies in flight. */
const EXPIRY_SKEW_SECONDS = 30;

/** Dispatched on `window` when the session ends without the user signing out
 *  (the token expired, or the server rejected it with 401). */
export const SESSION_EXPIRED_EVENT = 'drive:session-expired';

/** The `exp` claim (seconds since the epoch) of a JWT, or null if unreadable.
 *  Only decodes the payload; the server is what verifies the signature. */
export function tokenExpiry(token: string): number | null {
  const payload = token.split('.')[1];
  if (!payload) return null;
  try {
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const claims = JSON.parse(atob(padded)) as { exp?: unknown };
    return typeof claims.exp === 'number' ? claims.exp : null;
  } catch {
    return null;
  }
}

/** Whether `token` is present and not (about to be) expired. */
export function isTokenUsable(token: string | null, nowMs: number = Date.now()): token is string {
  if (!token) return false;
  const exp = tokenExpiry(token);
  if (exp === null) return false;
  return exp - EXPIRY_SKEW_SECONDS > nowMs / 1000;
}

/**
 * The stored token if it is still usable. An expired or malformed token is
 * cleared, so the app opens on the sign-in page instead of a session that
 * fails on its first request.
 */
export const getStoredSession = (): string | null => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (isTokenUsable(token)) return token;
  if (token) clearStoredSession();
  return null;
};

/** End the session locally and tell the app to show the sign-in page. */
export const expireSession = (): void => {
  clearStoredSession();
  window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
};

export const getToken = async (): Promise<string | null> => getStoredSession();

/** The signed-in account's email, if the sign-in flow recorded one. */
export const getEmail = (): string | null => localStorage.getItem(EMAIL_KEY);
