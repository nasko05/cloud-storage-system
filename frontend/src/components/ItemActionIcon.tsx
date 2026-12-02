import React from 'react';
import FolderOpenRoundedIcon from '@mui/icons-material/FolderOpenRounded';
import VisibilityRoundedIcon from '@mui/icons-material/VisibilityRounded';
import EditRoundedIcon from '@mui/icons-material/EditRounded';
import DriveFileMoveRoundedIcon from '@mui/icons-material/DriveFileMoveRounded';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import ShareRoundedIcon from '@mui/icons-material/ShareRounded';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import type { ItemActionKey } from './itemActions';

const ICONS: Record<ItemActionKey, typeof DownloadRoundedIcon> = {
  open: FolderOpenRoundedIcon,
  preview: VisibilityRoundedIcon,
  rename: EditRoundedIcon,
  move: DriveFileMoveRoundedIcon,
  download: DownloadRoundedIcon,
  share: ShareRoundedIcon,
  delete: DeleteOutlineRoundedIcon
};

/** The icon for an item action; decorative (the action's label names it). */
export function ItemActionIcon({
  action,
  fontSize = 'small'
}: {
  action: ItemActionKey;
  fontSize?: 'small' | 'medium';
}): React.ReactElement {
  const Icon = ICONS[action];
  return <Icon fontSize={fontSize} aria-hidden />;
}
