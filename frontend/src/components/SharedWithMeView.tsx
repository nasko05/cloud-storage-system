import React from 'react';
import { Avatar, Box, Chip, CircularProgress, IconButton, Stack, Tooltip, Typography } from '@mui/material';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import FolderSharedRoundedIcon from '@mui/icons-material/FolderSharedRounded';
import type { SharedFile } from '../types/drive';
import { formatDate } from '../utils';
import { FileTypeTile } from './FileTypeTile';

interface SharedWithMeViewProps {
  files: SharedFile[];
  loading: boolean;
  onDownload: (file: SharedFile) => void;
}

const PERMISSION_LABEL: Record<SharedFile['permission'], string> = {
  read: 'Can view',
  download: 'Can download',
  edit: 'Can edit'
};

/** Files other people have shared with this account. */
export function SharedWithMeView({ files, loading, onDownload }: SharedWithMeViewProps): React.ReactElement {
  if (loading) {
    return (
      <Stack sx={{ alignItems: 'center', py: 8 }}>
        <CircularProgress size={32} aria-label="Loading shared files" />
      </Stack>
    );
  }

  if (files.length === 0) {
    return (
      <Stack spacing={1.25} sx={{ alignItems: 'center', py: 10, textAlign: 'center' }}>
        <Box aria-hidden sx={{ width: 64, height: 64, borderRadius: '20px', display: 'grid', placeItems: 'center', bgcolor: 'accentSoft' }}>
          <FolderSharedRoundedIcon sx={{ fontSize: 30, color: 'accentInk' }} />
        </Box>
        <Typography component="h2" sx={{ fontWeight: 600 }}>
          Nothing shared yet
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Files that others share with you will show up here.
        </Typography>
      </Stack>
    );
  }

  return (
    <Box
      component="ul"
      sx={{
        listStyle: 'none',
        m: 0,
        p: 0,
        border: 1,
        borderColor: 'divider',
        borderRadius: '14px',
        bgcolor: 'background.paper',
        boxShadow: 'var(--drive-shadow-1)',
        overflow: 'hidden'
      }}
    >
      {files.map((file, index) => {
        const canDownload = file.permission === 'download' || file.permission === 'edit';
        return (
          <Box
            component="li"
            key={file.fileId}
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1.5,
              px: 2,
              py: 1.25,
              borderTop: index === 0 ? 0 : 1,
              borderColor: 'divider',
              flexWrap: { xs: 'wrap', sm: 'nowrap' }
            }}
          >
            <FileTypeTile filename={file.filename} size={36} />
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography noWrap sx={{ fontWeight: 600, fontSize: '0.875rem' }}>
                {file.filename}
              </Typography>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                <Avatar
                  aria-hidden
                  sx={{ width: 20, height: 20, fontSize: 11, fontWeight: 700, bgcolor: 'accentSoft', color: 'accentInk' }}
                >
                  {(file.sharedByEmail || '?').charAt(0).toUpperCase()}
                </Avatar>
                <Typography variant="caption" color="text.secondary">
                  From {file.sharedByEmail} · Expires {formatDate(file.expiresAt)}
                </Typography>
              </Stack>
            </Box>
            <Chip size="small" label={PERMISSION_LABEL[file.permission]} sx={{ bgcolor: 'accentSoft', color: 'accentInk' }} />
            {canDownload ? (
              <Tooltip title="Download">
                <IconButton aria-label={`Download ${file.filename}`} onClick={() => onDownload(file)}>
                  <DownloadRoundedIcon />
                </IconButton>
              </Tooltip>
            ) : (
              <Box sx={{ width: 40 }} />
            )}
          </Box>
        );
      })}
    </Box>
  );
}
