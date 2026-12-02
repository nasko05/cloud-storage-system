import React from 'react';
import { Box, Button, IconButton, Tooltip, Typography } from '@mui/material';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import type { ItemAction, ItemActionKey } from './itemActions';
import { ItemActionIcon } from './ItemActionIcon';

export interface SelectionBarProps {
  count: number;
  actions: ItemAction[];
  onAction: (key: ItemActionKey) => void;
  onClear: () => void;
}

/** Short toolbar labels; the full label (e.g. "Download 3 as ZIP") stays the accessible name. */
const SHORT_LABEL: Record<ItemActionKey, string> = {
  open: 'Open',
  preview: 'Preview',
  share: 'Share',
  download: 'Download',
  move: 'Move',
  rename: 'Rename',
  delete: 'Delete'
};

/**
 * Shown in place of the folder toolbar while anything is selected, so every
 * action is one tab-stop away — no right-click needed.
 */
export function SelectionBar({ count, actions, onAction, onClear }: SelectionBarProps): React.ReactElement {
  const label = count === 1 ? '1 selected' : `${count} selected`;
  return (
    <Box
      role="toolbar"
      aria-label="Selection actions"
      sx={{
        display: 'flex',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 0.5,
        minHeight: 56,
        py: 1,
        pl: 1,
        pr: 1,
        borderRadius: '14px',
        bgcolor: 'accentSoft',
        border: 1,
        borderColor: 'selection'
      }}
    >
      <Tooltip title="Clear selection (Esc)">
        <IconButton size="small" aria-label="Clear selection" onClick={onClear} sx={{ color: 'accentInk' }}>
          <CloseRoundedIcon fontSize="small" />
        </IconButton>
      </Tooltip>
      <Typography role="status" aria-live="polite" sx={{ fontWeight: 600, color: 'accentInk', mr: 1.5 }}>
        {label}
      </Typography>
      {actions
        .filter((action) => action.key !== 'open')
        .map((action) => (
          <Button
            key={action.key}
            size="small"
            color={action.danger ? 'error' : 'inherit'}
            aria-label={action.label}
            startIcon={<ItemActionIcon action={action.key} />}
            onClick={() => onAction(action.key)}
            sx={{
              color: action.danger ? 'error.main' : 'text.primary',
              ...(action.danger && { ml: { sm: 'auto' }, bgcolor: 'background.paper' })
            }}
          >
            {SHORT_LABEL[action.key]}
          </Button>
        ))}
    </Box>
  );
}
