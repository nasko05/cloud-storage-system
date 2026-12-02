import React from 'react';
import { Box, CircularProgress, Stack, Typography, useMediaQuery } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { createRowSelectionManager, DataGrid } from '@mui/x-data-grid';
import type { GridColumnVisibilityModel, GridRowSelectionModel } from '@mui/x-data-grid';
import type { DriveFile, DriveFolder, DriveListRow, MenuAnchor } from '../types/drive';
import type { ItemTarget } from './itemActions';
import { ListColumnsFactory } from './FileColumns';

export interface ListLayoutProps {
  /** Folders and files in one list. */
  rows: DriveListRow[];
  loading?: boolean;
  selectedItems?: Set<string>;
  onOpenFolder: (folder: DriveFolder) => void;
  onPreviewFile: (file: DriveFile) => void;
  onOpenMenu: (anchor: MenuAnchor, target: ItemTarget) => void;
  onSelectionChange: (ids: string[]) => void;
}

/**
 * The list view. Clicking a row (or Enter on it) opens the folder or previews
 * the file; the checkbox column selects. Lower-value columns drop off on
 * narrow screens instead of squeezing the name.
 */
export function ListLayout({
  rows,
  loading = false,
  selectedItems,
  onOpenFolder,
  onPreviewFile,
  onOpenMenu,
  onSelectionChange
}: ListLayoutProps): React.ReactElement {
  const theme = useTheme();
  const belowMd = useMediaQuery(theme.breakpoints.down('md'));
  const belowSm = useMediaQuery(theme.breakpoints.down('sm'));

  const columns = React.useMemo(() => ListColumnsFactory.create({ onOpenMenu }), [onOpenMenu]);

  const columnVisibilityModel = React.useMemo<GridColumnVisibilityModel>(
    () => ({ size: !belowMd, sharing: !belowMd, date: !belowSm }),
    [belowMd, belowSm]
  );

  const open = React.useCallback(
    (row: DriveListRow) => {
      if (row.type === 'folder') onOpenFolder(row.folder);
      else onPreviewFile(row.file);
    },
    [onOpenFolder, onPreviewFile]
  );

  const handleContextMenu = React.useCallback(
    (e: React.MouseEvent) => {
      // DataGrid has no row context-menu prop: resolve the row from the DOM.
      const rowId = (e.target as HTMLElement).closest('[data-id]')?.getAttribute('data-id');
      const row = rowId ? rows.find((r) => r.id === rowId) : undefined;
      if (!row) return;
      e.preventDefault();
      e.stopPropagation();
      const target: ItemTarget = row.type === 'file' ? { type: 'file', file: row.file } : { type: 'folder', folder: row.folder };
      onOpenMenu({ kind: 'point', x: e.clientX, y: e.clientY }, target);
    },
    [rows, onOpenMenu]
  );

  const selectionModel = React.useMemo<GridRowSelectionModel>(
    () => ({ type: 'include', ids: new Set(selectedItems) }),
    [selectedItems]
  );

  return (
    <Box
      onContextMenu={handleContextMenu}
      sx={{
        width: '100%',
        border: 1,
        borderColor: 'divider',
        borderRadius: '14px',
        bgcolor: 'background.paper',
        boxShadow: 'var(--drive-shadow-1)',
        overflow: 'hidden'
      }}
    >
      <DataGrid
        autoHeight
        rows={rows}
        columns={columns}
        loading={loading}
        rowHeight={56}
        columnHeaderHeight={44}
        checkboxSelection
        disableRowSelectionOnClick
        rowSelectionModel={selectionModel}
        onRowSelectionModelChange={(newModel) => {
          // "Select all" can report an exclude-type model (every row except
          // `ids`), so resolve it against the rows instead of reading `ids`.
          const selected = createRowSelectionManager(newModel);
          onSelectionChange(rows.filter((r) => selected.has(r.id)).map((r) => r.id));
        }}
        columnVisibilityModel={columnVisibilityModel}
        onRowClick={(params, event) => {
          if ((event.target as HTMLElement).closest('button, input, a')) return;
          open(params.row);
        }}
        onCellKeyDown={(params, event) => {
          if (event.key !== 'Enter' || params.field === '__check__' || params.field === 'actions') return;
          event.preventDefault();
          open(params.row);
        }}
        pageSizeOptions={[25, 50, 100]}
        initialState={{ pagination: { paginationModel: { page: 0, pageSize: 50 } } }}
        localeText={{ checkboxSelectionHeaderName: 'Select', columnHeaderSortIconLabel: 'Sort' }}
        slots={{
          noRowsOverlay: () => (
            <Stack sx={{ alignItems: 'center', justifyContent: 'center', py: 6, height: '100%' }}>
              <Typography color="text.secondary">
                This folder is empty. Upload something or create a folder.
              </Typography>
            </Stack>
          ),
          loadingOverlay: () => (
            <Stack sx={{ alignItems: 'center', justifyContent: 'center', py: 4, height: '100%' }}>
              <CircularProgress size={28} aria-label="Loading folder" />
            </Stack>
          )
        }}
        sx={{
          border: 'none',
          '--DataGrid-containerBackground': 'transparent',
          '& .MuiDataGrid-columnHeaderTitle': { fontWeight: 600, color: 'text.secondary', fontSize: '0.8125rem' },
          '& .MuiDataGrid-cell, & .MuiDataGrid-columnHeaders, & .MuiDataGrid-footerContainer': { borderColor: 'divider' },
          '& .MuiDataGrid-row': { cursor: 'pointer' },
          '& .MuiDataGrid-row.Mui-selected, & .MuiDataGrid-row.Mui-selected:hover': { bgcolor: 'selection' },
          '& .MuiDataGrid-cell:focus, & .MuiDataGrid-cell:focus-within, & .MuiDataGrid-columnHeader:focus, & .MuiDataGrid-columnHeader:focus-within': {
            outline: '2px solid',
            outlineColor: 'primary.main',
            outlineOffset: -2
          }
        }}
      />
    </Box>
  );
}
