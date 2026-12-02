import React from 'react';
import { render, type RenderResult } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { COLOR_MODE_STORAGE_KEY, theme } from './theme';
import { ConfirmProvider } from './components/ConfirmDialog';

/** Render inside the app's real theme and confirm-dialog provider. */
export function renderWithProviders(ui: React.ReactElement): RenderResult {
  return render(
    <ThemeProvider theme={theme} defaultMode="light" modeStorageKey={COLOR_MODE_STORAGE_KEY}>
      <ConfirmProvider>{ui}</ConfirmProvider>
    </ThemeProvider>
  );
}
