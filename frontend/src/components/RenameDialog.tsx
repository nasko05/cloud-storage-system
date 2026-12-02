import React, { useEffect, useState } from 'react';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
  useMediaQuery
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import type { RenameTarget } from '../types/drive';


export interface RenameDialogProps {
  target: RenameTarget;
  onClose: () => void;
  onSubmit: (newName: string) => void;
}

export function RenameDialog({
  target,
  onClose,
  onSubmit
}: RenameDialogProps): React.ReactElement {
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'));
  const currentName =
    target?.type === 'file'
      ? target.file.filename
      : target?.type === 'folder'
        ? target.folder.name
        : '';

  const [name, setName] = useState(currentName);

  // Reset name when target changes
  useEffect(() => {
    setName(currentName);
  }, [currentName]);

  const handleSubmit = (): void => {
    const trimmed = name.trim();
    if (trimmed && trimmed !== currentName) {
      onSubmit(trimmed);
    }
    onClose();
  };

  const handleKeyDown = (e: React.KeyboardEvent): void => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <Dialog
      open={target !== null}
      onClose={onClose}
      fullScreen={fullScreen}
      maxWidth="xs"
      fullWidth
      aria-labelledby="rename-dialog-title"
    >
      <DialogTitle id="rename-dialog-title">
        Rename {target?.type === 'folder' ? 'folder' : 'file'}
      </DialogTitle>
      <DialogContent>
        <TextField
          autoFocus
          fullWidth
          label="Name"
          value={name}
          onFocus={(e) => {
            // Select the name without its extension, so typing keeps ".pdf" etc.
            const dot = e.target.value.lastIndexOf('.');
            e.target.setSelectionRange(0, target?.type === 'file' && dot > 0 ? dot : e.target.value.length);
          }}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={handleKeyDown}
          sx={{ mt: 1 }}
        />
      </DialogContent>
      <DialogActions>
        <Button variant="outlined" color="inherit" onClick={onClose}>
          Cancel
        </Button>
        <Button
          onClick={handleSubmit}
          variant="contained"
          disabled={!name.trim() || name.trim() === currentName}
        >
          Rename
        </Button>
      </DialogActions>
    </Dialog>
  );
}
