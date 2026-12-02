import React, { FormEvent, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Divider,
  IconButton,
  InputAdornment,
  Stack,
  TextField,
  Typography
} from '@mui/material';
import KeyRoundedIcon from '@mui/icons-material/KeyRounded';
import LockRoundedIcon from '@mui/icons-material/LockRounded';
import LinkRoundedIcon from '@mui/icons-material/LinkRounded';
import FolderZipRoundedIcon from '@mui/icons-material/FolderZipRounded';
import VisibilityRoundedIcon from '@mui/icons-material/VisibilityRounded';
import VisibilityOffRoundedIcon from '@mui/icons-material/VisibilityOffRounded';
import CloudRoundedIcon from '@mui/icons-material/CloudRounded';
import { login, register, confirmRegistration, loginWithPasskey, passkeySupported } from '../auth';
import { BrandMark } from './shell/BrandMark';

type AuthMode = 'login' | 'register' | 'confirm';

export interface AuthFormProps {
  onAuthenticated: (token: string) => void;
  /** Why the user is here again, e.g. their session expired. */
  sessionNotice?: string;
}

const TITLES: Record<AuthMode, string> = {
  login: 'Sign in',
  register: 'Create an account',
  confirm: 'Check your email'
};

// The brand panel keeps the same deep indigo in both colour schemes; every
// text colour on it is at least 8:1.
const BRAND_BG = '#2E2A8F';

const FEATURES = [
  { Icon: LockRoundedIcon, text: 'Passkey sign-in, no password to leak' },
  { Icon: LinkRoundedIcon, text: 'Links with passwords and expiry dates' },
  { Icon: FolderZipRoundedIcon, text: 'Download whole folders as a ZIP' }
];

export function AuthForm({ onAuthenticated, sessionNotice = '' }: AuthFormProps): React.ReactElement {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [confirmCode, setConfirmCode] = useState('');
  const [authMode, setAuthMode] = useState<AuthMode>('login');
  const [pendingEmail, setPendingEmail] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const switchMode = (mode: AuthMode): void => {
    setAuthMode(mode);
    setError('');
    setNotice('');
  };

  const run = async (action: () => Promise<void>, fallback: string): Promise<void> => {
    setError('');
    setBusy(true);
    try {
      await action();
    } catch (caughtError: unknown) {
      setError(caughtError instanceof Error ? caughtError.message : fallback);
    } finally {
      setBusy(false);
    }
  };

  const handleLogin = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    void run(async () => onAuthenticated(await login(email, password)), 'Sign-in failed');
  };

  const handleRegister = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    setNotice('');
    void run(async () => {
      const { confirmationRequired } = await register(email, password);
      setPendingEmail(email);
      setPassword('');
      if (confirmationRequired) {
        setAuthMode('confirm');
        setEmail('');
      } else {
        setAuthMode('login');
        setNotice('Account created. You can now sign in.');
      }
    }, 'Registration failed');
  };

  const handleConfirm = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    void run(async () => {
      await confirmRegistration(pendingEmail, confirmCode);
      setAuthMode('login');
      setConfirmCode('');
      setNotice('Email confirmed. You can now sign in.');
    }, 'Confirmation failed');
  };

  const handlePasskeyLogin = (): void => {
    void run(async () => onAuthenticated(await loginWithPasskey()), 'Passkey sign-in failed');
  };

  const subtitle =
    authMode === 'confirm'
      ? `Enter the verification code we sent to ${pendingEmail}.`
      : authMode === 'login'
        ? 'Welcome back. Use your passkey or email.'
        : 'Your files stay on this server.';

  return (
    <Box sx={{ minHeight: '100dvh', display: 'flex', flexWrap: 'wrap', bgcolor: 'background.paper' }}>
      <Box
        component="section"
        aria-label="About Personal Drive"
        sx={{
          flex: '1 1 480px',
          display: { xs: 'none', md: 'flex' },
          flexDirection: 'column',
          gap: 5,
          p: { md: 6, lg: 7 },
          bgcolor: BRAND_BG,
          color: '#FFFFFF',
          position: 'relative',
          overflow: 'hidden'
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
          <Box aria-hidden sx={{ width: 36, height: 36, borderRadius: '10px', display: 'grid', placeItems: 'center', bgcolor: '#FFFFFF', color: BRAND_BG }}>
            <CloudRoundedIcon sx={{ fontSize: 21 }} />
          </Box>
          <Typography sx={{ fontWeight: 700, fontSize: '1.0625rem' }}>Personal Drive</Typography>
        </Box>
        <Box sx={{ mt: 'auto', maxWidth: 460 }}>
          <Typography sx={{ fontSize: { md: '2rem', lg: '2.25rem' }, lineHeight: 1.15, fontWeight: 700, letterSpacing: '-0.02em' }}>
            Your files, on your own server.
          </Typography>
          <Typography sx={{ mt: 2, fontSize: '1rem', lineHeight: 1.6, color: '#D9DBFF' }}>
            Upload, organise and share without handing your data to anyone else.
          </Typography>
        </Box>
        <Stack component="ul" spacing={1.75} sx={{ listStyle: 'none', m: 0, p: 0, color: '#EEF0FF' }}>
          {FEATURES.map(({ Icon, text }) => (
            <Box component="li" key={text} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, fontSize: '0.9375rem' }}>
              <Icon sx={{ fontSize: 20 }} aria-hidden />
              {text}
            </Box>
          ))}
        </Stack>
        <CloudRoundedIcon aria-hidden sx={{ position: 'absolute', right: -110, top: -70, fontSize: 420, color: 'rgba(255, 255, 255, 0.06)' }} />
      </Box>

      <Box component="main" sx={{ flex: '1 1 480px', display: 'grid', placeItems: 'center', px: 3, py: 6 }}>
        <Box sx={{ width: '100%', maxWidth: 400 }}>
          <Box sx={{ display: { xs: 'block', md: 'none' }, mb: 4 }}>
            <BrandMark />
          </Box>
          <Typography id="auth-heading" variant="h4" component="h1">
            {TITLES[authMode]}
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 0.75, mb: 3 }}>
            {subtitle}
          </Typography>

          <Stack spacing={2.5}>
            {sessionNotice && !notice && authMode === 'login' && (
              <Alert severity="info" role="status">
                {sessionNotice}
              </Alert>
            )}
            {notice && <Alert severity="success">{notice}</Alert>}

            {authMode === 'login' && passkeySupported() && (
              <>
                <Button
                  type="button"
                  size="large"
                  variant="outlined"
                  color="inherit"
                  startIcon={<KeyRoundedIcon aria-hidden />}
                  onClick={handlePasskeyLogin}
                  disabled={busy}
                  fullWidth
                >
                  Sign in with a passkey
                </Button>
                <Divider sx={{ color: 'text.secondary', fontSize: '0.8125rem' }}>or with email</Divider>
              </>
            )}

            <Box
              component="form"
              aria-labelledby="auth-heading"
              onSubmit={authMode === 'confirm' ? handleConfirm : authMode === 'login' ? handleLogin : handleRegister}
            >
              <Stack spacing={2}>
                {authMode !== 'confirm' && (
                  <TextField
                    required
                    fullWidth
                    size="medium"
                    label="Email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                  />
                )}
                {authMode !== 'confirm' && (
                  <TextField
                    required
                    fullWidth
                    size="medium"
                    label="Password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    slotProps={{
                      htmlInput: { 'aria-describedby': error ? 'auth-error' : undefined, 'aria-invalid': Boolean(error) || undefined },
                      input: {
                        endAdornment: (
                          <InputAdornment position="end">
                            <IconButton
                              aria-label={showPassword ? 'Hide password' : 'Show password'}
                              aria-pressed={showPassword}
                              onClick={() => setShowPassword((value) => !value)}
                              edge="end"
                            >
                              {showPassword ? <VisibilityOffRoundedIcon /> : <VisibilityRoundedIcon />}
                            </IconButton>
                          </InputAdornment>
                        )
                      }
                    }}
                  />
                )}
                {authMode === 'confirm' && (
                  <TextField
                    required
                    fullWidth
                    size="medium"
                    label="Verification code"
                    autoComplete="one-time-code"
                    inputMode="numeric"
                    value={confirmCode}
                    onChange={(event) => setConfirmCode(event.target.value)}
                  />
                )}

                {error && (
                  <Alert id="auth-error" severity="error">
                    {error}
                  </Alert>
                )}

                <Button type="submit" size="large" variant="contained" disabled={busy} fullWidth>
                  {authMode === 'login' ? 'Sign in' : authMode === 'register' ? 'Create account' : 'Confirm'}
                </Button>
              </Stack>
            </Box>

            <Typography color="text.secondary" sx={{ textAlign: 'center' }}>
              {authMode === 'confirm' ? (
                <Button variant="text" onClick={() => switchMode('login')}>
                  Back to sign in
                </Button>
              ) : authMode === 'login' ? (
                <>
                  New here?{' '}
                  <Button variant="text" onClick={() => switchMode('register')} sx={{ minHeight: 0, p: 0.5, verticalAlign: 'baseline' }}>
                    Create an account
                  </Button>
                </>
              ) : (
                <>
                  Already have an account?{' '}
                  <Button variant="text" onClick={() => switchMode('login')} sx={{ minHeight: 0, p: 0.5, verticalAlign: 'baseline' }}>
                    Sign in
                  </Button>
                </>
              )}
            </Typography>
          </Stack>
        </Box>
      </Box>
    </Box>
  );
}
