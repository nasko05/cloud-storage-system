/**
 * Column definitions for the list view (folders and files in one DataGrid).
 */
import React from 'react';
import { Box, IconButton, Tooltip, Typography } from '@mui/material';
import MoreVertRoundedIcon from '@mui/icons-material/MoreVertRounded';
import LinkRoundedIcon from '@mui/icons-material/LinkRounded';
import PeopleRoundedIcon from '@mui/icons-material/PeopleRounded';
import type { GridColDef, GridRenderCellParams, GridSortCellParams } from '@mui/x-data-grid';
import type { DriveListRow, MenuAnchor } from '../types/drive';
import { formatFileSize } from '../types/drive';
import type { ItemTarget } from './itemActions';
import { FileTypeTile } from './FileTypeTile';

export interface ListColumnFactoryInput {
  onOpenMenu: (anchor: MenuAnchor, target: ItemTarget) => void;
}

function rowTarget(row: DriveListRow): ItemTarget {
  return row.type === 'file' ? { type: 'file', file: row.file } : { type: 'folder', folder: row.folder };
}

function rowName(row: DriveListRow): string {
  return row.type === 'folder' ? row.folder.name : row.file.filename;
}

function rowDate(row: DriveListRow): string | undefined {
  return row.type === 'file' ? row.file.createdAt || undefined : row.folder.createdAt;
}

/** Folders sort after files for size/date so they don't interleave. */
function sortFoldersLast(
  vA: unknown,
  vB: unknown,
  cellParams1: GridSortCellParams<unknown>,
  cellParams2: GridSortCellParams<unknown>
): number {
  const rowA = cellParams1.api.getRow(cellParams1.id) as DriveListRow;
  const rowB = cellParams2.api.getRow(cellParams2.id) as DriveListRow;
  const aIsFolder = rowA?.type === 'folder';
  const bIsFolder = rowB?.type === 'folder';
  if (aIsFolder !== bIsFolder) return aIsFolder ? 1 : -1;
  const a = vA as number | Date | null;
  const b = vB as number | Date | null;
  if (a == null && b == null) return 0;
  if (a == null) return 1;
  if (b == null) return -1;
  return a < b ? -1 : a > b ? 1 : 0;
}

function NameCell({ row }: { row: DriveListRow }): React.ReactElement {
  const name = rowName(row);
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
      {row.type === 'folder' ? <FileTypeTile folder size={32} /> : <FileTypeTile filename={name} size={32} />}
      <Typography noWrap title={name} sx={{ fontWeight: 600, fontSize: '0.875rem', color: 'text.primary' }}>
        {name}
      </Typography>
      {row.type === 'file' && row.file.isShared && (
        <Tooltip title="Shared with people">
          <PeopleRoundedIcon sx={{ fontSize: 16, color: 'text.secondary', flexShrink: 0 }} aria-label="Shared with people" />
        </Tooltip>
      )}
      {row.type === 'file' && row.file.hasPublicLink && (
        <Tooltip title="Has a public link">
          <LinkRoundedIcon sx={{ fontSize: 16, color: 'text.secondary', flexShrink: 0 }} aria-label="Has a public link" />
        </Tooltip>
      )}
    </Box>
  );
}

function sharingLabel(row: DriveListRow): string {
  if (row.type === 'folder') return '—';
  if (row.file.hasPublicLink) return 'Public link';
  if (row.file.isShared) return 'Shared';
  return 'Only you';
}

export class ListColumnsFactory {
  public static create(input: ListColumnFactoryInput): GridColDef<DriveListRow>[] {
    return [
      {
        field: 'name',
        headerName: 'Name',
        display: 'flex',
        flex: 1,
        minWidth: 200,
        valueGetter: (_value, row) => rowName(row),
        renderCell: (params: GridRenderCellParams<DriveListRow>) => <NameCell row={params.row} />
      },
      {
        field: 'date',
        headerName: 'Added',
        display: 'flex',
        width: 150,
        type: 'dateTime',
        valueGetter: (_value, row) => {
          const date = rowDate(row);
          return date ? new Date(date) : null;
        },
        sortComparator: sortFoldersLast,
        renderCell: (params: GridRenderCellParams<DriveListRow>) => {
          const date = rowDate(params.row);
          return (
            <Typography variant="body2" color="text.secondary">
              {date
                ? new Date(date).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
                : '—'}
            </Typography>
          );
        }
      },
      {
        field: 'size',
        headerName: 'Size',
        display: 'flex',
        width: 110,
        type: 'number',
        align: 'left',
        headerAlign: 'left',
        valueGetter: (_value, row) => (row.type === 'file' ? row.file.size : null),
        sortComparator: sortFoldersLast,
        renderCell: (params: GridRenderCellParams<DriveListRow>) => (
          <Typography variant="body2" color="text.secondary">
            {params.row.type === 'file' ? formatFileSize(params.row.file.size) : '—'}
          </Typography>
        )
      },
      {
        field: 'sharing',
        headerName: 'Sharing',
        display: 'flex',
        width: 130,
        valueGetter: (_value, row) => sharingLabel(row),
        renderCell: (params: GridRenderCellParams<DriveListRow>) => (
          <Typography variant="body2" color="text.secondary">
            {sharingLabel(params.row)}
          </Typography>
        )
      },
      {
        field: 'actions',
        headerName: 'Actions',
        renderHeader: () => <Box component="span" sx={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>Actions</Box>,
        display: 'flex',
        width: 64,
        sortable: false,
        filterable: false,
        disableColumnMenu: true,
        align: 'right',
        headerAlign: 'right',
        renderCell: (params: GridRenderCellParams<DriveListRow>) => (
          <IconButton
            size="small"
            aria-label={`More actions for ${rowName(params.row)}`}
            aria-haspopup="menu"
            onClick={(event) => {
              event.stopPropagation();
              input.onOpenMenu({ kind: 'element', element: event.currentTarget }, rowTarget(params.row));
            }}
            sx={{ color: 'text.secondary' }}
          >
            <MoreVertRoundedIcon fontSize="small" />
          </IconButton>
        )
      }
    ];
  }
}
