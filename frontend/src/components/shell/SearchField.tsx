import React, { useEffect, useRef, useState } from 'react';
import {
  Autocomplete,
  Box,
  CircularProgress,
  InputAdornment,
  TextField,
  Typography
} from '@mui/material';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import { searchDrive } from '../../api';
import type { DriveFolder, SearchFileHit, SearchResults } from '../../types/drive';
import { formatFileSize } from '../../types/drive';
import { FileTypeTile } from '../FileTypeTile';

export type SearchOption =
  | { kind: 'folder'; folder: DriveFolder }
  | { kind: 'file'; file: SearchFileHit };

export interface SearchFieldProps {
  onOpenFolder: (path: string) => void;
  onOpenFile: (file: SearchFileHit) => void;
  /** Injected for tests; defaults to the real API. */
  search?: (query: string) => Promise<SearchResults>;
  /** Debounce before querying, in ms. */
  debounceMs?: number;
}

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

function optionKey(option: SearchOption): string {
  return option.kind === 'folder' ? `folder-${option.folder.folderId}` : `file-${option.file.fileId}`;
}

function locationLabel(path: string): string {
  return path ? `in ${path}` : 'in My files';
}

/**
 * Drive-wide name search. Results are grouped (folders, then files); Enter or
 * click opens a folder or previews a file. ⌘K / Ctrl+K focuses it from anywhere.
 */
export function SearchField({
  onOpenFolder,
  onOpenFile,
  search = searchDrive,
  debounceMs = 250
}: SearchFieldProps): React.ReactElement {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [inputValue, setInputValue] = useState('');
  const [options, setOptions] = useState<SearchOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const query = inputValue.trim();
    if (!query) {
      setOptions([]);
      setLoading(false);
      setError('');
      return;
    }
    let cancelled = false;
    setLoading(true);
    const timer = window.setTimeout(() => {
      search(query)
        .then((results) => {
          if (cancelled) return;
          setOptions([
            ...results.folders.map((folder): SearchOption => ({ kind: 'folder', folder })),
            ...results.files.map((file): SearchOption => ({ kind: 'file', file }))
          ]);
          setError('');
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          setOptions([]);
          setError(err instanceof Error ? err.message : 'Search failed');
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, debounceMs);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [inputValue, search, debounceMs]);

  const hasQuery = inputValue.trim().length > 0;

  return (
    // Not freeSolo: in that mode MUI hides the popup when there are no
    // options, so "no matches" and errors would never be shown.
    <Autocomplete<SearchOption, false, false, false>
      open={open && hasQuery}
      autoHighlight
      clearOnBlur={false}
      forcePopupIcon={false}
      onOpen={() => setOpen(true)}
      onClose={() => setOpen(false)}
      value={null}
      inputValue={inputValue}
      onInputChange={(_event, value, reason) => {
        if (reason !== 'reset') setInputValue(value);
      }}
      onChange={(_event, value) => {
        if (!value) return;
        setInputValue('');
        setOpen(false);
        inputRef.current?.blur();
        if (value.kind === 'folder') onOpenFolder(value.folder.path);
        else onOpenFile(value.file);
      }}
      options={options}
      filterOptions={(x) => x}
      groupBy={(option) => (option.kind === 'folder' ? 'Folders' : 'Files')}
      renderGroup={(params) => (
        // A labelled group keeps the listbox > group > option structure valid
        // (the default group markup nests options in a plain <ul>).
        <Box component="li" key={params.key} role="group" aria-labelledby={`search-group-${params.key}`} sx={{ listStyle: 'none' }}>
          <Box
            id={`search-group-${params.key}`}
            sx={{ px: 2, pt: 1.5, pb: 0.5, fontSize: 12, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'text.secondary' }}
          >
            {params.group}
          </Box>
          <Box component="ul" role="presentation" sx={{ p: 0, m: 0 }}>
            {params.children}
          </Box>
        </Box>
      )}
      getOptionLabel={(option) => (option.kind === 'folder' ? option.folder.name : option.file.filename)}
      getOptionKey={optionKey}
      isOptionEqualToValue={(a, b) => optionKey(a) === optionKey(b)}
      loading={loading}
      loadingText="Searching…"
      noOptionsText={error || 'No files or folders match'}
      sx={{ flex: '1 1 320px', maxWidth: 640, minWidth: 0 }}
      slotProps={{ paper: { sx: { mt: 0.5 } }, listbox: { sx: { maxHeight: 420 } } }}
      renderOption={(props, option) => {
        const { key, ...rest } = props as React.HTMLAttributes<HTMLLIElement> & { key: string };
        const name = option.kind === 'folder' ? option.folder.name : option.file.filename;
        const secondary =
          option.kind === 'folder'
            ? locationLabel(option.folder.path.split('/').slice(0, -1).join('/'))
            : `${formatFileSize(option.file.size)} · ${locationLabel(option.file.folderPath)}`;
        return (
          <Box component="li" key={key} {...rest} sx={{ gap: 1.5, minHeight: 52 }}>
            {option.kind === 'folder' ? <FileTypeTile folder size={32} /> : <FileTypeTile filename={name} size={32} />}
            <Box sx={{ minWidth: 0 }}>
              <Typography noWrap sx={{ fontWeight: 600, fontSize: '0.875rem' }}>
                {name}
              </Typography>
              <Typography noWrap variant="caption" color="text.secondary" component="div">
                {secondary}
              </Typography>
            </Box>
          </Box>
        );
      }}
      renderInput={(params) => (
        <TextField
          {...params}
          inputRef={inputRef}
          placeholder="Search files and folders"
          slotProps={{
            ...params.slotProps,
            htmlInput: { ...params.slotProps.htmlInput, 'aria-label': 'Search files and folders' },
            input: {
              ...params.slotProps.input,
              startAdornment: (
                <InputAdornment position="start" sx={{ ml: 0.5, color: 'text.secondary' }}>
                  <SearchRoundedIcon aria-hidden />
                </InputAdornment>
              ),
              endAdornment: (
                <>
                  {loading ? <CircularProgress color="inherit" size={18} aria-label="Searching" /> : null}
                  {!hasQuery && (
                    <Box
                      component="kbd"
                      aria-hidden
                      sx={{
                        display: { xs: 'none', md: 'inline-flex' },
                        alignItems: 'center',
                        height: 22,
                        px: 0.75,
                        mr: 0.5,
                        borderRadius: '6px',
                        border: 1,
                        borderColor: 'divider',
                        bgcolor: 'background.paper',
                        color: 'text.secondary',
                        fontFamily: 'inherit',
                        fontSize: 12,
                        fontWeight: 600
                      }}
                    >
                      {isMac ? '⌘K' : 'Ctrl K'}
                    </Box>
                  )}
                  {params.slotProps.input.endAdornment}
                </>
              ),
              sx: {
                bgcolor: 'surface2',
                '& .MuiOutlinedInput-notchedOutline': { borderColor: 'transparent' },
                '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: 'divider' }
              }
            }
          }}
        />
      )}
    />
  );
}
