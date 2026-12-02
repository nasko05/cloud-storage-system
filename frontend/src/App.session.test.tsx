import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from './test-utils';
import App from './App';

function makeToken(exp: number): string {
  const encode = (value: object): string =>
    btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${encode({ alg: 'HS256' })}.${encode({ sub: 'u1', exp })}.sig`;
}

const nowSeconds = (): number => Math.floor(Date.now() / 1000);

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('App session handling', () => {
  it('opens on the sign-in page when the stored token has expired', () => {
    localStorage.setItem('drive.accessToken', makeToken(nowSeconds() - 3600));
    localStorage.setItem('drive.email', 'alex@example.com');
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);

    renderWithProviders(<App />);

    expect(screen.getByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'My files' })).not.toBeInTheDocument();
    // Nothing was requested with the dead token.
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(localStorage.getItem('drive.accessToken')).toBeNull();
  });

  it('returns to sign-in with a notice when the server rejects the session', async () => {
    localStorage.setItem('drive.accessToken', makeToken(nowSeconds() + 3600));
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ error: 'Invalid token' }), { status: 401 }))
    );

    renderWithProviders(<App />);

    expect(await screen.findByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument();
    expect(screen.getByText('Your session expired. Please sign in again.')).toBeInTheDocument();
    expect(localStorage.getItem('drive.accessToken')).toBeNull();
  });
});
