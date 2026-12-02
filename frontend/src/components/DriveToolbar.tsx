import React from 'react';
import { Box, MenuItem, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import GridViewRoundedIcon from '@mui/icons-material/GridViewRounded';
import ViewListRoundedIcon from '@mui/icons-material/ViewListRounded';
import type { GridSize } from './GridLayout';

export type ViewMode = 'grid' | 'list';
export type SortKey = 'name' | 'date' | 'size';

export interface DriveToolbarProps {
  folderCount: number;
  fileCount: number;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  gridSize: GridSize;
  onGridSizeChange: (size: GridSize) => void;
  sortKey: SortKey;
  onSortKeyChange: (key: SortKey) => void;
}

const SORT_LABELS: Record<SortKey, string> = {
  name: 'Name',
  date: 'Newest first',
  size: 'Largest first'
};

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** Item count, sort order, grid/list and card size for the open folder. */
export function DriveToolbar({
  folderCount,
  fileCount,
  viewMode,
  onViewModeChange,
  gridSize,
  onGridSizeChange,
  sortKey,
  onSortKeyChange
}: DriveToolbarProps): React.ReactElement {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1.5, minHeight: 56 }}>
      <Typography variant="body2" color="text.secondary" sx={{ mr: 'auto' }}>
        {plural(folderCount, 'folder', 'folders')} · {plural(fileCount, 'file', 'files')}
      </Typography>
      <TextField
        select
        label="Sort by"
        value={sortKey}
        onChange={(event) => onSortKeyChange(event.target.value as SortKey)}
        sx={{ minWidth: 160 }}
      >
        {(Object.keys(SORT_LABELS) as SortKey[]).map((key) => (
          <MenuItem key={key} value={key}>
            {SORT_LABELS[key]}
          </MenuItem>
        ))}
      </TextField>
      {viewMode === 'grid' && (
        <ToggleButtonGroup
          value={gridSize}
          exclusive
          onChange={(_event, next: GridSize | null) => next && onGridSizeChange(next)}
          aria-label="Card size"
          sx={{ display: { xs: 'none', sm: 'inline-flex' } }}
        >
          <ToggleButton value="small" aria-label="Small cards">
            S
          </ToggleButton>
          <ToggleButton value="medium" aria-label="Medium cards">
            M
          </ToggleButton>
          <ToggleButton value="large" aria-label="Large cards">
            L
          </ToggleButton>
        </ToggleButtonGroup>
      )}
      <ToggleButtonGroup
        value={viewMode}
        exclusive
        onChange={(_event, next: ViewMode | null) => next && onViewModeChange(next)}
        aria-label="View"
      >
        <ToggleButton value="grid" sx={{ gap: 0.75 }}>
          <GridViewRoundedIcon fontSize="small" aria-hidden />
          Grid
        </ToggleButton>
        <ToggleButton value="list" sx={{ gap: 0.75 }}>
          <ViewListRoundedIcon fontSize="small" aria-hidden />
          List
        </ToggleButton>
      </ToggleButtonGroup>
    </Box>
  );
}
