import React from 'react';
import { Box, Paper, Typography } from '@mui/material';

interface UploadDropOverlayProps {
  visible: boolean;
}

export function UploadDropOverlay({ visible }: UploadDropOverlayProps): React.ReactElement | null {
  if (!visible) return null;

  return (
    <Box
      sx={{
        position: 'fixed',
        inset: 0,
        zIndex: (theme) => theme.zIndex.modal + 10,
        bgcolor: 'scrim',
        border: '3px dashed',
        borderColor: 'primary.main',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        p: 3,
        pointerEvents: 'none'
      }}
    >
      <Paper
        elevation={0}
        sx={{
          borderRadius: '20px',
          px: 4,
          py: 3,
          textAlign: 'center',
          bgcolor: 'background.paper',
          boxShadow: 'var(--drive-shadow-3)'
        }}
      >
        <Typography variant="h6" sx={{ fontWeight: 700 }}>
          Drop files or folders to upload
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
          Folder structure is preserved automatically.
        </Typography>
      </Paper>
    </Box>
  );
}
