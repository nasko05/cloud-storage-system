import React, { useState } from 'react';
import { IconButton, ListItemIcon, ListItemText, Menu, MenuItem, Tooltip } from '@mui/material';
import { useColorScheme } from '@mui/material/styles';
import LightModeRoundedIcon from '@mui/icons-material/LightModeRounded';
import DarkModeRoundedIcon from '@mui/icons-material/DarkModeRounded';
import SettingsBrightnessRoundedIcon from '@mui/icons-material/SettingsBrightnessRounded';
import CheckRoundedIcon from '@mui/icons-material/CheckRounded';

type Mode = 'light' | 'dark' | 'system';

const OPTIONS: Array<{ mode: Mode; label: string; Icon: typeof LightModeRoundedIcon }> = [
  { mode: 'light', label: 'Light', Icon: LightModeRoundedIcon },
  { mode: 'dark', label: 'Dark', Icon: DarkModeRoundedIcon },
  { mode: 'system', label: 'Match system', Icon: SettingsBrightnessRoundedIcon }
];

/** Light / dark / system picker. The choice is stored by the ThemeProvider. */
export function ColorModeToggle(): React.ReactElement | null {
  const { mode, systemMode, setMode } = useColorScheme();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);

  // `mode` is undefined until the provider has read storage on first render.
  if (!mode) return null;

  const resolved = mode === 'system' ? systemMode : mode;
  const CurrentIcon = resolved === 'dark' ? DarkModeRoundedIcon : LightModeRoundedIcon;
  const current = OPTIONS.find((option) => option.mode === mode);

  return (
    <>
      <Tooltip title="Appearance">
        <IconButton
          aria-label={`Appearance: ${current?.label ?? 'Light'}`}
          aria-haspopup="menu"
          aria-expanded={anchor ? 'true' : undefined}
          onClick={(event) => setAnchor(event.currentTarget)}
          sx={{ color: 'text.secondary' }}
        >
          <CurrentIcon />
        </IconButton>
      </Tooltip>
      <Menu
        anchorEl={anchor}
        open={anchor !== null}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        {OPTIONS.map(({ mode: option, label, Icon }) => (
          <MenuItem
            key={option}
            role="menuitemradio"
            aria-checked={mode === option}
            selected={mode === option}
            onClick={() => {
              setMode(option);
              setAnchor(null);
            }}
          >
            <ListItemIcon>
              <Icon fontSize="small" aria-hidden />
            </ListItemIcon>
            <ListItemText>{label}</ListItemText>
            {mode === option && <CheckRoundedIcon fontSize="small" sx={{ ml: 2 }} aria-hidden />}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}
