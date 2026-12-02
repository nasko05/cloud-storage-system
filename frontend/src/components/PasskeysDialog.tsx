import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
  Tooltip,
  Typography,
  useMediaQuery
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import KeyRoundedIcon from '@mui/icons-material/KeyRounded';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import {
  deletePasskey,
  describeThisDevice,
  devicePasskeyFor,
  listPasskeys,
  passkeySupported,
  PasskeyAlreadyOnDeviceError,
  registerPasskey,
  type Passkey
} from '../auth';
import { useConfirm } from './ConfirmDialog';

export interface PasskeysDialogProps {
  open: boolean;
  onClose: () => void;
  token: string;
  email: string | null;
}

function formatDay(iso: string | null): string {
  return iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '';
}

function passkeyLabel(passkey: Passkey): string {
  return passkey.name?.trim() || 'Passkey';
}

/** Lists the account's passkeys and adds or removes them. "Add" is only
 *  offered when this device doesn't already hold one of them. */
export function PasskeysDialog({ open, onClose, token, email }: PasskeysDialogProps): React.ReactElement {
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'));
  const confirm = useConfirm();

  const [passkeys, setPasskeys] = useState<Passkey[] | null>(null);
  const [deviceCredential, setDeviceCredential] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      setPasskeys(await listPasskeys(token));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load your passkeys');
      setPasskeys([]);
    }
    setDeviceCredential(devicePasskeyFor(email));
  }, [token, email]);

  useEffect(() => {
    if (!open) return;
    setPasskeys(null);
    setSuccess('');
    void load();
  }, [open, load]);

  // Does this device hold one of the account's passkeys? A remembered id that
  // is no longer on the account doesn't count; 'present' (identity unknown)
  // counts while the account has any passkey at all.
  const list = passkeys ?? [];
  const thisDevice = list.find((p) => p.credentialId === deviceCredential) ?? null;
  const deviceHasPasskey = thisDevice !== null || (deviceCredential === 'present' && list.length > 0);
  const supported = passkeySupported();

  const handleAdd = async (): Promise<void> => {
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      await registerPasskey(token, email);
      setSuccess('Passkey added. You can now sign in with it on this device.');
    } catch (err) {
      if (err instanceof PasskeyAlreadyOnDeviceError) {
        // Not a failure: the explanation below replaces the Add button.
      } else {
        const name = (err as { name?: string; code?: string }).name;
        const code = (err as { code?: string }).code;
        setError(
          name === 'NotAllowedError' || code === 'ERROR_CEREMONY_ABORTED'
            ? 'Passkey setup was cancelled.'
            : err instanceof Error
              ? err.message
              : 'Could not add the passkey'
        );
      }
    }
    await load();
    setBusy(false);
  };

  const handleRemove = async (passkey: Passkey): Promise<void> => {
    const isThisDevice = passkey.credentialId === deviceCredential;
    const ok = await confirm({
      title: `Remove “${passkeyLabel(passkey)}”?`,
      message: `You won't be able to sign in with this passkey any more${
        isThisDevice ? ' on this device' : ''
      }. You can still sign in with your password. To tidy up, you can also delete it from the device's password manager.`,
      confirmLabel: 'Remove',
      danger: true
    });
    if (!ok) return;
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      await deletePasskey(token, passkey, email);
      setSuccess(`Removed “${passkeyLabel(passkey)}”.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove the passkey');
    }
    await load();
    setBusy(false);
  };

  return (
    <Dialog open={open} onClose={onClose} fullScreen={fullScreen} maxWidth="xs" fullWidth aria-labelledby="passkeys-title">
      <DialogTitle id="passkeys-title">Passkeys</DialogTitle>
      <DialogContent>
        <Stack spacing={2}>
          <Typography variant="body2" color="text.secondary">
            Sign in with Face ID, Touch ID, Windows Hello or a security key instead of your password. Each device keeps
            its own passkey, so add one on every device you use.
          </Typography>

          {error && <Alert severity="error">{error}</Alert>}
          {success && (
            <Alert severity="success" role="status">
              {success}
            </Alert>
          )}

          {passkeys === null ? (
            <Stack sx={{ alignItems: 'center', py: 3 }}>
              <CircularProgress size={28} aria-label="Loading passkeys" />
            </Stack>
          ) : list.length === 0 ? (
            <Typography variant="body2" sx={{ py: 1 }}>
              No passkeys yet.
            </Typography>
          ) : (
            <Box
              component="ul"
              aria-label="Your passkeys"
              sx={{ listStyle: 'none', m: 0, p: 0, border: 1, borderColor: 'divider', borderRadius: '12px' }}
            >
              {list.map((passkey, index) => {
                const label = passkeyLabel(passkey);
                const isThisDevice = passkey.credentialId === deviceCredential;
                return (
                  <Box
                    component="li"
                    key={passkey.id}
                    sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 1.5, py: 1.25, borderTop: index === 0 ? 0 : 1, borderColor: 'divider' }}
                  >
                    <Box
                      aria-hidden
                      sx={{ width: 36, height: 36, borderRadius: '10px', display: 'grid', placeItems: 'center', bgcolor: 'accentSoft', color: 'accentInk', flexShrink: 0 }}
                    >
                      <KeyRoundedIcon fontSize="small" />
                    </Box>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                        <Typography noWrap sx={{ fontWeight: 600, fontSize: '0.875rem' }}>
                          {label}
                        </Typography>
                        {isThisDevice && <Chip size="small" label="This device" sx={{ bgcolor: 'accentSoft', color: 'accentInk' }} />}
                      </Stack>
                      <Typography variant="caption" color="text.secondary" component="div">
                        {passkey.createdAt ? `Added ${formatDay(passkey.createdAt)}` : 'Added'}
                        {' · '}
                        {passkey.lastUsedAt ? `last used ${formatDay(passkey.lastUsedAt)}` : 'not used yet'}
                      </Typography>
                    </Box>
                    <Tooltip title="Remove">
                      <span>
                        <IconButton
                          aria-label={`Remove passkey ${label}`}
                          onClick={() => void handleRemove(passkey)}
                          disabled={busy}
                          sx={{ color: 'error.main' }}
                        >
                          <DeleteOutlineRoundedIcon fontSize="small" />
                        </IconButton>
                      </span>
                    </Tooltip>
                  </Box>
                );
              })}
            </Box>
          )}

          {passkeys !== null &&
            (!supported ? (
              <Alert severity="info" role="status">
                This browser can't create passkeys. You can still manage them here.
              </Alert>
            ) : deviceHasPasskey ? (
              <Alert severity="info" role="status">
                This device already has a passkey for your account. To add another, open Personal Drive on your other
                device, or use a security key there, and add it from this menu.
              </Alert>
            ) : (
              <Button
                variant="contained"
                startIcon={busy ? <CircularProgress size={18} color="inherit" aria-hidden /> : <AddRoundedIcon aria-hidden />}
                onClick={() => void handleAdd()}
                disabled={busy}
                sx={{ alignSelf: 'flex-start' }}
              >
                Add a passkey for {describeThisDevice()}
              </Button>
            ))}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button variant="outlined" color="inherit" onClick={onClose}>
          Done
        </Button>
      </DialogActions>
    </Dialog>
  );
}
