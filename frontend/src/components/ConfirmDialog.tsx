import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  useMediaQuery
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded';

export interface ConfirmOptions {
  title: string;
  message: string;
  /** Label of the confirming button (defaults to "Delete" for danger, else "Confirm"). */
  confirmLabel?: string;
  cancelLabel?: string;
  /** Destructive actions get a red confirm button and a warning icon. */
  danger?: boolean;
}

/** Ask the user to confirm; resolves `true` on confirm, `false` on cancel/Esc. */
export type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFn | null>(null);

interface PendingConfirm extends ConfirmOptions {
  resolve: (value: boolean) => void;
}

export interface ConfirmDialogProps extends ConfirmOptions {
  open: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

/**
 * The accessible replacement for `window.confirm`: an alert dialog whose
 * initial focus is the safe choice (Cancel), so Enter never destroys data.
 */
export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel = 'Cancel',
  danger = false,
  onCancel,
  onConfirm
}: ConfirmDialogProps): React.ReactElement {
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'));

  return (
    <Dialog
      open={open}
      onClose={onCancel}
      maxWidth="xs"
      fullWidth
      role="alertdialog"
      aria-labelledby="confirm-dialog-title"
      aria-describedby="confirm-dialog-message"
      slotProps={{ paper: { sx: fullScreen ? { m: 2, width: 'calc(100% - 32px)' } : undefined } }}
    >
      <DialogTitle id="confirm-dialog-title" sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, pb: 1 }}>
        {danger && (
          <Box
            aria-hidden
            sx={{
              width: 44,
              height: 44,
              borderRadius: '12px',
              display: 'grid',
              placeItems: 'center',
              bgcolor: 'tile.pdf.bg',
              color: 'error.main'
            }}
          >
            <WarningAmberRoundedIcon />
          </Box>
        )}
        {title}
      </DialogTitle>
      <DialogContent>
        <DialogContentText id="confirm-dialog-message" sx={{ color: 'text.secondary' }}>
          {message}
        </DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button variant="outlined" color="inherit" onClick={onCancel} autoFocus>
          {cancelLabel}
        </Button>
        <Button variant="contained" color={danger ? 'error' : 'primary'} onClick={onConfirm}>
          {confirmLabel ?? (danger ? 'Delete' : 'Confirm')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

/** Provides `useConfirm()` to the tree and renders the single shared dialog. */
export function ConfirmProvider({ children }: { children: React.ReactNode }): React.ReactElement {
  const [pending, setPending] = useState<PendingConfirm | null>(null);
  // Keep the last options while the dialog animates closed so the text doesn't blank out.
  const lastOptions = useRef<ConfirmOptions>({ title: '', message: '' });

  const confirm = useCallback<ConfirmFn>(
    (options) =>
      new Promise<boolean>((resolve) => {
        lastOptions.current = options;
        setPending({ ...options, resolve });
      }),
    []
  );

  const settle = (value: boolean): void => {
    pending?.resolve(value);
    setPending(null);
  };

  const shown = pending ?? lastOptions.current;

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <ConfirmDialog
        open={pending !== null}
        title={shown.title}
        message={shown.message}
        confirmLabel={shown.confirmLabel}
        cancelLabel={shown.cancelLabel}
        danger={shown.danger}
        onCancel={() => settle(false)}
        onConfirm={() => settle(true)}
      />
    </ConfirmContext.Provider>
  );
}

export function useConfirm(): ConfirmFn {
  const confirm = useContext(ConfirmContext);
  if (!confirm) {
    throw new Error('useConfirm must be used inside <ConfirmProvider>');
  }
  return confirm;
}
