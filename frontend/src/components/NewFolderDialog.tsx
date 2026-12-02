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

export interface NewFolderDialogProps {
  open: boolean;
  /** Where the folder will be created, shown to the user ('' is My files). */
  parentPath: string;
  onClose: () => void;
  onCreate: (name: string) => void;
}

export function NewFolderDialog({ open, parentPath, onClose, onCreate }: NewFolderDialogProps): React.ReactElement {
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'));
  const [name, setName] = useState('');

  useEffect(() => {
    if (open) setName('');
  }, [open]);

  const trimmed = name.trim();
  const submit = (event: React.FormEvent): void => {
    event.preventDefault();
    if (trimmed) onCreate(trimmed);
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullScreen={fullScreen}
      maxWidth="xs"
      fullWidth
      aria-labelledby="new-folder-title"
      slotProps={{ paper: { component: 'form', onSubmit: submit } as object }}
    >
      <DialogTitle id="new-folder-title">New folder</DialogTitle>
      <DialogContent>
        <TextField
          autoFocus
          fullWidth
          required
          label="Folder name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          helperText={`Created in ${parentPath || 'My files'}`}
          sx={{ mt: 1 }}
        />
      </DialogContent>
      <DialogActions>
        <Button variant="outlined" color="inherit" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" variant="contained" disabled={!trimmed}>
          Create
        </Button>
      </DialogActions>
    </Dialog>
  );
}
