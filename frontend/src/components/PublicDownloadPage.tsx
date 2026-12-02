import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Box, Button, CircularProgress, Paper, Stack, TextField, Typography } from '@mui/material';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import LockRoundedIcon from '@mui/icons-material/LockRounded';
import TimerOffRoundedIcon from '@mui/icons-material/TimerOffRounded';
import type { PublicLinkInfo } from '../types/drive';
import { formatFileSize } from '../types/drive';
import { fetchPublicLinkInfo, getPublicDownloadUrl } from '../service/driveService';
import { formatDate } from '../utils';
import { BrandMark } from './shell/BrandMark';
import { FileTypeTile } from './FileTypeTile';

interface PublicDownloadPageProps {
  token: string;
}

function PageFrame({ children }: { children: React.ReactNode }): React.ReactElement {
  return (
    <Box sx={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column', bgcolor: 'background.default' }}>
      <Box component="header" sx={{ display: 'flex', alignItems: 'center', minHeight: 64, px: 3 }}>
        <BrandMark />
      </Box>
      <Box component="main" sx={{ flex: 1, display: 'grid', placeItems: 'center', px: 2, pt: 3, pb: 8 }}>
        {children}
      </Box>
      <Typography component="footer" variant="caption" color="text.secondary" sx={{ textAlign: 'center', py: 2.5 }}>
        Shared from a self-hosted Personal Drive
      </Typography>
    </Box>
  );
}

/** No-sign-in download page for a public link (/s/{token}). */
export function PublicDownloadPage({ token }: PublicDownloadPageProps): React.ReactElement {
  const [info, setInfo] = useState<PublicLinkInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [password, setPassword] = useState('');
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState('');

  const loadInfo = useCallback(
    async (isRefresh = false) => {
      if (!isRefresh) setLoading(true);
      if (!isRefresh) setError('');
      const result = await fetchPublicLinkInfo(token);
      if (result.info) {
        setInfo(result.info);
        setError('');
      } else if (!isRefresh) {
        setError(result.error ?? 'Link not found or expired');
      }
      setLoading(false);
    },
    [token]
  );

  useEffect(() => {
    void loadInfo();
  }, [loadInfo]);

  const handleDownload = async (event?: React.FormEvent): Promise<void> => {
    event?.preventDefault();
    setDownloading(true);
    setDownloadError('');
    const result = await getPublicDownloadUrl(token, info?.hasPassword ? password : undefined);
    if (result.downloadUrl) {
      const a = document.createElement('a');
      a.href = result.downloadUrl;
      a.download = info?.filename ?? 'download';
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      // Refresh to update the download count; a failed refresh keeps the page as is.
      void loadInfo(true);
    } else {
      setDownloadError(result.error ?? 'Download failed');
    }
    setDownloading(false);
  };

  if (loading) {
    return (
      <PageFrame>
        <CircularProgress aria-label="Loading link" />
      </PageFrame>
    );
  }

  if (error || !info) {
    return (
      <PageFrame>
        <Paper elevation={0} sx={{ width: '100%', maxWidth: 440, p: 4, textAlign: 'center', border: 1, borderColor: 'divider', borderRadius: '20px', boxShadow: 'var(--drive-shadow-2)' }}>
          <Box aria-hidden sx={{ width: 56, height: 56, mx: 'auto', mb: 2, borderRadius: '16px', display: 'grid', placeItems: 'center', bgcolor: 'tile.pdf.bg', color: 'error.main' }}>
            <TimerOffRoundedIcon sx={{ fontSize: 30 }} />
          </Box>
          <Typography component="h1" variant="h6" gutterBottom>
            This link isn’t available
          </Typography>
          <Typography color="text.secondary">{error || 'The link is invalid or has expired.'}</Typography>
        </Paper>
      </PageFrame>
    );
  }

  return (
    <PageFrame>
      <Paper
        component="section"
        aria-labelledby="public-file-name"
        elevation={0}
        sx={{ width: '100%', maxWidth: 480, overflow: 'hidden', border: 1, borderColor: 'divider', borderRadius: '20px', boxShadow: 'var(--drive-shadow-2)' }}
      >
        <Box sx={{ height: 168 }}>
          <FileTypeTile filename={info.filename} fill showExtension />
        </Box>
        <Stack spacing={2.5} sx={{ p: { xs: 3, sm: 3.5 } }}>
          <Box>
            <Typography variant="body2" color="text.secondary">
              Someone shared a file with you
            </Typography>
            <Typography id="public-file-name" component="h1" variant="h6" sx={{ overflowWrap: 'anywhere', mt: 0.5 }}>
              {info.filename}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              {formatFileSize(info.size)}
              {info.expiresAt ? ` · Link expires ${formatDate(info.expiresAt)}` : ''}
              {` · ${info.downloadCount} download${info.downloadCount === 1 ? '' : 's'}`}
            </Typography>
          </Box>

          {info.hasPassword && (
            <Stack direction="row" spacing={1.25} sx={{ alignItems: 'flex-start', p: 1.5, borderRadius: '12px', bgcolor: 'surface2', color: 'text.secondary' }}>
              <LockRoundedIcon fontSize="small" sx={{ mt: '2px' }} aria-hidden />
              <Typography variant="body2">This link is password protected. Ask the person who sent it for the password.</Typography>
            </Stack>
          )}

          <Stack component="form" spacing={1.75} onSubmit={(event) => void handleDownload(event)}>
            {info.hasPassword && (
              <TextField
                fullWidth
                size="medium"
                label="Password"
                type="password"
                autoComplete="off"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoFocus
              />
            )}
            {downloadError && <Alert severity="error">{downloadError}</Alert>}
            <Button
              type="submit"
              variant="contained"
              size="large"
              fullWidth
              startIcon={downloading ? <CircularProgress size={18} color="inherit" aria-hidden /> : <DownloadRoundedIcon aria-hidden />}
              disabled={downloading || (info.hasPassword && !password.trim())}
            >
              {downloading ? 'Preparing download…' : 'Download'}
            </Button>
          </Stack>
        </Stack>
      </Paper>
    </PageFrame>
  );
}
