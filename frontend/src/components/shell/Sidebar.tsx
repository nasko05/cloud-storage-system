import React, { useState } from 'react';
import {
  Box,
  Button,
  ButtonBase,
  Divider,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Typography
} from '@mui/material';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import FolderRoundedIcon from '@mui/icons-material/FolderRounded';
import FolderSharedRoundedIcon from '@mui/icons-material/FolderSharedRounded';
import HistoryRoundedIcon from '@mui/icons-material/HistoryRounded';
import CreateNewFolderRoundedIcon from '@mui/icons-material/CreateNewFolderRounded';
import UploadFileRoundedIcon from '@mui/icons-material/UploadFileRounded';
import DriveFolderUploadRoundedIcon from '@mui/icons-material/DriveFolderUploadRounded';
import type { DriveFolder, DriveTab } from '../../types/drive';
import { FolderTree } from './FolderTree';

export interface SidebarProps {
  driveTab: DriveTab;
  onTabChange: (tab: DriveTab) => void;
  /** Disable "New" while an upload or load is running. */
  newDisabled: boolean;
  onNewFolder: () => void;
  onUploadFiles: () => void;
  onUploadFolder: () => void;
  folderTreeByPath: Record<string, DriveFolder[]>;
  expandedFolders: Set<string>;
  currentPath: string;
  loading: boolean;
  onSelectFolder: (path: string) => void;
  onToggleFolder: (path: string) => void;
}

const NAV: Array<{ tab: DriveTab; label: string; Icon: typeof FolderRoundedIcon }> = [
  { tab: 'my-drive', label: 'My files', Icon: FolderRoundedIcon },
  { tab: 'shared-with-me', label: 'Shared with me', Icon: FolderSharedRoundedIcon },
  { tab: 'recent', label: 'Recent', Icon: HistoryRoundedIcon }
];

const navItemSx = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'flex-start',
  gap: 1.5,
  width: '100%',
  height: 40,
  px: 1.5,
  borderRadius: '10px',
  color: 'text.secondary',
  fontWeight: 500,
  fontSize: '0.875rem',
  '&:hover': { bgcolor: 'action.hover', color: 'text.primary' },
  '&[aria-current="page"]': { bgcolor: 'accentSoft', color: 'accentInk', fontWeight: 600 }
} as const;

/** "New" menu, the three top-level views, and the folder tree. */
export function Sidebar({
  driveTab,
  onTabChange,
  newDisabled,
  onNewFolder,
  onUploadFiles,
  onUploadFolder,
  folderTreeByPath,
  expandedFolders,
  currentPath,
  loading,
  onSelectFolder,
  onToggleFolder
}: SidebarProps): React.ReactElement {
  const [newAnchor, setNewAnchor] = useState<HTMLElement | null>(null);
  const runNew = (action: () => void): void => {
    setNewAnchor(null);
    action();
  };

  return (
    <Box
      component="nav"
      aria-label="Drive"
      sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, p: 1.5, height: '100%', minHeight: 0 }}
    >
      <Button
        variant="contained"
        size="large"
        startIcon={<AddRoundedIcon aria-hidden />}
        disabled={newDisabled}
        aria-haspopup="menu"
        aria-expanded={newAnchor ? 'true' : undefined}
        onClick={(event) => setNewAnchor(event.currentTarget)}
        sx={{ justifyContent: 'flex-start', boxShadow: 'var(--drive-shadow-2)' }}
      >
        New
      </Button>
      <Menu
        anchorEl={newAnchor}
        open={newAnchor !== null}
        onClose={() => setNewAnchor(null)}
        slotProps={{ paper: { sx: { minWidth: 220 } } }}
      >
        <MenuItem onClick={() => runNew(onNewFolder)}>
          <ListItemIcon>
            <CreateNewFolderRoundedIcon fontSize="small" aria-hidden />
          </ListItemIcon>
          <ListItemText>New folder</ListItemText>
          <Typography variant="caption" color="text.secondary" sx={{ ml: 2 }}>
            N
          </Typography>
        </MenuItem>
        <Divider />
        <MenuItem onClick={() => runNew(onUploadFiles)}>
          <ListItemIcon>
            <UploadFileRoundedIcon fontSize="small" aria-hidden />
          </ListItemIcon>
          <ListItemText>Upload files</ListItemText>
          <Typography variant="caption" color="text.secondary" sx={{ ml: 2 }}>
            U
          </Typography>
        </MenuItem>
        <MenuItem onClick={() => runNew(onUploadFolder)}>
          <ListItemIcon>
            <DriveFolderUploadRoundedIcon fontSize="small" aria-hidden />
          </ListItemIcon>
          <ListItemText>Upload folder</ListItemText>
        </MenuItem>
      </Menu>

      <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexDirection: 'column', gap: 0.25 }}>
        {NAV.map(({ tab, label, Icon }) => (
          <Box component="li" key={tab}>
            <ButtonBase
              aria-current={driveTab === tab && (tab !== 'my-drive' || currentPath === '') ? 'page' : undefined}
              onClick={() => (tab === 'my-drive' ? onSelectFolder('') : onTabChange(tab))}
              sx={navItemSx}
            >
              <Icon sx={{ fontSize: 20 }} aria-hidden />
              {label}
            </ButtonBase>
          </Box>
        ))}
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, minHeight: 0, flex: 1 }}>
        <Typography
          id="sidebar-folders-heading"
          component="h2"
          variant="overline"
          sx={{ px: 1.5, color: 'text.secondary' }}
        >
          Folders
        </Typography>
        <Box aria-labelledby="sidebar-folders-heading" role="group" sx={{ overflowY: 'auto', minHeight: 0, pr: 0.5 }}>
          <FolderTree
            folderTreeByPath={folderTreeByPath}
            expandedFolders={expandedFolders}
            currentPath={driveTab === 'my-drive' ? currentPath : null}
            loading={loading}
            onSelect={onSelectFolder}
            onToggle={onToggleFolder}
          />
        </Box>
      </Box>
    </Box>
  );
}
