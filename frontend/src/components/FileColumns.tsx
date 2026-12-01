/**
 * Column definitions for file/folder data grids (grid view + list view).
 * Uses shared cell renderers to avoid duplication.
 */
import React from 'react';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import { Chip, IconButton, Stack, Tooltip, Typography } from '@mui/material';
import type {
  GridColDef,
  GridRenderCellParams,
  GridSortCellParams
} from '@mui/x-data-grid';
import { getExtension } from '../service/fileUtils';
import type { DriveFile, DriveFolder, DriveListRow } from '../types/drive';
import { formatFileSize } from '../types/drive';
import { FileItem, FileActions } from './File';
import { FolderItem } from './Folder';

// ---------------------------------------------------------------------------
// Shared cell renderers
// ---------------------------------------------------------------------------

function ChipCell({ label }: { label: string }): React.ReactElement {
  return <Chip label={label} size="small" />;
}

function OutlinedChipCell({ label }: { label: string }): React.ReactElement {
  return (
    <Typography variant="body2" color="text.secondary">
      {label}
    </Typography>
  );
}

function DateChipCell({ date }: { date: string }): React.ReactElement {
  return (
    <Typography variant="body2" color="text.secondary">
      {new Date(date).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}
    </Typography>
  );
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

interface ListColumnFactoryInput {
  onDownload: (file: DriveFile) => void;
  onDelete: (file: DriveFile) => void;
  onFolderClick: (folder: DriveFolder) => void;
  onDownloadFolder: (folder: DriveFolder) => void;
  onDeleteFolder: (folder: DriveFolder) => void;
}

/** Put folders after files when sorting by size/date/extension. */
function listRowSortFoldersLast(
  vA: unknown,
  vB: unknown,
  cellParams1: GridSortCellParams<unknown>,
  cellParams2: GridSortCellParams<unknown>
): number {
  const rowA = cellParams1.api.getRow(cellParams1.id) as DriveListRow;
  const rowB = cellParams2.api.getRow(cellParams2.id) as DriveListRow;
  const aIsFolder = rowA?.type === 'folder';
  const bIsFolder = rowB?.type === 'folder';
  if (aIsFolder && !bIsFolder) return 1;
  if (!aIsFolder && bIsFolder) return -1;
  if (aIsFolder && bIsFolder) return 0;
  const a = vA as number | string | Date;
  const b = vB as number | string | Date;
  if (a == null && b == null) return 0;
  if (a == null) return 1;
  if (b == null) return -1;
  return a < b ? -1 : a > b ? 1 : 0;
}

// ---------------------------------------------------------------------------
// Column factories
// ---------------------------------------------------------------------------

export class ListColumnsFactory {
  /** Columns for unified list (folders + files). */
  public static create(input: ListColumnFactoryInput): GridColDef<DriveListRow>[] {
    return [
      {
        field: 'name',
        headerName: 'Name',
        display: 'flex',
        flex: 1.6,
        sortable: true,
        valueGetter: (_value, row) => (row.type === 'folder' ? row.folder.name : row.file.filename),
        renderCell: (params: GridRenderCellParams<DriveListRow>) =>
          params.row.type === 'folder'
            ? <FolderItem folder={params.row.folder} />
            : <FileItem file={params.row.file} />
      },
      {
        field: 'extension',
        headerName: 'Extension',
        display: 'flex',
        flex: 0.45,
        sortable: true,
        valueGetter: (_value, row) => (row.type === 'file' ? getExtension(row.file.filename) ?? '' : ''),
        sortComparator: listRowSortFoldersLast,
        renderCell: (params: GridRenderCellParams<DriveListRow>) =>
          params.row.type === 'file' && params.value
            ? <ChipCell label={params.value} />
            : <>{'\u2014'}</>
      },
      {
        field: 'size',
        headerName: 'Size',
        display: 'flex',
        flex: 0.45,
        type: 'number',
        valueGetter: (_value, row) => (row.type === 'file' ? row.file.size : null),
        sortComparator: listRowSortFoldersLast,
        renderCell: (params: GridRenderCellParams<DriveListRow>) =>
          params.row.type === 'file'
            ? <OutlinedChipCell label={formatFileSize(params.row.file.size)} />
            : <>{'\u2014'}</>
      },
      {
        field: 'date',
        headerName: 'Date',
        display: 'flex',
        width: 150,
        type: 'dateTime',
        valueGetter: (_value, row) => {
          if (row.type === 'file') return new Date(row.file.createdAt);
          if (row.type === 'folder' && row.folder.createdAt) return new Date(row.folder.createdAt);
          return null;
        },
        sortComparator: listRowSortFoldersLast,
        renderCell: (params: GridRenderCellParams<DriveListRow>) => {
          if (params.row.type === 'file') {
            return <DateChipCell date={params.row.file.createdAt} />;
          }
          if (params.row.type === 'folder' && params.row.folder.createdAt) {
            return <DateChipCell date={params.row.folder.createdAt} />;
          }
          return <>{'\u2014'}</>;
        }
      },
      {
        field: 'actions',
        headerName: 'Actions',
        display: 'flex',
        width: 160,
        sortable: false,
        filterable: false,
        disableColumnMenu: true,
        align: 'right',
        headerAlign: 'right',
        renderCell: (params: GridRenderCellParams<DriveListRow>) => {
          if (params.row.type === 'folder') {
            const folder = params.row.folder;
            return (
              <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', justifyContent: 'flex-end' }}>
                <Tooltip title="Download as ZIP">
                  <IconButton
                    size="small"
                    aria-label="Download folder as ZIP"
                    onClick={(e: React.MouseEvent) => {
                      e.stopPropagation();
                      input.onDownloadFolder(folder);
                    }}
                    sx={{ color: 'text.secondary', '&:hover': { color: 'primary.main' } }}
                  >
                    <DownloadRoundedIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
                <Tooltip title="Delete folder">
                  <IconButton
                    size="small"
                    aria-label="Delete folder"
                    onClick={(e: React.MouseEvent) => {
                      e.stopPropagation();
                      input.onDeleteFolder(folder);
                    }}
                    sx={{ color: 'text.secondary', '&:hover': { color: 'error.main' } }}
                  >
                    <DeleteOutlineRoundedIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              </Stack>
            );
          }
          return (
            <FileActions
              file={params.row.file}
              onDownload={input.onDownload}
              onDelete={input.onDelete}
            />
          );
        }
      }
    ];
  }
}
