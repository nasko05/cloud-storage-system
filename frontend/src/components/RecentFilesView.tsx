import React from 'react';
import { Box, ButtonBase, IconButton, Stack, Tooltip, Typography } from '@mui/material';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import HistoryRoundedIcon from '@mui/icons-material/HistoryRounded';
import type { FileAccessRecord } from '../hooks/useFileAccessHistory';
import { FileTypeTile } from './FileTypeTile';

interface RecentFilesViewProps {
  recentFiles: FileAccessRecord[];
  onOpenFile: (record: FileAccessRecord) => void;
  onRemoveFile: (record: FileAccessRecord) => void;
}

function lastOpened(iso: string): string {
  return new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}

/** Files recently opened on this device (kept in this browser only). */
export function RecentFilesView({ recentFiles, onOpenFile, onRemoveFile }: RecentFilesViewProps): React.ReactElement {
  if (recentFiles.length === 0) {
    return (
      <Stack spacing={1.25} sx={{ alignItems: 'center', py: 10, textAlign: 'center' }}>
        <Box aria-hidden sx={{ width: 64, height: 64, borderRadius: '20px', display: 'grid', placeItems: 'center', bgcolor: 'accentSoft' }}>
          <HistoryRoundedIcon sx={{ fontSize: 30, color: 'accentInk' }} />
        </Box>
        <Typography component="h2" sx={{ fontWeight: 600 }}>
          Nothing opened yet
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Files you download from this browser show up here.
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
      {recentFiles.map((record, index) => (
        <Box
          component="li"
          key={record.fileId}
          sx={{ display: 'flex', alignItems: 'center', gap: 0.5, pr: 1, borderTop: index === 0 ? 0 : 1, borderColor: 'divider' }}
        >
          <ButtonBase
            onClick={() => onOpenFile(record)}
            aria-label={`Download ${record.filename}`}
            sx={{
              flex: 1,
              minWidth: 0,
              display: 'flex',
              justifyContent: 'flex-start',
              gap: 1.5,
              px: 2,
              py: 1.25,
              textAlign: 'left',
              '&:hover': { bgcolor: 'action.hover' }
            }}
          >
            <FileTypeTile filename={record.filename} size={36} />
            <Box sx={{ minWidth: 0 }}>
              <Typography noWrap sx={{ fontWeight: 600, fontSize: '0.875rem' }}>
                {record.filename}
              </Typography>
              <Typography variant="caption" color="text.secondary" component="div">
                Last opened {lastOpened(record.lastAccessedAt)}
              </Typography>
            </Box>
          </ButtonBase>
          <Tooltip title="Remove from recent">
            <IconButton aria-label={`Remove ${record.filename} from recent files`} onClick={() => onRemoveFile(record)} sx={{ color: 'text.secondary' }}>
              <CloseRoundedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>
      ))}
    </Box>
  );
}
