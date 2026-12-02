import React from 'react';
import { Box, ButtonBase, IconButton, Typography } from '@mui/material';
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded';
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import FolderRoundedIcon from '@mui/icons-material/FolderRounded';
import type { DriveFolder } from '../../types/drive';

export interface FolderTreeProps {
  /** Known child folders keyed by parent path ('' is the root). */
  folderTreeByPath: Record<string, DriveFolder[]>;
  expandedFolders: Set<string>;
  /** The open folder, or null when another view (Shared, Recent) is showing. */
  currentPath: string | null;
  loading: boolean;
  onSelect: (path: string) => void;
  onToggle: (path: string) => void;
}

const rowSx = {
  display: 'flex',
  alignItems: 'center',
  gap: 1,
  flex: 1,
  minWidth: 0,
  height: 36,
  px: 1,
  borderRadius: '8px',
  justifyContent: 'flex-start',
  color: 'text.secondary',
  fontSize: '0.875rem',
  '&:hover': { bgcolor: 'action.hover', color: 'text.primary' },
  '&[aria-current="page"]': { bgcolor: 'accentSoft', color: 'accentInk', fontWeight: 600 }
} as const;

/**
 * The folders the user has visited, as nested disclosure lists: each folder is
 * a button (aria-current marks the open one) with a separate expand toggle.
 */
export function FolderTree({
  folderTreeByPath,
  expandedFolders,
  currentPath,
  loading,
  onSelect,
  onToggle
}: FolderTreeProps): React.ReactElement {
  const renderLevel = (parentPath: string, depth: number): React.ReactNode => {
    const children = folderTreeByPath[parentPath] ?? [];
    if (children.length === 0) return null;
    return (
      <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, pl: depth > 0 ? 2 : 0 }}>
        {children.map((folder) => {
          const hasChildren = (folderTreeByPath[folder.path] ?? []).length > 0;
          const expanded = expandedFolders.has(folder.path);
          const isCurrent = currentPath === folder.path;
          return (
            <Box component="li" key={folder.folderId}>
              <Box sx={{ display: 'flex', alignItems: 'center' }}>
                {hasChildren ? (
                  <IconButton
                    size="small"
                    aria-expanded={expanded}
                    aria-label={`${expanded ? 'Collapse' : 'Expand'} ${folder.name}`}
                    onClick={() => onToggle(folder.path)}
                    sx={{ width: 28, height: 28, color: 'text.secondary' }}
                  >
                    {expanded ? <ExpandMoreRoundedIcon fontSize="small" /> : <ChevronRightRoundedIcon fontSize="small" />}
                  </IconButton>
                ) : (
                  <Box sx={{ width: 28, flexShrink: 0 }} />
                )}
                <ButtonBase
                  onClick={() => onSelect(folder.path)}
                  aria-current={isCurrent ? 'page' : undefined}
                  sx={rowSx}
                >
                  <FolderRoundedIcon sx={{ fontSize: 18, color: 'folder' }} aria-hidden />
                  <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {folder.name}
                  </Box>
                </ButtonBase>
              </Box>
              {hasChildren && expanded && renderLevel(folder.path, depth + 1)}
            </Box>
          );
        })}
      </Box>
    );
  };

  const tree = renderLevel('', 0);
  if (tree) return <>{tree}</>;

  return (
    <Typography variant="body2" color="text.secondary" sx={{ px: 1.5, py: 1 }}>
      {loading ? 'Loading folders…' : 'No folders yet'}
    </Typography>
  );
}
