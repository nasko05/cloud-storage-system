import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Box,
  Breadcrumbs,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Link,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Stack,
  Typography,
  useMediaQuery
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import FolderRoundedIcon from '@mui/icons-material/FolderRounded';
import { listFiles } from '../api';
import type { DriveFolder, MoveItem } from '../types/drive';
import { parseFolder } from '../service/driveService';


export interface MoveDialogProps {
  open: boolean;
  items: MoveItem[];
  onClose: () => void;
  onConfirm: (destinationPath: string) => void;
}

export function MoveDialog({
  open,
  items,
  onClose,
  onConfirm
}: MoveDialogProps): React.ReactElement {
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'));
  const [browsePath, setBrowsePath] = useState('/');
  const [folders, setFolders] = useState<DriveFolder[]>([]);
  const [loading, setLoading] = useState(false);

  // Set of folder paths being moved (to exclude from the tree)
  const excludedPaths = useMemo(
    () => new Set(items.filter((i) => i.type === 'folder').map((i) => i.path ?? '')),
    [items]
  );

  const loadFolders = useCallback(async (path: string) => {
    setLoading(true);
    try {
      const result = await listFiles(path === '/' ? undefined : path);
      const parsed = Array.isArray(result.folders)
        ? result.folders.map(parseFolder).filter((f): f is DriveFolder => f !== null)
        : [];
      setFolders(parsed);
    } catch {
      setFolders([]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (open) {
      setBrowsePath('/');
      void loadFolders('/');
    }
  }, [open, loadFolders]);

  const handleNavigate = (path: string): void => {
    setBrowsePath(path);
    void loadFolders(path);
  };

  // Build breadcrumb segments from browsePath
  const segments = browsePath === '/' ? [] : browsePath.split('/').filter(Boolean);

  const visibleFolders = useMemo(() => {
    const excludedArr = Array.from(excludedPaths);
    return folders.filter((f) => {
      for (let i = 0; i < excludedArr.length; i += 1) {
        const ep = excludedArr[i];
        if (ep && (f.path === ep || f.path.startsWith(ep + '/'))) return false;
      }
      return true;
    });
  }, [folders, excludedPaths]);

  const label =
    items.length === 1
      ? `Move "${items[0].name}"`
      : `Move ${items.length} items`;

  return (
    <Dialog open={open} onClose={onClose} fullScreen={fullScreen} maxWidth="xs" fullWidth aria-labelledby="move-dialog-title">
      <DialogTitle id="move-dialog-title">{label}</DialogTitle>
      <DialogContent>
        <Stack spacing={1.5}>
          <Breadcrumbs aria-label="Destination path" sx={{ mt: 0.5 }}>
            <Link
              component="button"
              underline="hover"
              type="button"
              color={browsePath === '/' ? 'text.primary' : 'text.secondary'}
              aria-current={browsePath === '/' ? 'location' : undefined}
              onClick={() => handleNavigate('/')}
              sx={{ cursor: 'pointer', fontWeight: browsePath === '/' ? 700 : 500 }}
            >
              My files
            </Link>
            {segments.map((seg, idx) => {
              const segPath = '/' + segments.slice(0, idx + 1).join('/');
              const isLast = idx === segments.length - 1;
              return (
                <Link
                  key={segPath}
                  component="button"
                  underline="hover"
                  type="button"
                  color={isLast ? 'text.primary' : 'text.secondary'}
                  aria-current={isLast ? 'location' : undefined}
                  onClick={() => handleNavigate(segPath)}
                  sx={{ cursor: 'pointer', fontWeight: isLast ? 700 : 500 }}
                >
                  {seg}
                </Link>
              );
            })}
          </Breadcrumbs>

          <Box
            sx={{
              border: 1,
              borderColor: 'divider',
              borderRadius: '12px',
              minHeight: 200,
              maxHeight: { xs: 'none', sm: 320 },
              overflow: 'auto'
            }}
          >
            {loading ? (
              <Stack sx={{ alignItems: 'center', justifyContent: 'center', py: 4 }}>
                <CircularProgress size={24} aria-label="Loading folders" />
              </Stack>
            ) : visibleFolders.length === 0 ? (
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ p: 2, textAlign: 'center' }}
              >
                No subfolders here
              </Typography>
            ) : (
              <List disablePadding aria-label="Folders">
                {visibleFolders.map((folder) => (
                  <ListItemButton
                    key={folder.folderId}
                    onClick={() => handleNavigate(folder.path)}
                    sx={{ borderRadius: 0, minHeight: 48 }}
                  >
                    <ListItemIcon sx={{ minWidth: 40 }}>
                      <FolderRoundedIcon sx={{ color: 'folder' }} aria-hidden />
                    </ListItemIcon>
                    <ListItemText primary={folder.name} />
                  </ListItemButton>
                ))}
              </List>
            )}
          </Box>

          <Typography variant="body2" color="text.secondary">
            Move to: <strong>{browsePath === '/' ? 'My files' : `My files${browsePath}`}</strong>
          </Typography>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button variant="outlined" color="inherit" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="contained"
          onClick={() => onConfirm(browsePath)}
          disabled={loading}
        >
          Move here
        </Button>
      </DialogActions>
    </Dialog>
  );
}
