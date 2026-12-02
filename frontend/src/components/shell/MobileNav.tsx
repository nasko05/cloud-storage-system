import React from 'react';
import { BottomNavigation, BottomNavigationAction, Paper } from '@mui/material';
import FolderRoundedIcon from '@mui/icons-material/FolderRounded';
import FolderSharedRoundedIcon from '@mui/icons-material/FolderSharedRounded';
import HistoryRoundedIcon from '@mui/icons-material/HistoryRounded';
import type { DriveTab } from '../../types/drive';

export interface MobileNavProps {
  driveTab: DriveTab;
  onTabChange: (tab: DriveTab) => void;
}

/** Phone navigation: the three top-level views as a bottom bar. */
export function MobileNav({ driveTab, onTabChange }: MobileNavProps): React.ReactElement {
  return (
    <Paper
      component="nav"
      aria-label="Main"
      square
      elevation={0}
      sx={{
        display: { xs: 'block', md: 'none' },
        borderTop: 1,
        borderColor: 'divider',
        pb: 'env(safe-area-inset-bottom)',
        flexShrink: 0
      }}
    >
      <BottomNavigation
        showLabels
        value={driveTab}
        onChange={(_event, value: DriveTab) => onTabChange(value)}
        sx={{ height: 64, bgcolor: 'transparent' }}
      >
        <BottomNavigationAction value="my-drive" aria-current={driveTab === 'my-drive' ? 'page' : undefined} label="Files" icon={<FolderRoundedIcon aria-hidden />} />
        <BottomNavigationAction value="shared-with-me" aria-current={driveTab === 'shared-with-me' ? 'page' : undefined} label="Shared" icon={<FolderSharedRoundedIcon aria-hidden />} />
        <BottomNavigationAction value="recent" aria-current={driveTab === 'recent' ? 'page' : undefined} label="Recent" icon={<HistoryRoundedIcon aria-hidden />} />
      </BottomNavigation>
    </Paper>
  );
}
