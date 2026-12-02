import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Avatar,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  FormControlLabel,
  IconButton,
  MenuItem,
  Stack,
  Switch,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
  useMediaQuery
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import ContentCopyRoundedIcon from '@mui/icons-material/ContentCopyRounded';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import LinkRoundedIcon from '@mui/icons-material/LinkRounded';
import LockRoundedIcon from '@mui/icons-material/LockRounded';
import PersonRemoveRoundedIcon from '@mui/icons-material/PersonRemoveRounded';
import type { ShareTarget, SharePermission, FileShare, PublicLink } from '../types/drive';
import { formatDate } from '../utils';
import SuccessToast from './SuccessToast';
import { FileTypeTile } from './FileTypeTile';
import {
  fetchFileShares,
  revokeShare,
  updateSharePermissionResult,
  createPublicLinkResult,
  fetchPublicLinks,
  deletePublicLinkResult
} from '../service/driveService';

export interface ShareDialogProps {
  target: ShareTarget;
  onClose: () => void;
  /** Invite someone; resolves true when the share was created. */
  onSubmit: (params: {
    fileId: string;
    shareWithEmail: string;
    permission: SharePermission;
    expiryDays: number;
  }) => Promise<boolean>;
  /** Called when shares or links change, so the parent can refresh flags. */
  onShareChanged?: () => void;
}

/** Return an ISO date string (YYYY-MM-DD) offset by `days` from today. */
function defaultExpiryDate(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Whole days between today and a YYYY-MM-DD string (at least 1). */
function daysUntil(dateStr: string): number {
  const target = new Date(dateStr + 'T00:00:00');
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return Math.max(1, Math.round((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
}

const DEFAULT_EXPIRY_DAYS = 30;

const PERMISSION_LABELS: Record<SharePermission, string> = {
  read: 'Can view',
  download: 'Can download',
  edit: 'Can edit'
};

const PERMISSION_HINTS: Record<SharePermission, string> = {
  read: 'They can see the file but not save a copy.',
  download: 'They can open it and save a copy.',
  edit: 'They can also rename and move it.'
};

async function copyToClipboard(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand('copy');
    document.body.removeChild(textarea);
  }
}

function linkUrl(token: string): string {
  return `${window.location.origin}/s/${token}`;
}

const sectionTitleSx = { fontSize: '0.8125rem', fontWeight: 600, color: 'text.secondary', mb: 1 } as const;

/** One sheet for sharing a file: invite people, manage who has access, public links. */
export function ShareDialog({ target, onClose, onSubmit, onShareChanged }: ShareDialogProps): React.ReactElement {
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'));

  const [email, setEmail] = useState('');
  const [permission, setPermission] = useState<SharePermission>('download');
  const [expiryDate, setExpiryDate] = useState(defaultExpiryDate(DEFAULT_EXPIRY_DAYS));
  const [inviting, setInviting] = useState(false);
  const [toast, setToast] = useState('');

  const [shares, setShares] = useState<FileShare[]>([]);
  const [sharesLoading, setSharesLoading] = useState(false);
  const [sharesError, setSharesError] = useState('');

  const [publicLinks, setPublicLinks] = useState<PublicLink[]>([]);
  const [publicLinksLoading, setPublicLinksLoading] = useState(false);
  const [publicLinksError, setPublicLinksError] = useState('');
  const [linkUsePassword, setLinkUsePassword] = useState(false);
  const [linkPassword, setLinkPassword] = useState('');
  const [linkExpiryDate, setLinkExpiryDate] = useState(defaultExpiryDate(DEFAULT_EXPIRY_DAYS));
  const [creatingLink, setCreatingLink] = useState(false);

  const fileId = target?.type === 'file' ? target.file.fileId : '';
  const filename = target?.type === 'file' ? target.file.filename : '';

  const loadShares = useCallback(async () => {
    if (!fileId) return;
    setSharesLoading(true);
    setSharesError('');
    const result = await fetchFileShares(fileId);
    setShares(result.shares);
    if (result.error) setSharesError(result.error);
    setSharesLoading(false);
  }, [fileId]);

  const loadPublicLinks = useCallback(async () => {
    if (!fileId) return;
    setPublicLinksLoading(true);
    setPublicLinksError('');
    const result = await fetchPublicLinks(fileId);
    setPublicLinks(result.links);
    if (result.error) setPublicLinksError(result.error);
    setPublicLinksLoading(false);
  }, [fileId]);

  useEffect(() => {
    if (!target) return;
    setEmail('');
    setPermission('download');
    setExpiryDate(defaultExpiryDate(DEFAULT_EXPIRY_DAYS));
    setShares([]);
    setPublicLinks([]);
    setLinkUsePassword(false);
    setLinkPassword('');
    setLinkExpiryDate(defaultExpiryDate(DEFAULT_EXPIRY_DAYS));
    void loadShares();
    void loadPublicLinks();
  }, [target, loadShares, loadPublicLinks]);

  const todayStr = new Date().toISOString().slice(0, 10);
  const canInvite = email.trim().length > 0 && expiryDate >= todayStr && !inviting;

  const handleInvite = async (event: React.FormEvent): Promise<void> => {
    event.preventDefault();
    if (!canInvite || !fileId) return;
    setInviting(true);
    const ok = await onSubmit({
      fileId,
      shareWithEmail: email.trim(),
      permission,
      expiryDays: daysUntil(expiryDate)
    });
    setInviting(false);
    if (ok) {
      setEmail('');
      void loadShares();
    }
  };

  const handleRevoke = async (sharedWith: string): Promise<void> => {
    const result = await revokeShare(fileId, sharedWith);
    if (result.success) {
      setShares((prev) => prev.filter((s) => s.sharedWith !== sharedWith));
      onShareChanged?.();
    } else {
      setSharesError(result.error ?? 'Failed to remove access');
    }
  };

  const handlePermissionChange = async (sharedWith: string, next: SharePermission): Promise<void> => {
    const result = await updateSharePermissionResult(fileId, sharedWith, next);
    if (result.success) {
      setShares((prev) => prev.map((s) => (s.sharedWith === sharedWith ? { ...s, permission: next } : s)));
      onShareChanged?.();
    } else {
      setSharesError(result.error ?? 'Failed to update permission');
    }
  };

  const handleCreatePublicLink = async (): Promise<void> => {
    if (!fileId) return;
    setCreatingLink(true);
    setPublicLinksError('');
    const password = linkUsePassword && linkPassword.trim() ? linkPassword.trim() : undefined;
    const result = await createPublicLinkResult(fileId, password, daysUntil(linkExpiryDate));
    if (result.success && result.link) {
      const link = result.link;
      setPublicLinks((prev) => [link, ...prev]);
      setLinkPassword('');
      setLinkUsePassword(false);
      onShareChanged?.();
      await copyToClipboard(linkUrl(link.token));
      setToast('Link created and copied');
    } else {
      setPublicLinksError(result.error ?? 'Failed to create public link');
    }
    setCreatingLink(false);
  };

  const handleCopy = async (token: string): Promise<void> => {
    await copyToClipboard(linkUrl(token));
    setToast('Link copied');
  };

  const handleDeleteLink = async (token: string): Promise<void> => {
    const result = await deletePublicLinkResult(token);
    if (result.success) {
      setPublicLinks((prev) => prev.filter((l) => l.token !== token));
      onShareChanged?.();
    } else {
      setPublicLinksError(result.error ?? 'Failed to delete link');
    }
  };

  return (
    <>
      <Dialog
        open={target !== null}
        onClose={onClose}
        fullScreen={fullScreen}
        maxWidth="sm"
        fullWidth
        aria-labelledby="share-dialog-title"
        aria-describedby="share-dialog-description"
      >
        <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.75, px: 3, pt: 2.75, pb: 2, borderBottom: 1, borderColor: 'divider' }}>
          <FileTypeTile filename={filename} size={44} />
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography id="share-dialog-title" component="h2" variant="h6" sx={{ overflowWrap: 'anywhere' }}>
              Share “{filename}”
            </Typography>
            <Typography id="share-dialog-description" variant="body2" color="text.secondary">
              People you invite sign in to open it. Anyone with a public link can download it.
            </Typography>
          </Box>
          <IconButton aria-label="Close share dialog" onClick={onClose} sx={{ mt: -0.5, mr: -1 }}>
            <CloseRoundedIcon />
          </IconButton>
        </Box>

        <DialogContent sx={{ px: 3, pt: '20px !important', display: 'flex', flexDirection: 'column', gap: 3 }}>
          {/* Invite */}
          <Box component="form" onSubmit={(event) => void handleInvite(event)} aria-label="Invite people">
            <Stack spacing={1.5}>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
                <TextField
                  autoFocus
                  fullWidth
                  type="email"
                  label="Invite by email"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                <Button type="submit" variant="contained" disabled={!canInvite} sx={{ flexShrink: 0 }}>
                  {inviting ? 'Inviting…' : 'Invite'}
                </Button>
              </Stack>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ alignItems: { sm: 'center' } }}>
                <ToggleButtonGroup
                  exclusive
                  value={permission}
                  onChange={(_e, next: SharePermission | null) => next && setPermission(next)}
                  aria-label="Permission for new people"
                  sx={{ alignSelf: 'flex-start' }}
                >
                  {(Object.keys(PERMISSION_LABELS) as SharePermission[]).map((p) => (
                    <ToggleButton key={p} value={p}>
                      {PERMISSION_LABELS[p]}
                    </ToggleButton>
                  ))}
                </ToggleButtonGroup>
                <TextField
                  label="Expires on"
                  type="date"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: todayStr } }}
                  sx={{ width: { sm: 170 } }}
                />
              </Stack>
              <Typography variant="caption" color="text.secondary">
                {PERMISSION_HINTS[permission]}
              </Typography>
            </Stack>
          </Box>

          {/* People with access */}
          <Box component="section" aria-labelledby="share-people-heading">
            <Typography id="share-people-heading" component="h3" sx={sectionTitleSx}>
              People with access
            </Typography>
            {sharesError && <Alert severity="error" sx={{ mb: 1 }}>{sharesError}</Alert>}
            {sharesLoading ? (
              <CircularProgress size={22} aria-label="Loading people" />
            ) : shares.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                Only you have access.
              </Typography>
            ) : (
              <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
                {shares.map((share, index) => (
                  <Box
                    component="li"
                    key={share.sharedWith}
                    sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 1, borderTop: index === 0 ? 0 : 1, borderColor: 'divider', flexWrap: 'wrap' }}
                  >
                    <Avatar aria-hidden sx={{ width: 36, height: 36, fontSize: 13, fontWeight: 700, bgcolor: 'accentSoft', color: 'accentInk' }}>
                      {share.sharedWith.charAt(0).toUpperCase()}
                    </Avatar>
                    <Box sx={{ flex: 1, minWidth: 140 }}>
                      <Typography sx={{ fontWeight: 600, fontSize: '0.875rem', overflowWrap: 'anywhere' }}>{share.sharedWith}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        Expires {formatDate(share.expiresAt)}
                      </Typography>
                    </Box>
                    <TextField
                      select
                      value={share.permission}
                      onChange={(e) => void handlePermissionChange(share.sharedWith, e.target.value as SharePermission)}
                      slotProps={{ htmlInput: { 'aria-label': `Permission for ${share.sharedWith}` } }}
                      sx={{ minWidth: 150 }}
                    >
                      {(Object.keys(PERMISSION_LABELS) as SharePermission[]).map((p) => (
                        <MenuItem key={p} value={p}>
                          {PERMISSION_LABELS[p]}
                        </MenuItem>
                      ))}
                    </TextField>
                    <Tooltip title="Remove access">
                      <IconButton aria-label={`Remove access for ${share.sharedWith}`} onClick={() => void handleRevoke(share.sharedWith)} sx={{ color: 'error.main' }}>
                        <PersonRemoveRoundedIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </Box>
                ))}
              </Box>
            )}
          </Box>

          {/* Public links */}
          <Box component="section" aria-labelledby="share-links-heading" sx={{ p: 2, borderRadius: '14px', bgcolor: 'surface2' }}>
            <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', mb: 1.5 }}>
              <Box aria-hidden sx={{ width: 36, height: 36, borderRadius: '10px', display: 'grid', placeItems: 'center', bgcolor: 'background.paper', color: 'accentInk' }}>
                <LinkRoundedIcon fontSize="small" />
              </Box>
              <Box>
                <Typography id="share-links-heading" component="h3" sx={{ fontWeight: 600, fontSize: '0.875rem' }}>
                  Public links
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  No sign-in needed to download
                </Typography>
              </Box>
            </Stack>

            {publicLinksError && <Alert severity="error" sx={{ mb: 1.5 }}>{publicLinksError}</Alert>}

            {publicLinksLoading ? (
              <CircularProgress size={22} aria-label="Loading links" />
            ) : (
              <Stack spacing={1.25} sx={{ mb: 2 }}>
                {publicLinks.map((link) => (
                  <Box key={link.token}>
                    <Stack direction="row" spacing={1}>
                      <TextField
                        fullWidth
                        value={linkUrl(link.token)}
                        slotProps={{
                          htmlInput: { readOnly: true, 'aria-label': 'Public link address' },
                          input: { sx: { bgcolor: 'background.paper', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: '0.8125rem' } }
                        }}
                        onFocus={(e) => e.target.select()}
                      />
                      <Button variant="outlined" color="inherit" startIcon={<ContentCopyRoundedIcon aria-hidden />} onClick={() => void handleCopy(link.token)} sx={{ flexShrink: 0 }}>
                        Copy
                      </Button>
                      <Tooltip title="Delete link">
                        <IconButton aria-label="Delete this public link" onClick={() => void handleDeleteLink(link.token)} sx={{ color: 'error.main', flexShrink: 0 }}>
                          <DeleteOutlineRoundedIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </Stack>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 0.5 }}>
                      {link.hasPassword && <LockRoundedIcon sx={{ fontSize: 14 }} aria-label="Password protected" />}
                      {link.downloadCount} download{link.downloadCount === 1 ? '' : 's'} · expires {formatDate(link.expiresAt)}
                    </Typography>
                  </Box>
                ))}
              </Stack>
            )}

            <Stack spacing={1.5}>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ alignItems: { sm: 'center' } }}>
                <FormControlLabel
                  control={<Switch checked={linkUsePassword} onChange={(e) => setLinkUsePassword(e.target.checked)} />}
                  label="Require password"
                />
                <TextField
                  label="Link expires"
                  type="date"
                  value={linkExpiryDate}
                  onChange={(e) => setLinkExpiryDate(e.target.value)}
                  slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: todayStr }, input: { sx: { bgcolor: 'background.paper' } } }}
                  sx={{ width: { sm: 170 } }}
                />
              </Stack>
              {linkUsePassword && (
                <TextField
                  label="Link password"
                  type="password"
                  autoComplete="new-password"
                  value={linkPassword}
                  onChange={(e) => setLinkPassword(e.target.value)}
                  slotProps={{ input: { sx: { bgcolor: 'background.paper' } } }}
                />
              )}
              <Button
                variant="outlined"
                color="inherit"
                startIcon={<LinkRoundedIcon aria-hidden />}
                onClick={() => void handleCreatePublicLink()}
                disabled={creatingLink || (linkUsePassword && !linkPassword.trim())}
                sx={{ alignSelf: 'flex-start' }}
              >
                {creatingLink ? 'Creating…' : publicLinks.length > 0 ? 'Create another link' : 'Create public link'}
              </Button>
            </Stack>
          </Box>
        </DialogContent>
        <DialogActions sx={{ borderTop: 1, borderColor: 'divider' }}>
          <Button variant="contained" onClick={onClose}>
            Done
          </Button>
        </DialogActions>
      </Dialog>

      <SuccessToast message={toast} onClose={() => setToast('')} autoHideDuration={2500} />
    </>
  );
}
