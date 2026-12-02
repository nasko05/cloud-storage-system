import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  expireSession,
  getStoredSession,
  isTokenUsable,
  SESSION_EXPIRED_EVENT,
  tokenExpiry
} from './auth';
import { getPublicLinkInfo, searchDrive } from './api';

/** A JWT-shaped token (unsigned: the client never verifies signatures). */
function makeToken(exp: number): string {
  const encode = (value: object): string =>
    btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: 'u1', email: 'a@b.c', exp })}.sig`;
}

const nowSeconds = (): number => Math.floor(Date.now() / 1000);

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('token expiry', () => {
  it('reads exp from a base64url payload and rejects garbage', () => {
    expect(tokenExpiry(makeToken(1_900_000_000))).toBe(1_900_000_000);
    expect(tokenExpiry('not-a-jwt')).toBeNull();
    expect(tokenExpiry('a.%%%.c')).toBeNull();
  });

  it('treats missing, expired and nearly-expired tokens as unusable', () => {
    expect(isTokenUsable(null)).toBe(false);
    expect(isTokenUsable(makeToken(nowSeconds() + 3600))).toBe(true);
    expect(isTokenUsable(makeToken(nowSeconds() - 1))).toBe(false);
    // Inside the 30s safety margin.
    expect(isTokenUsable(makeToken(nowSeconds() + 10))).toBe(false);
    expect(isTokenUsable('garbage')).toBe(false);
  });
});

describe('stored session', () => {
  it('keeps a valid token', () => {
    const token = makeToken(nowSeconds() + 3600);
    localStorage.setItem('drive.accessToken', token);
    localStorage.setItem('drive.email', 'a@b.c');
    expect(getStoredSession()).toBe(token);
    expect(localStorage.getItem('drive.email')).toBe('a@b.c');
  });

  it('drops an expired token (and its email) instead of returning it', () => {
    localStorage.setItem('drive.accessToken', makeToken(nowSeconds() - 60));
    localStorage.setItem('drive.email', 'a@b.c');
    expect(getStoredSession()).toBeNull();
    expect(localStorage.getItem('drive.accessToken')).toBeNull();
    expect(localStorage.getItem('drive.email')).toBeNull();
  });

  it('expireSession clears storage and announces the expiry', () => {
    localStorage.setItem('drive.accessToken', makeToken(nowSeconds() + 3600));
    const listener = vi.fn();
    window.addEventListener(SESSION_EXPIRED_EVENT, listener);
    expireSession();
    window.removeEventListener(SESSION_EXPIRED_EVENT, listener);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('drive.accessToken')).toBeNull();
  });
});

describe('401 responses', () => {
  const unauthorized = (): Promise<Response> =>
    Promise.resolve(new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 }));

  it('end the session when an authenticated call is rejected', async () => {
    localStorage.setItem('drive.accessToken', makeToken(nowSeconds() + 3600));
    vi.stubGlobal('fetch', vi.fn(unauthorized));
    const listener = vi.fn();
    window.addEventListener(SESSION_EXPIRED_EVENT, listener);
    await expect(searchDrive('x')).rejects.toThrow('Session expired');
    window.removeEventListener(SESSION_EXPIRED_EVENT, listener);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('drive.accessToken')).toBeNull();
  });

  it('leave the session alone when a public call answers 401', async () => {
    const token = makeToken(nowSeconds() + 3600);
    localStorage.setItem('drive.accessToken', token);
    vi.stubGlobal('fetch', vi.fn(unauthorized));
    const listener = vi.fn();
    window.addEventListener(SESSION_EXPIRED_EVENT, listener);
    await getPublicLinkInfo('abc').catch(() => undefined);
    window.removeEventListener(SESSION_EXPIRED_EVENT, listener);
    expect(listener).not.toHaveBeenCalled();
    expect(localStorage.getItem('drive.accessToken')).toBe(token);
  });
});
