import React, { useState } from 'react';
import { Box, Button, IconButton, LinearProgress, Paper, Stack, Tooltip, Typography } from '@mui/material';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import ExpandLessRoundedIcon from '@mui/icons-material/ExpandLessRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import ErrorRoundedIcon from '@mui/icons-material/ErrorRounded';
import type { UploadItemProgress, UploadStats } from '../hooks/useUploadManager';

interface UploadProgressPanelProps {
  uploadItems: UploadItemProgress[];
  uploadStats: UploadStats;
  isUploading: boolean;
  onCancelUpload: () => void;
  /** Hide the tray once an upload has finished. */
  onDismiss: () => void;
}

const STATUS_LABEL: Record<string, string> = {
  queued: 'Waiting',
  uploading: 'Uploading',
  completed: 'Done',
  failed: 'Failed',
  canceled: 'Canceled'
};

/** Bottom-right upload tray: overall progress, per-file status, cancel / minimise. */
export function UploadProgressPanel({
  uploadItems,
  uploadStats,
  isUploading,
  onCancelUpload,
  onDismiss
}: UploadProgressPanelProps): React.ReactElement | null {
  const [collapsed, setCollapsed] = useState(false);
  if (uploadItems.length === 0) return null;

  const { completedCount, totalCount, failedCount, percent } = uploadStats;
  const title = isUploading
    ? `Uploading ${Math.min(completedCount + 1, totalCount)} of ${totalCount}`
    : failedCount > 0
      ? `${completedCount} uploaded, ${failedCount} failed`
      : `${completedCount} ${completedCount === 1 ? 'upload' : 'uploads'} complete`;

  return (
    <Paper
      component="aside"
      aria-label="Uploads"
      elevation={0}
      sx={{
        position: 'fixed',
        zIndex: (t) => t.zIndex.snackbar - 1,
        right: { xs: 8, sm: 24 },
        left: { xs: 8, sm: 'auto' },
        bottom: { xs: 152, md: 24 },
        width: { sm: 360 },
        p: 1.75,
        border: 1,
        borderColor: 'divider',
        boxShadow: 'var(--drive-shadow-3)',
        display: 'flex',
        flexDirection: 'column',
        gap: 1.25
      }}
    >
      <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
        <Typography role="status" aria-live="polite" sx={{ fontWeight: 600, flex: 1, minWidth: 0 }} noWrap>
          {title}
        </Typography>
        {isUploading && (
          <Button size="small" color="inherit" onClick={onCancelUpload} sx={{ color: 'text.secondary' }}>
            Cancel all
          </Button>
        )}
        <Tooltip title={collapsed ? 'Show files' : 'Hide files'}>
          <IconButton
            size="small"
            aria-label={collapsed ? 'Show upload details' : 'Hide upload details'}
            aria-expanded={!collapsed}
            onClick={() => setCollapsed((value) => !value)}
          >
            {collapsed ? <ExpandLessRoundedIcon fontSize="small" /> : <ExpandMoreRoundedIcon fontSize="small" />}
          </IconButton>
        </Tooltip>
        {!isUploading && (
          <Tooltip title="Close">
            <IconButton size="small" aria-label="Close uploads" onClick={onDismiss}>
              <CloseRoundedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        )}
      </Stack>
      <LinearProgress
        variant="determinate"
        value={percent}
        aria-label="Overall upload progress"
        color={failedCount > 0 && !isUploading ? 'error' : 'primary'}
        sx={{ height: 6 }}
      />
      {!collapsed && (
        <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, maxHeight: 220, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 1 }}>
          {uploadItems.map((item) => {
            const itemPercent = item.totalBytes > 0 ? Math.round((item.uploadedBytes / item.totalBytes) * 100) : 0;
            return (
              <Box component="li" key={item.id}>
                <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                  <Typography variant="body2" noWrap title={item.relativePath} sx={{ flex: 1, minWidth: 0 }}>
                    {item.relativePath}
                  </Typography>
                  {item.status === 'completed' && <CheckCircleRoundedIcon sx={{ fontSize: 18, color: 'success.main' }} aria-hidden />}
                  {item.status === 'failed' && <ErrorRoundedIcon sx={{ fontSize: 18, color: 'error.main' }} aria-hidden />}
                  <Typography variant="caption" color={item.status === 'failed' ? 'error.main' : 'text.secondary'}>
                    {STATUS_LABEL[item.status] ?? item.status}
                    {item.status === 'uploading' ? ` ${itemPercent}%` : ''}
                  </Typography>
                </Stack>
                {item.status === 'uploading' && (
                  <LinearProgress variant="determinate" value={itemPercent} aria-label={`${item.relativePath} progress`} sx={{ mt: 0.5, height: 4 }} />
                )}
                {item.error && (
                  <Typography variant="caption" color="error.main" component="div">
                    {item.error}
                  </Typography>
                )}
              </Box>
            );
          })}
        </Box>
      )}
    </Paper>
  );
}
