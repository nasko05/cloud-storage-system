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

/**
 * Register a new passkey for the currently logged-in user. Requires the active
 * access token because the credential is bound to the authenticated account.
 */
export const registerPasskey = async (token: string, name?: string): Promise<void> => {
  const start = await authRequest<PasskeyOptions>(
    '/v2/auth/passkey/register/options',
    {},
    token
  );
  const credential = await startRegistration({ optionsJSON: start.options as never });
  await authRequest(
    '/v2/auth/passkey/register/verify',
    { credential, challengeToken: start.challengeToken, name },
    token
  );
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
  if (result.email) localStorage.setItem(EMAIL_KEY, result.email);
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
