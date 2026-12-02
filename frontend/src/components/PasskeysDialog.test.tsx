import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../test-utils';
import { describeThisDevice, type Passkey } from '../auth';
import { PasskeysDialog } from './PasskeysDialog';

const startRegistration = vi.fn();
vi.mock('@simplewebauthn/browser', () => ({
  startRegistration: (...args: unknown[]) => startRegistration(...args),
  startAuthentication: vi.fn()
}));

const EMAIL = 'alex@example.com';
const phone: Passkey = { id: 'p1', credentialId: 'cred-phone', name: 'iPhone · Safari', createdAt: '2026-11-01T10:00:00', lastUsedAt: '2026-12-01T09:00:00' };
const laptop: Passkey = { id: 'p2', credentialId: 'cred-laptop', name: 'Mac · Chrome', createdAt: '2026-11-20T10:00:00', lastUsedAt: null };

let serverPasskeys: Passkey[];
const calls: string[] = [];

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

beforeEach(() => {
  serverPasskeys = [phone, laptop];
  calls.length = 0;
  startRegistration.mockReset();
  vi.stubGlobal('PublicKeyCredential', function PublicKeyCredential() {});
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET';
      calls.push(`${method} ${url}`);
      if (url === '/v2/auth/passkey' && method === 'GET') return json({ passkeys: serverPasskeys });
      if (url.startsWith('/v2/auth/passkey/p') && method === 'DELETE') {
        const id = url.split('/').pop();
        serverPasskeys = serverPasskeys.filter((p) => p.id !== id);
        return json({ deleted: true, id });
      }
      if (url === '/v2/auth/passkey/register/options') return json({ options: {}, challengeToken: 'ch' });
      if (url === '/v2/auth/passkey/register/verify') {
        serverPasskeys = [...serverPasskeys, { id: 'p3', credentialId: 'cred-new', name: 'New', createdAt: null, lastUsedAt: null }];
        return json({ registered: true }, 201);
      }
      return json({ error: 'unexpected' }, 500);
    })
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function open(): void {
  renderWithProviders(<PasskeysDialog open onClose={vi.fn()} token="t" email={EMAIL} />);
}

describe('PasskeysDialog', () => {
  it('lists the passkeys, marks this device, and explains instead of offering Add', async () => {
    localStorage.setItem('drive.devicePasskeys', JSON.stringify({ [EMAIL]: 'cred-phone' }));
    open();

    const list = await screen.findByRole('list', { name: 'Your passkeys' });
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(within(items[0]).getByText('iPhone · Safari')).toBeInTheDocument();
    expect(within(items[0]).getByText('This device')).toBeInTheDocument();
    expect(within(items[1]).queryByText('This device')).not.toBeInTheDocument();
    expect(within(items[1]).getByText(/not used yet/)).toBeInTheDocument();

    expect(screen.queryByRole('button', { name: /Add a passkey/ })).not.toBeInTheDocument();
    expect(screen.getByText(/This device already has a passkey for your account/)).toBeInTheDocument();
  });

  it('turns "previously registered" into the explanation, not an error', async () => {
    const user = userEvent.setup();
    startRegistration.mockRejectedValue(
      Object.assign(new Error('The authenticator was previously registered'), {
        name: 'InvalidStateError',
        code: 'ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED'
      })
    );
    open();

    await user.click(await screen.findByRole('button', { name: /Add a passkey for/ }));

    expect(await screen.findByText(/This device already has a passkey for your account/)).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByText('The authenticator was previously registered')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Add a passkey/ })).not.toBeInTheDocument();
    expect(calls).not.toContain('POST /v2/auth/passkey/register/verify');
  });

  it('adds a passkey for this device and then marks it', async () => {
    const user = userEvent.setup();
    startRegistration.mockResolvedValue({ id: 'cred-new', rawId: 'cred-new', response: {}, type: 'public-key' });
    open();

    await user.click(await screen.findByRole('button', { name: /Add a passkey for/ }));

    expect(await screen.findByText(/Passkey added/)).toBeInTheDocument();
    expect(calls).toContain('POST /v2/auth/passkey/register/verify');
    const items = within(screen.getByRole('list', { name: 'Your passkeys' })).getAllByRole('listitem');
    expect(within(items[2]).getByText('This device')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Add a passkey/ })).not.toBeInTheDocument();
  });

  it('removes a passkey after confirmation, and offers Add again once this device has none', async () => {
    const user = userEvent.setup();
    localStorage.setItem('drive.devicePasskeys', JSON.stringify({ [EMAIL]: 'cred-phone' }));
    open();

    await user.click(await screen.findByRole('button', { name: 'Remove passkey iPhone · Safari' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Remove “iPhone · Safari”?' });
    await user.click(within(dialog).getByRole('button', { name: 'Remove' }));

    await waitFor(() => expect(calls).toContain('DELETE /v2/auth/passkey/p1'));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(await screen.findByText('Removed “iPhone · Safari”.')).toBeInTheDocument();
    expect(within(screen.getByRole('list', { name: 'Your passkeys' })).getAllByRole('listitem')).toHaveLength(1);
    expect(screen.getByRole('button', { name: /Add a passkey for/ })).toBeInTheDocument();
  });
});

describe('describeThisDevice', () => {
  it('names common device and browser pairs', () => {
    expect(
      describeThisDevice(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
      )
    ).toBe('iPhone · Safari');
    expect(
      describeThisDevice('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36')
    ).toBe('Mac · Chrome');
    expect(
      describeThisDevice('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 Edg/131.0')
    ).toBe('Windows · Edge');
    expect(describeThisDevice('Mozilla/5.0 (Android 15; Mobile; rv:133.0) Gecko/133.0 Firefox/133.0')).toBe('Android · Firefox');
  });
});
