import React from 'react';
import { Box } from '@mui/material';
import InsertDriveFileRoundedIcon from '@mui/icons-material/InsertDriveFileRounded';
import PictureAsPdfRoundedIcon from '@mui/icons-material/PictureAsPdfRounded';
import DescriptionRoundedIcon from '@mui/icons-material/DescriptionRounded';
import ImageRoundedIcon from '@mui/icons-material/ImageRounded';
import TableChartRoundedIcon from '@mui/icons-material/TableChartRounded';
import MovieRoundedIcon from '@mui/icons-material/MovieRounded';
import AudioFileRoundedIcon from '@mui/icons-material/AudioFileRounded';
import FolderRoundedIcon from '@mui/icons-material/FolderRounded';
import { fileTileKind } from '../theme';
import type { FileTileKind } from '../theme-augment';
import { getExtension } from '../service/fileUtils';

const ICONS: Record<FileTileKind, typeof InsertDriveFileRoundedIcon> = {
  pdf: PictureAsPdfRoundedIcon,
  doc: DescriptionRoundedIcon,
  image: ImageRoundedIcon,
  sheet: TableChartRoundedIcon,
  video: MovieRoundedIcon,
  audio: AudioFileRoundedIcon,
  other: InsertDriveFileRoundedIcon
};

export interface FileTypeTileProps {
  /** File name (drives colour + icon). Omit and pass `folder` for a folder tile. */
  filename?: string;
  folder?: boolean;
  /** Square edge in px; for `fill` tiles this is ignored. */
  size?: number;
  /** Stretch to the parent's width/height (grid card media area). */
  fill?: boolean;
  /** Show the extension under the icon (large tiles only). */
  showExtension?: boolean;
}

/** A soft, type-coloured tile with an icon — the stand-in for a thumbnail. */
export function FileTypeTile({
  filename = '',
  folder = false,
  size = 32,
  fill = false,
  showExtension = false
}: FileTypeTileProps): React.ReactElement {
  const kind = folder ? null : fileTileKind(filename);
  const Icon = folder ? FolderRoundedIcon : ICONS[kind ?? 'other'];
  const iconSize = fill ? 34 : Math.round(size * 0.56);
  const extension = !folder && showExtension ? getExtension(filename) : undefined;

  return (
    <Box
      aria-hidden
      sx={{
        width: fill ? '100%' : size,
        height: fill ? '100%' : size,
        flexShrink: 0,
        borderRadius: fill ? '10px' : `${Math.max(8, Math.round(size / 4))}px`,
        display: 'grid',
        placeItems: 'center',
        bgcolor: folder ? 'accentSoft' : `tile.${kind}.bg`,
        color: folder ? 'folder' : `tile.${kind}.fg`
      }}
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0.5 }}>
        <Icon sx={{ fontSize: iconSize }} />
        {extension && extension !== filename.toLowerCase() && (
          <Box component="span" sx={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
            {extension.slice(0, 5)}
          </Box>
        )}
      </Box>
    </Box>
  );
}
