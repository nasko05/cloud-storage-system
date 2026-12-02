import React, { useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardActionArea,
  Checkbox,
  CircularProgress,
  IconButton,
  Stack,
  Typography
} from '@mui/material';
import MoreVertRoundedIcon from '@mui/icons-material/MoreVertRounded';
import CloudUploadRoundedIcon from '@mui/icons-material/CloudUploadRounded';
import CreateNewFolderRoundedIcon from '@mui/icons-material/CreateNewFolderRounded';
import LinkRoundedIcon from '@mui/icons-material/LinkRounded';
import PeopleRoundedIcon from '@mui/icons-material/PeopleRounded';
import type { DriveFile, DriveFolder, MenuAnchor } from '../types/drive';
import { formatFileSize } from '../types/drive';
import type { ItemTarget } from './itemActions';
import { FileTypeTile } from './FileTypeTile';
import { ImageThumbnail } from './ImageThumbnail';
import { isImageFilename } from '../service/fileUtils';
import { formatDate } from '../utils';

export type GridSize = 'small' | 'medium' | 'large';

export const GRID_SIZE_CONFIG: Record<GridSize, { minColumnWidth: number; mediaHeight: number }> = {
  small: { minColumnWidth: 150, mediaHeight: 88 },
  medium: { minColumnWidth: 200, mediaHeight: 132 },
  large: { minColumnWidth: 260, mediaHeight: 180 }
};

export interface GridLayoutProps {
  files: DriveFile[];
  folders?: DriveFolder[];
  loading?: boolean;
  selectedItems?: Set<string>;
  gridSize?: GridSize;
  onOpenFolder: (folder: DriveFolder) => void;
  onPreviewFile: (file: DriveFile) => void;
  /** Toggle one item in the selection (checkbox, or Ctrl/Cmd-click). */
  onToggleSelect: (id: string) => void;
  /** Open the item-actions menu (right-click or the ⋯ button). */
  onOpenMenu: (anchor: MenuAnchor, target: ItemTarget) => void;
  onDrop?: (targetFolder: DriveFolder, dragData: { type: 'file' | 'folder'; id: string }) => void;
  onExternalDropUpload?: (targetFolder: DriveFolder, dataTransfer: DataTransfer) => void;
  /** Required for image thumbnails; if provided, image files show a preview. */
  getDownloadUrl?: (fileId: string) => Promise<string | undefined | null>;
  /** Empty-state actions. */
  onUpload?: () => void;
  onNewFolder?: () => void;
}

const DRAG_MIME = 'application/x-drive-item';

const cardSx = (selected: boolean, dragOver = false) =>
  ({
    position: 'relative',
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
    borderRadius: '14px',
    border: 1,
    borderColor: selected || dragOver ? 'primary.main' : 'divider',
    bgcolor: selected ? 'selection' : dragOver ? 'action.hover' : 'background.paper',
    boxShadow: selected ? '0 0 0 1px var(--mui-palette-primary-main)' : 'var(--drive-shadow-1)',
    transition: 'box-shadow 0.15s ease, border-color 0.15s ease',
    '&:hover': { boxShadow: selected ? undefined : 'var(--drive-shadow-2)' }
  }) as const;

function MoreButton({ name, onOpen }: { name: string; onOpen: (element: HTMLElement) => void }): React.ReactElement {
  return (
    <IconButton
      size="small"
      aria-label={`More actions for ${name}`}
      aria-haspopup="menu"
      onClick={(event) => {
        event.stopPropagation();
        onOpen(event.currentTarget);
      }}
      sx={{ color: 'text.secondary', flexShrink: 0 }}
    >
      <MoreVertRoundedIcon fontSize="small" />
    </IconButton>
  );
}

function SelectBox({
  name,
  checked,
  onToggle,
  overlay = false
}: {
  name: string;
  checked: boolean;
  onToggle: () => void;
  overlay?: boolean;
}): React.ReactElement {
  return (
    <Checkbox
      checked={checked}
      onChange={onToggle}
      onClick={(event) => event.stopPropagation()}
      slotProps={{ input: { 'aria-label': `Select ${name}` } }}
      sx={{
        flexShrink: 0,
        ...(overlay && {
          position: 'absolute',
          top: 4,
          left: 4,
          zIndex: 1,
          // A paper "chip" behind the box keeps it legible on top of thumbnails.
          '& .MuiSvgIcon-root': { bgcolor: 'background.paper', borderRadius: '4px' }
        })
      }}
    />
  );
}

/**
 * Folders as compact rows, files as cards. Every card has a visible checkbox
 * and a ⋯ menu; the card body opens the folder or previews the file (click or
 * Enter), and Ctrl/Cmd-click toggles selection.
 */
export function GridLayout({
  files,
  folders = [],
  loading = false,
  selectedItems,
  gridSize = 'medium',
  onOpenFolder,
  onPreviewFile,
  onToggleSelect,
  onOpenMenu,
  onDrop,
  onExternalDropUpload,
  getDownloadUrl,
  onUpload,
  onNewFolder
}: GridLayoutProps): React.ReactElement {
  const config = GRID_SIZE_CONFIG[gridSize];
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  if (loading && files.length === 0 && folders.length === 0) {
    return (
      <Stack sx={{ alignItems: 'center', justifyContent: 'center', py: 8 }}>
        <CircularProgress size={32} aria-label="Loading folder" />
      </Stack>
    );
  }

  if (files.length === 0 && folders.length === 0) {
    return (
      <Stack spacing={1.5} sx={{ alignItems: 'center', justifyContent: 'center', py: 10, textAlign: 'center' }}>
        <Box
          aria-hidden
          sx={{ width: 64, height: 64, borderRadius: '20px', display: 'grid', placeItems: 'center', bgcolor: 'accentSoft' }}
        >
          <CloudUploadRoundedIcon sx={{ fontSize: 30, color: 'accentInk' }} />
        </Box>
        <Typography component="h2" sx={{ fontWeight: 600 }}>
          This folder is empty
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Upload files, create a folder, or drag files anywhere on the page.
        </Typography>
        <Stack direction="row" spacing={1} sx={{ pt: 1 }}>
          {onNewFolder && (
            <Button variant="outlined" color="inherit" startIcon={<CreateNewFolderRoundedIcon />} onClick={onNewFolder}>
              New folder
            </Button>
          )}
          {onUpload && (
            <Button variant="contained" startIcon={<CloudUploadRoundedIcon />} onClick={onUpload}>
              Upload
            </Button>
          )}
        </Stack>
      </Stack>
    );
  }

  const isSelected = (id: string): boolean => selectedItems?.has(id) ?? false;

  const handleDragStart = (e: React.DragEvent, type: 'file' | 'folder', id: string): void => {
    e.dataTransfer.setData(DRAG_MIME, JSON.stringify({ type, id }));
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDropOnFolder = (e: React.DragEvent, folder: DriveFolder): void => {
    e.preventDefault();
    e.stopPropagation();
    setDragOverId(null);
    try {
      const raw = e.dataTransfer.getData(DRAG_MIME);
      if (raw) {
        const data = JSON.parse(raw) as { type: 'file' | 'folder'; id: string };
        if (data.type === 'folder' && data.id === folder.folderId) return;
        onDrop?.(folder, data);
        return;
      }
      if (e.dataTransfer.files.length > 0) {
        onExternalDropUpload?.(folder, e.dataTransfer);
      }
    } catch {
      // Malformed drag data from another app: ignore the drop.
    }
  };

  const openOrToggle = (event: React.MouseEvent, id: string, open: () => void): void => {
    if (event.metaKey || event.ctrlKey) {
      onToggleSelect(id);
    } else {
      open();
    }
  };

  const contextMenu = (event: React.MouseEvent, target: ItemTarget): void => {
    event.preventDefault();
    event.stopPropagation();
    onOpenMenu({ kind: 'point', x: event.clientX, y: event.clientY }, target);
  };

  return (
    <Stack spacing={3}>
      {folders.length > 0 && (
        <Box component="section" aria-labelledby="grid-folders-heading">
          <Typography id="grid-folders-heading" component="h2" variant="subtitle2" color="text.secondary" sx={{ mb: 1.5 }}>
            Folders
          </Typography>
          <Box
            component="ul"
            sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 1.5 }}
          >
            {folders.map((folder) => {
              const selected = isSelected(folder.folderId);
              const target: ItemTarget = { type: 'folder', folder };
              return (
                <Box component="li" key={folder.folderId}>
                  <Card
                    elevation={0}
                    draggable
                    onDragStart={(e) => handleDragStart(e, 'folder', folder.folderId)}
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.dataTransfer.dropEffect = 'move';
                      setDragOverId(folder.folderId);
                    }}
                    onDragLeave={() => setDragOverId(null)}
                    onDrop={(e) => handleDropOnFolder(e, folder)}
                    onContextMenu={(e) => contextMenu(e, target)}
                    sx={{ ...cardSx(selected, dragOverId === folder.folderId), flexDirection: 'row', alignItems: 'center', borderRadius: '12px', pr: 0.5 }}
                  >
                    <SelectBox name={folder.name} checked={selected} onToggle={() => onToggleSelect(folder.folderId)} />
                    <CardActionArea
                      onClick={(e) => openOrToggle(e, folder.folderId, () => onOpenFolder(folder))}
                      sx={{ flex: 1, minWidth: 0, display: 'flex', justifyContent: 'flex-start', gap: 1.25, py: 1, pr: 0.5, borderRadius: '8px', '& .MuiCardActionArea-focusHighlight': { display: 'none' } }}
                    >
                      <FileTypeTile folder size={32} />
                      <Box sx={{ minWidth: 0 }}>
                        <Typography noWrap title={folder.name} sx={{ fontWeight: 600, fontSize: '0.875rem' }}>
                          {folder.name}
                        </Typography>
                        <Typography noWrap variant="caption" color="text.secondary" component="div">
                          {folder.createdAt ? `Created ${formatDate(folder.createdAt)}` : 'Folder'}
                        </Typography>
                      </Box>
                    </CardActionArea>
                    <MoreButton name={folder.name} onOpen={(element) => onOpenMenu({ kind: 'element', element }, target)} />
                  </Card>
                </Box>
              );
            })}
          </Box>
        </Box>
      )}

      {files.length > 0 && (
        <Box component="section" aria-labelledby="grid-files-heading">
          <Typography id="grid-files-heading" component="h2" variant="subtitle2" color="text.secondary" sx={{ mb: 1.5 }}>
            Files
          </Typography>
          <Box
            component="ul"
            sx={{
              listStyle: 'none',
              m: 0,
              p: 0,
              display: 'grid',
              gridTemplateColumns: `repeat(auto-fill, minmax(min(${config.minColumnWidth}px, 100%), 1fr))`,
              gap: 2
            }}
          >
            {files.map((file) => {
              const selected = isSelected(file.fileId);
              const target: ItemTarget = { type: 'file', file };
              const showThumbnail = getDownloadUrl && isImageFilename(file.filename);
              return (
                <Box component="li" key={file.fileId}>
                  <Card
                    elevation={0}
                    draggable
                    onDragStart={(e) => handleDragStart(e, 'file', file.fileId)}
                    onContextMenu={(e) => contextMenu(e, target)}
                    sx={{ ...cardSx(selected), overflow: 'hidden' }}
                  >
                    <CardActionArea
                      onClick={(e) => openOrToggle(e, file.fileId, () => onPreviewFile(file))}
                      aria-label={`Open ${file.filename}`}
                      sx={{ display: 'flex', flexDirection: 'column', alignItems: 'stretch', flex: 1, '& .MuiCardActionArea-focusHighlight': { display: 'none' } }}
                    >
                      <Box sx={{ position: 'relative', height: config.mediaHeight, m: 0.75, mb: 0, borderRadius: '10px', overflow: 'hidden' }}>
                        {showThumbnail ? (
                          <ImageThumbnail fileId={file.fileId} filename={file.filename} getDownloadUrl={getDownloadUrl} height={config.mediaHeight} />
                        ) : (
                          <FileTypeTile filename={file.filename} fill showExtension={gridSize !== 'small'} />
                        )}
                        {(file.hasPublicLink || file.isShared) && (
                          <Box
                            sx={{
                              position: 'absolute',
                              top: 8,
                              right: 8,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 0.5,
                              height: 24,
                              px: 1,
                              borderRadius: 999,
                              bgcolor: 'background.paper',
                              color: 'text.secondary',
                              boxShadow: 'var(--drive-shadow-1)',
                              fontSize: 12,
                              fontWeight: 600
                            }}
                          >
                            {file.hasPublicLink ? <LinkRoundedIcon sx={{ fontSize: 14 }} aria-hidden /> : <PeopleRoundedIcon sx={{ fontSize: 14 }} aria-hidden />}
                            {file.hasPublicLink ? 'Link' : 'Shared'}
                          </Box>
                        )}
                      </Box>
                      <Box sx={{ px: 1.5, pt: 1, pb: 1.25, pr: 6, minWidth: 0 }}>
                        <Typography noWrap title={file.filename} sx={{ fontWeight: 600, fontSize: '0.875rem' }}>
                          {file.filename}
                        </Typography>
                        <Typography noWrap variant="caption" color="text.secondary" component="div">
                          {formatFileSize(file.size)}
                          {file.createdAt ? ` · ${formatDate(file.createdAt)}` : ''}
                        </Typography>
                      </Box>
                    </CardActionArea>
                    <SelectBox name={file.filename} checked={selected} onToggle={() => onToggleSelect(file.fileId)} overlay />
                    <Box sx={{ position: 'absolute', right: 6, bottom: 8 }}>
                      <MoreButton name={file.filename} onOpen={(element) => onOpenMenu({ kind: 'element', element }, target)} />
                    </Box>
                  </Card>
                </Box>
              );
            })}
          </Box>
        </Box>
      )}
    </Stack>
  );
}
