import React, { useState } from 'react';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import CloudUploadRoundedIcon from '@mui/icons-material/CloudUploadRounded';
import RadioButtonUncheckedRoundedIcon from '@mui/icons-material/RadioButtonUncheckedRounded';
import PeopleRoundedIcon from '@mui/icons-material/PeopleRounded';
import {
  Box,
  Card,
  CardActionArea,
  Checkbox,
  CircularProgress,
  Stack,
  Tooltip,
  Typography
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import { FileActions } from './File';
import type { DriveFile, DriveFolder } from '../types/drive';
import { formatFileSize } from '../types/drive';
import { FolderIcon, FolderActions } from './Folder';
import { DynamicRenderedIcon } from './DynamicRenderedIcon';
import { ImageThumbnail } from './ImageThumbnail';
import { isImageFilename } from '../service/fileUtils';
import { formatDate } from '../utils';

export type GridSize = 'small' | 'medium' | 'large';

export const GRID_SIZE_CONFIG: Record<
  GridSize,
  { minColumnWidth: number; gap: number; mediaHeight: number; iconFontSize: number; padding: number }
> = {
  small: { minColumnWidth: 100, gap: 0.75, mediaHeight: 64, iconFontSize: 32, padding: 0.75 },
  medium: { minColumnWidth: 140, gap: 1, mediaHeight: 100, iconFontSize: 48, padding: 1.25 },
  large: { minColumnWidth: 180, gap: 1.25, mediaHeight: 128, iconFontSize: 56, padding: 1.5 }
};

export interface GridLayoutProps {
  files: DriveFile[];
  folders?: DriveFolder[];
  loading?: boolean;
  selectedItems?: Set<string>;
  onDownload: (file: DriveFile) => void;
  onDelete: (file: DriveFile) => void;
  onFolderClick?: (folder: DriveFolder) => void;
  onDownloadFolder?: (folder: DriveFolder) => void;
  onDeleteFolder?: (folder: DriveFolder) => void;
  onContextMenu?: (
    e: React.MouseEvent,
    target: { type: 'file'; file: DriveFile } | { type: 'folder'; folder: DriveFolder }
  ) => void;
  onSelectionChange?: (id: string, multi: boolean) => void;
  /** Open a file's preview (double-click). */
  onFilePreview?: (file: DriveFile) => void;
  onDrop?: (
    targetFolder: DriveFolder,
    dragData: { type: 'file' | 'folder'; id: string }
  ) => void;
  onExternalDropUpload?: (targetFolder: DriveFolder, dataTransfer: DataTransfer) => void;
  /** Required for image thumbnails; if provided, image files will show a preview. */
  getDownloadUrl?: (fileId: string) => Promise<string | undefined | null>;
  /** Card size in the grid. */
  gridSize?: GridSize;
}

export function GridLayout({
  files,
  folders = [],
  loading = false,
  selectedItems,
  onDownload,
  onDelete,
  onFolderClick,
  onDownloadFolder,
  onDeleteFolder,
  onContextMenu,
  onSelectionChange,
  onFilePreview,
  onDrop,
  onExternalDropUpload,
  getDownloadUrl,
  gridSize = 'medium'
}: GridLayoutProps): React.ReactElement {
  const config = GRID_SIZE_CONFIG[gridSize];
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  if (loading) {
    return (
      <Stack sx={{ alignItems: 'center', justifyContent: 'center', py: 6 }}>
        <CircularProgress size={32} />
      </Stack>
    );
  }

  if (files.length === 0 && folders.length === 0) {
    return (
      <Stack spacing={1.25} sx={{ alignItems: 'center', justifyContent: 'center', py: 10 }}>
        <Box
          sx={{
            width: 64,
            height: 64,
            borderRadius: '20px',
            display: 'grid',
            placeItems: 'center',
            bgcolor: (t) => alpha(t.palette.primary.main, 0.08)
          }}
        >
          <CloudUploadRoundedIcon sx={{ fontSize: 30, color: 'primary.main' }} />
        </Box>
        <Typography sx={{ fontWeight: 600 }}>This folder is empty</Typography>
        <Typography variant="body2" color="text.secondary">
          Drag files anywhere on the page, or use the Upload button.
        </Typography>
      </Stack>
    );
  }

  const iconProps = {
    sx: { fontSize: config.iconFontSize, color: '#8B93A9', mb: 1 },
    'aria-hidden': true
  } as const;

  const handleDragStart = (
    e: React.DragEvent,
    type: 'file' | 'folder',
    id: string
  ): void => {
    e.dataTransfer.setData(
      'application/x-drive-item',
      JSON.stringify({ type, id })
    );
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent, folderId: string): void => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDragOverId(folderId);
  };

  const handleDragLeave = (): void => {
    setDragOverId(null);
  };

  const handleDropOnFolder = (
    e: React.DragEvent,
    folder: DriveFolder
  ): void => {
    e.preventDefault();
    e.stopPropagation();
    setDragOverId(null);
    try {
      const raw = e.dataTransfer.getData('application/x-drive-item');
      if (raw) {
        const data = JSON.parse(raw) as { type: 'file' | 'folder'; id: string };
        // Don't drop a folder on itself
        if (data.type === 'folder' && data.id === folder.folderId) return;
        onDrop?.(folder, data);
        return;
      }

      if (e.dataTransfer.files.length > 0) {
        onExternalDropUpload?.(folder, e.dataTransfer);
      }
    } catch {
      // ignore malformed drag data
    }
  };

  const isSelected = (id: string): boolean => selectedItems?.has(id) ?? false;

  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: `repeat(auto-fill, minmax(${config.minColumnWidth}px, 1fr))`,
        gap: config.gap
      }}
    >
      {folders.map((folder) => (
        <Card
          key={folder.folderId}
          variant="outlined"
          draggable
          onDragStart={(e) => handleDragStart(e, 'folder', folder.folderId)}
          onDragOver={(e) => handleDragOver(e, folder.folderId)}
          onDragLeave={handleDragLeave}
          onDrop={(e) => handleDropOnFolder(e, folder)}
          onContextMenu={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onContextMenu?.(e, { type: 'folder', folder });
          }}
          sx={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'stretch',
            borderRadius: '14px',
            position: 'relative',
            borderColor: 'divider',
            transition: 'box-shadow 0.18s ease, border-color 0.18s ease, transform 0.18s ease',
            '&:hover': {
              boxShadow: '0 8px 24px rgba(18, 22, 39, 0.1)',
              borderColor: 'transparent',
              transform: 'translateY(-2px)'
            },
            outline: dragOverId === folder.folderId ? '2px solid' : undefined,
            outlineColor: dragOverId === folder.folderId ? 'primary.main' : undefined,
            bgcolor: dragOverId === folder.folderId ? 'action.hover' : undefined,
            ...(isSelected(folder.folderId) && {
              borderColor: 'primary.main',
              bgcolor: (t) => alpha(t.palette.primary.main, 0.06),
              '&:hover': { borderColor: 'primary.main' }
            })
          }}
        >
          {onSelectionChange && (
            <Checkbox
              checked={isSelected(folder.folderId)}
              onChange={(e) =>
                onSelectionChange(folder.folderId, e.nativeEvent instanceof MouseEvent && (e.nativeEvent.metaKey || e.nativeEvent.ctrlKey))
              }
              icon={<RadioButtonUncheckedRoundedIcon />}
              checkedIcon={<CheckCircleRoundedIcon />}
              size="small"
              sx={{
                position: 'absolute',
                top: 4,
                left: 4,
                zIndex: 1,
                opacity: isSelected(folder.folderId) ? 1 : 0,
                transition: 'opacity 0.15s',
                '&:hover, .MuiCard-root:hover &': { opacity: 1 }
              }}
              onClick={(e) => e.stopPropagation()}
            />
          )}
          <CardActionArea
            sx={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'flex-start',
              p: config.padding,
              '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main' },
              '&:hover': { backgroundColor: 'transparent' }
            }}
            onClick={() => onFolderClick?.(folder)}
          >
            <Box
              sx={{
                width: '100%',
                height: config.mediaHeight,
                minHeight: config.mediaHeight,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                mb: 1
              }}
            >
              <FolderIcon size={config.iconFontSize} />
            </Box>
            <Typography
              variant="body2"
              noWrap
              title={folder.name}
              sx={{
                fontWeight: 600,
                width: '100%',
                textAlign: 'center',
                overflow: 'hidden',
                textOverflow: 'ellipsis'
              }}
            >
              {folder.name}
            </Typography>
            {folder.createdAt && (
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ mt: 0.25 }}
              >
                {formatDate(folder.createdAt)}
              </Typography>
            )}
          </CardActionArea>
          {onDownloadFolder && (
            <Stack
              direction="row"
              spacing={0.25}
              className="card-actions"
              sx={{
                position: 'absolute',
                top: 6,
                right: 6,
                zIndex: 1,
                borderRadius: '10px',
                bgcolor: 'rgba(255, 255, 255, 0.92)',
                backdropFilter: 'blur(4px)',
                boxShadow: '0 2px 8px rgba(18, 22, 39, 0.14)',
                px: 0.25,
                opacity: 0,
                transition: 'opacity 0.15s',
                '.MuiCard-root:hover &, &:focus-within': { opacity: 1 }
              }}
            >
              <FolderActions
                folder={folder}
                onDownload={onDownloadFolder}
                onDelete={onDeleteFolder}
              />
            </Stack>
          )}
        </Card>
      ))}
      {files.map((file) => (
        <Card
          key={file.fileId}
          variant="outlined"
          draggable
          onDragStart={(e) => handleDragStart(e, 'file', file.fileId)}
          onContextMenu={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onContextMenu?.(e, { type: 'file', file });
          }}
          sx={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'stretch',
            borderRadius: '14px',
            position: 'relative',
            borderColor: 'divider',
            transition: 'box-shadow 0.18s ease, border-color 0.18s ease, transform 0.18s ease',
            '&:hover': {
              boxShadow: '0 8px 24px rgba(18, 22, 39, 0.1)',
              borderColor: 'transparent',
              transform: 'translateY(-2px)'
            },
            ...(isSelected(file.fileId) && {
              borderColor: 'primary.main',
              bgcolor: (t) => alpha(t.palette.primary.main, 0.06),
              '&:hover': { borderColor: 'primary.main' }
            })
          }}
        >
          {onSelectionChange && (
            <Checkbox
              checked={isSelected(file.fileId)}
              onChange={(e) =>
                onSelectionChange(file.fileId, e.nativeEvent instanceof MouseEvent && (e.nativeEvent.metaKey || e.nativeEvent.ctrlKey))
              }
              icon={<RadioButtonUncheckedRoundedIcon />}
              checkedIcon={<CheckCircleRoundedIcon />}
              size="small"
              sx={{
                position: 'absolute',
                top: 4,
                left: 4,
                zIndex: 1,
                opacity: isSelected(file.fileId) ? 1 : 0,
                transition: 'opacity 0.15s',
                '&:hover, .MuiCard-root:hover &': { opacity: 1 }
              }}
              onClick={(e) => e.stopPropagation()}
            />
          )}
          <CardActionArea
            onDoubleClick={() => onFilePreview?.(file)}
            sx={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'flex-start',
              p: config.padding,
              '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main' },
              '&:hover': { backgroundColor: 'transparent' }
            }}
          >
            <Box
              sx={{
                width: '100%',
                height: config.mediaHeight,
                minHeight: config.mediaHeight,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                mb: 1
              }}
            >
              {getDownloadUrl && isImageFilename(file.filename) ? (
                <ImageThumbnail
                  fileId={file.fileId}
                  filename={file.filename}
                  getDownloadUrl={getDownloadUrl}
                  height={config.mediaHeight}
                />
              ) : (
                <DynamicRenderedIcon filename={file.filename} iconProps={iconProps} />
              )}
            </Box>
            <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', justifyContent: 'center', width: '100%' }}>
              <Typography
                variant="body2"
                noWrap
                title={file.filename}
                sx={{
                  fontWeight: 600,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis'
                }}
              >
                {file.filename}
              </Typography>
              {file.isShared && (
                <Tooltip title="Shared">
                  <PeopleRoundedIcon sx={{ fontSize: 14, color: 'info.main', flexShrink: 0 }} />
                </Tooltip>
              )}
            </Stack>
            <Typography variant="caption" color="text.secondary" sx={{ mt: 0.25 }}>
              {formatFileSize(file.size)}
            </Typography>
          </CardActionArea>
          <Stack
            direction="row"
            spacing={0.25}
            className="card-actions"
            sx={{
              position: 'absolute',
              top: 6,
              right: 6,
              zIndex: 1,
              borderRadius: '10px',
              bgcolor: 'rgba(255, 255, 255, 0.92)',
              backdropFilter: 'blur(4px)',
              boxShadow: '0 2px 8px rgba(18, 22, 39, 0.14)',
              px: 0.25,
              opacity: 0,
              transition: 'opacity 0.15s',
              '.MuiCard-root:hover &, &:focus-within': { opacity: 1 }
            }}
          >
            <FileActions
              file={file}
              onDownload={onDownload}
              onDelete={onDelete}
            />
          </Stack>
        </Card>
      ))}
    </Box>
  );
}
