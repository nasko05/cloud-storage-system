import React from 'react';
import ReactDOM from 'react-dom/client';
import { CssBaseline } from '@mui/material';
import { ThemeProvider } from '@mui/material/styles';
import { Root } from './Root';
import { theme } from './theme';
import { ConfirmProvider } from './components/ConfirmDialog';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';

/** localStorage key for the user's light / dark / system choice. */
const COLOR_MODE_STORAGE_KEY = 'drive.colorMode';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Root element not found');
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <ThemeProvider theme={theme} defaultMode="system" modeStorageKey={COLOR_MODE_STORAGE_KEY}>
      <CssBaseline enableColorScheme />
      <ConfirmProvider>
        <Root />
      </ConfirmProvider>
    </ThemeProvider>
  </React.StrictMode>
);
