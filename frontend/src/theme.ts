import { createTheme } from '@mui/material/styles';
import type { FileTileColors, FileTileKind } from './theme-augment';

/**
 * Personal Drive design tokens.
 *
 * Light and dark schemes are emitted as CSS variables, so `sx` colour tokens
 * ('text.secondary', 'folder', 'tile.pdf.bg', …) switch with the scheme without
 * re-rendering. Every text pair below is WCAG AA (4.5:1) against the surface
 * it sits on; borders and icons that convey meaning are at least 3:1.
 */

/** localStorage key for the user's light / dark / system choice. */
export const COLOR_MODE_STORAGE_KEY = 'drive.colorMode';

const FONT_STACK =
  "'Inter', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";

const lightTiles: Record<FileTileKind, FileTileColors> = {
  pdf: { bg: '#FDECEC', fg: '#B42323' },
  doc: { bg: '#E8EEFF', fg: '#3347C4' },
  image: { bg: '#E5F4EE', fg: '#13704C' },
  sheet: { bg: '#E6F5EA', fg: '#186B34' },
  video: { bg: '#F3EAFD', fg: '#6B2DBF' },
  audio: { bg: '#FFF1E0', fg: '#8A4B08' },
  other: { bg: '#EEF0F6', fg: '#464E62' }
};

const darkTiles: Record<FileTileKind, FileTileColors> = {
  pdf: { bg: '#3A1C1F', fg: '#FF9C9C' },
  doc: { bg: '#1F2747', fg: '#A9B8FF' },
  image: { bg: '#15302A', fg: '#7FE0B8' },
  sheet: { bg: '#173020', fg: '#8BE3A6' },
  video: { bg: '#2D1E45', fg: '#CDA8FF' },
  audio: { bg: '#3A2A14', fg: '#F7C27A' },
  other: { bg: '#1E222D', fg: '#BCC2D1' }
};

export const theme = createTheme({
  cssVariables: { colorSchemeSelector: 'data-color-scheme' },
  colorSchemes: {
    light: {
      palette: {
        primary: { main: '#4F46E5', dark: '#4338CA', light: '#818CF8', contrastText: '#FFFFFF' },
        secondary: { main: '#0369A1' },
        background: { default: '#F5F6FA', paper: '#FFFFFF' },
        text: { primary: '#161A26', secondary: '#5C6377' },
        divider: '#E2E5EE',
        error: { main: '#C02626' },
        warning: { main: '#9A4A06' },
        info: { main: '#0369A1' },
        success: { main: '#15803D' },
        action: {
          hover: 'rgba(79, 70, 229, 0.05)',
          selected: 'rgba(79, 70, 229, 0.10)',
          focus: 'rgba(79, 70, 229, 0.12)'
        },
        folder: '#5B5BE0',
        accentSoft: '#ECEDFE',
        accentInk: '#4338CA',
        selection: '#E4E6FD',
        surface2: '#EEF0F6',
        borderStrong: '#8A91A3',
        scrim: 'rgba(15, 17, 26, 0.48)',
        tile: lightTiles
      }
    },
    dark: {
      palette: {
        // In dark mode the primary is a light indigo with dark text on filled
        // buttons, so the same token also works for links and outlines (8.9:1).
        primary: { main: '#AAB4FF', dark: '#8B97FF', light: '#C7CEFF', contrastText: '#0E1016' },
        secondary: { main: '#7CC4F5' },
        background: { default: '#0E1016', paper: '#161922' },
        text: { primary: '#ECEEF4', secondary: '#9AA1B2' },
        divider: '#2A2F3C',
        error: { main: '#FF8A8A' },
        warning: { main: '#F5B252' },
        info: { main: '#7CC4F5' },
        success: { main: '#5AD98A' },
        action: {
          hover: 'rgba(170, 180, 255, 0.08)',
          selected: 'rgba(170, 180, 255, 0.16)',
          focus: 'rgba(170, 180, 255, 0.20)'
        },
        folder: '#9AA5FF',
        accentSoft: 'rgba(129, 140, 248, 0.16)',
        accentInk: '#C7CEFF',
        selection: 'rgba(129, 140, 248, 0.22)',
        surface2: '#1E222D',
        borderStrong: '#6B7387',
        scrim: 'rgba(0, 0, 0, 0.62)',
        tile: darkTiles
      }
    }
  },
  shape: { borderRadius: 10 },
  typography: {
    fontFamily: FONT_STACK,
    h4: { fontWeight: 700, letterSpacing: '-0.02em', fontSize: '1.75rem' },
    h5: { fontWeight: 700, letterSpacing: '-0.02em', fontSize: '1.625rem' },
    h6: { fontWeight: 700, letterSpacing: '-0.01em', fontSize: '1.1875rem' },
    subtitle1: { fontWeight: 600 },
    subtitle2: { fontWeight: 600 },
    body2: { fontSize: '0.875rem' },
    caption: { fontSize: '0.8125rem' },
    overline: { fontSize: '0.75rem', fontWeight: 700, letterSpacing: '0.06em', lineHeight: 2 },
    button: { textTransform: 'none', fontWeight: 600 }
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        ':root': {
          '--drive-shadow-1': '0 1px 2px rgba(22, 26, 38, 0.06), 0 1px 3px rgba(22, 26, 38, 0.08)',
          '--drive-shadow-2': '0 4px 12px rgba(22, 26, 38, 0.08), 0 1px 3px rgba(22, 26, 38, 0.06)',
          '--drive-shadow-3': '0 24px 48px rgba(22, 26, 38, 0.18), 0 4px 12px rgba(22, 26, 38, 0.08)'
        },
        ':root[data-color-scheme="dark"]': {
          '--drive-shadow-1': '0 1px 2px rgba(0, 0, 0, 0.4)',
          '--drive-shadow-2': '0 4px 14px rgba(0, 0, 0, 0.45)',
          '--drive-shadow-3': '0 24px 60px rgba(0, 0, 0, 0.6)'
        },
        body: {
          WebkitFontSmoothing: 'antialiased',
          MozOsxFontSmoothing: 'grayscale'
        },
        '@media (prefers-reduced-motion: reduce)': {
          '*, *::before, *::after': {
            animationDuration: '0.01ms !important',
            transitionDuration: '0.01ms !important'
          }
        }
      }
    },
    MuiButtonBase: {
      styleOverrides: {
        root: ({ theme }) => ({
          '&.Mui-focusVisible': {
            outline: `2px solid ${theme.vars.palette.primary.main}`,
            outlineOffset: 2
          }
        })
      }
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: { borderRadius: 10, minHeight: 40, paddingInline: 16 },
        sizeSmall: { borderRadius: 8, minHeight: 34, paddingInline: 12 },
        sizeLarge: { borderRadius: 12, minHeight: 48, paddingInline: 20, fontSize: '0.9375rem' },
        outlined: ({ theme }) => ({
          borderColor: theme.vars.palette.divider,
          backgroundColor: theme.vars.palette.background.paper,
          boxShadow: 'var(--drive-shadow-1)'
        })
      }
    },
    MuiIconButton: {
      styleOverrides: {
        root: { borderRadius: 10 },
        sizeMedium: { width: 40, height: 40 },
        sizeSmall: { width: 32, height: 32, borderRadius: 8 }
      }
    },
    MuiPaper: {
      styleOverrides: {
        root: { backgroundImage: 'none' },
        rounded: { borderRadius: 14 }
      }
    },
    MuiCard: {
      styleOverrides: { root: { borderRadius: 14 } }
    },
    MuiDialog: {
      styleOverrides: {
        paper: { borderRadius: 20, boxShadow: 'var(--drive-shadow-3)' },
        paperFullScreen: { borderRadius: 0 }
      }
    },
    MuiBackdrop: {
      styleOverrides: {
        root: ({ theme }) => ({
          '&:not(.MuiBackdrop-invisible)': { backgroundColor: theme.vars.palette.scrim }
        })
      }
    },
    MuiDialogTitle: {
      styleOverrides: { root: { fontWeight: 700, fontSize: '1.1875rem' } }
    },
    MuiDialogActions: {
      styleOverrides: { root: { padding: '16px 24px', gap: 8 } }
    },
    MuiMenu: {
      styleOverrides: {
        paper: ({ theme }) => ({
          borderRadius: 12,
          boxShadow: 'var(--drive-shadow-2)',
          border: `1px solid ${theme.vars.palette.divider}`
        })
      }
    },
    MuiMenuItem: {
      styleOverrides: { root: { borderRadius: 8, marginInline: 4, minHeight: 40 } }
    },
    MuiListItemButton: {
      styleOverrides: { root: { borderRadius: 10 } }
    },
    MuiChip: {
      styleOverrides: {
        root: { borderRadius: 999, fontWeight: 600 },
        sizeSmall: { fontSize: '0.75rem', height: 24 }
      }
    },
    MuiToggleButtonGroup: {
      styleOverrides: {
        root: ({ theme }) => ({
          backgroundColor: theme.vars.palette.surface2,
          borderRadius: 10,
          padding: 3,
          gap: 2
        })
      }
    },
    MuiToggleButton: {
      styleOverrides: {
        root: ({ theme }) => ({
          border: 'none',
          borderRadius: '8px !important',
          minHeight: 34,
          paddingBlock: 4,
          paddingInline: 10,
          color: theme.vars.palette.text.secondary,
          fontWeight: 600,
          '&.Mui-selected': {
            color: theme.vars.palette.text.primary,
            backgroundColor: theme.vars.palette.background.paper,
            boxShadow: 'var(--drive-shadow-1)',
            '&:hover': { backgroundColor: theme.vars.palette.background.paper }
          }
        })
      }
    },
    MuiTab: {
      styleOverrides: { root: { textTransform: 'none', fontWeight: 600 } }
    },
    MuiTooltip: {
      defaultProps: { arrow: true },
      styleOverrides: { tooltip: { borderRadius: 8, fontSize: '0.8125rem' } }
    },
    MuiAlert: {
      styleOverrides: { root: { borderRadius: 12 } }
    },
    MuiTextField: {
      defaultProps: { size: 'small' }
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: { borderRadius: 10 },
        notchedOutline: ({ theme }) => ({ borderColor: theme.vars.palette.borderStrong })
      }
    },
    MuiLinearProgress: {
      styleOverrides: {
        root: { borderRadius: 999 },
        bar: { borderRadius: 999 }
      }
    },
    MuiBottomNavigationAction: {
      styleOverrides: {
        root: { minWidth: 64 },
        label: { fontSize: '0.75rem', fontWeight: 600, '&.Mui-selected': { fontSize: '0.75rem' } }
      }
    }
  }
});

/** The file-type tile a filename maps to (colour and icon). */
export function fileTileKind(filename: string): FileTileKind {
  const ext = filename.split('.').pop()?.toLowerCase() ?? '';
  if (ext === 'pdf') return 'pdf';
  if (['doc', 'docx', 'txt', 'md', 'rtf', 'odt', 'ppt', 'pptx', 'key', 'pages'].includes(ext)) return 'doc';
  if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'svg', 'avif', 'heic'].includes(ext)) return 'image';
  if (['xls', 'xlsx', 'csv', 'ods', 'numbers'].includes(ext)) return 'sheet';
  if (['mp4', 'mov', 'webm', 'm4v', 'avi', 'mkv', 'mpg', 'mpeg', 'wmv', 'flv', 'ogv'].includes(ext)) return 'video';
  if (['mp3', 'wav', 'flac', 'm4a', 'aac', 'ogg'].includes(ext)) return 'audio';
  return 'other';
}
