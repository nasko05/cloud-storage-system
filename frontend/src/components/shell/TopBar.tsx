import React, { useState } from 'react';
import {
  Avatar,
  Box,
  Button,
  Divider,
  IconButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Tooltip,
  Typography
} from '@mui/material';
import MenuRoundedIcon from '@mui/icons-material/MenuRounded';
import AutoAwesomeRoundedIcon from '@mui/icons-material/AutoAwesomeRounded';
import KeyRoundedIcon from '@mui/icons-material/KeyRounded';
import LogoutRoundedIcon from '@mui/icons-material/LogoutRounded';
import AutoStoriesRoundedIcon from '@mui/icons-material/AutoStoriesRounded';
import { BrandMark } from './BrandMark';
import { ColorModeToggle } from './ColorModeToggle';
import { SearchField } from './SearchField';
import type { SearchFileHit } from '../../types/drive';

export interface TopBarProps {
  email: string | null;
  /** Opens the navigation drawer (shown below the md breakpoint). */
  onOpenNav: () => void;
  onOpenFolder: (path: string) => void;
  onOpenFile: (file: SearchFileHit) => void;
  /** Omit when the server has no assistant configured. */
  onOpenAssistant?: () => void;
  /** Opens the passkeys dialog (list, add, remove). */
  onManagePasskeys?: () => void;
  onLogout: () => void;
  personalAreaUrl?: string;
}

function initials(email: string | null): string {
  if (!email) return '?';
  const name = email.split('@')[0];
  const parts = name.split(/[._-]+/).filter(Boolean);
  const letters = parts.length >= 2 ? parts[0][0] + parts[1][0] : name.slice(0, 2);
  return letters.toUpperCase();
}

export function TopBar({
  email,
  onOpenNav,
  onOpenFolder,
  onOpenFile,
  onOpenAssistant,
  onManagePasskeys,
  onLogout,
  personalAreaUrl
}: TopBarProps): React.ReactElement {
  const [accountAnchor, setAccountAnchor] = useState<HTMLElement | null>(null);

  return (
    <Box
      component="header"
      sx={{
        display: 'flex',
        alignItems: 'center',
        flexWrap: { xs: 'wrap', md: 'nowrap' },
        columnGap: { xs: 0.5, md: 2 },
        rowGap: 1,
        minHeight: 64,
        px: { xs: 1, md: 2.5 },
        py: { xs: 1, md: 0 },
        bgcolor: 'background.paper',
        borderBottom: 1,
        borderColor: 'divider',
        flexShrink: 0
      }}
    >
      <IconButton
        aria-label="Open navigation"
        onClick={onOpenNav}
        sx={{ display: { xs: 'inline-flex', md: 'none' }, color: 'text.secondary' }}
      >
        <MenuRoundedIcon />
      </IconButton>

      <Box sx={{ width: { md: 228 }, flexShrink: 0, mr: { xs: 'auto', md: 0 } }}>
        <BrandMark />
      </Box>

      <Box
        role="search"
        sx={{
          order: { xs: 10, md: 0 },
          flexBasis: { xs: '100%', md: 'auto' },
          flexGrow: 1,
          display: 'flex',
          minWidth: 0
        }}
      >
        <SearchField onOpenFolder={onOpenFolder} onOpenFile={onOpenFile} />
      </Box>

      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, ml: { md: 'auto' } }}>
        {onOpenAssistant && (
          <>
            <Button
              color="inherit"
              onClick={onOpenAssistant}
              startIcon={<AutoAwesomeRoundedIcon aria-hidden />}
              sx={{ display: { xs: 'none', lg: 'inline-flex' }, color: 'text.secondary' }}
            >
              Organize with AI
            </Button>
            <Tooltip title="Organize with AI">
              <IconButton
                aria-label="Organize with AI"
                onClick={onOpenAssistant}
                sx={{ display: { xs: 'inline-flex', lg: 'none' }, color: 'text.secondary' }}
              >
                <AutoAwesomeRoundedIcon />
              </IconButton>
            </Tooltip>
          </>
        )}
        <ColorModeToggle />
        <Tooltip title="Account">
          <IconButton
            aria-label={email ? `Account menu for ${email}` : 'Account menu'}
            aria-haspopup="menu"
            aria-expanded={accountAnchor ? 'true' : undefined}
            onClick={(event) => setAccountAnchor(event.currentTarget)}
          >
            <Avatar
              sx={{ width: 34, height: 34, fontSize: '0.8125rem', fontWeight: 700, bgcolor: 'accentSoft', color: 'accentInk' }}
            >
              {initials(email)}
            </Avatar>
          </IconButton>
        </Tooltip>
      </Box>

      <Menu
        anchorEl={accountAnchor}
        open={accountAnchor !== null}
        onClose={() => setAccountAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ paper: { sx: { minWidth: 240 } } }}
      >
        {email && (
          <Box sx={{ px: 2, py: 1 }}>
            <Typography variant="caption" color="text.secondary" component="div">
              Signed in as
            </Typography>
            <Typography sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{email}</Typography>
          </Box>
        )}
        {email && <Divider />}
        {personalAreaUrl && (
          <MenuItem component="a" href={personalAreaUrl} onClick={() => setAccountAnchor(null)}>
            <ListItemIcon>
              <AutoStoriesRoundedIcon fontSize="small" aria-hidden />
            </ListItemIcon>
            <ListItemText>Open My Space</ListItemText>
          </MenuItem>
        )}
        {onManagePasskeys && (
          <MenuItem
            onClick={() => {
              setAccountAnchor(null);
              onManagePasskeys();
            }}
          >
            <ListItemIcon>
              <KeyRoundedIcon fontSize="small" aria-hidden />
            </ListItemIcon>
            <ListItemText>Passkeys</ListItemText>
          </MenuItem>
        )}
        <MenuItem
          onClick={() => {
            setAccountAnchor(null);
            onLogout();
          }}
        >
          <ListItemIcon>
            <LogoutRoundedIcon fontSize="small" aria-hidden />
          </ListItemIcon>
          <ListItemText>Sign out</ListItemText>
        </MenuItem>
      </Menu>
    </Box>
  );
}
