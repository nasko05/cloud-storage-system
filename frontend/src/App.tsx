import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Breadcrumbs,
  Button,
  Drawer,
  Fab,
  Link,
  Stack,
  Typography
} from '@mui/material';
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded';
import CloudUploadRoundedIcon from '@mui/icons-material/CloudUploadRounded';
import CreateNewFolderRoundedIcon from '@mui/icons-material/CreateNewFolderRounded';
import {
  expireSession,
  getEmail,
  getStoredSession,
  logout,
  passkeySupported,
  registerPasskey,
  SESSION_EXPIRED_EVENT,
  tokenExpiry
} from './auth';
import { config } from './config';
import { createFolder, agentStatus } from './api';
import { Assistant } from './components/Assistant';
import {
  fetchFiles,
  fetchSharedWithMe,
  getFileDownloadUrl,
  moveFileResult,
  moveFolderResult,
  renameFileResult,
  renameFolderResult,
  shareFileResult
} from './service/driveService';
import type {
  DriveFile,
  DriveFolder,
  DriveListRow,
  DriveTab,
  MenuAnchor,
  MoveItem,
  RenameTarget,
  SearchFileHit,
  SharedFile,
  ShareTarget,
  SharePermission
} from './types/drive';
import { GridLayout, type GridSize } from './components/GridLayout';
import { ListLayout } from './components/ListLayout';
import { ContextMenu } from './components/ContextMenu';
import { PreviewModal } from './components/Preview/PreviewModal';
import { RenameDialog } from './components/RenameDialog';
import { MoveDialog } from './components/MoveDialog';
import { ShareDialog } from './components/ShareDialog';
import { AuthForm } from './components/AuthForm';
import { UploadProgressPanel } from './components/UploadProgressPanel';
import { UploadDropOverlay } from './components/UploadDropOverlay';
import { SelectionBar } from './components/SelectionBar';
import { DriveToolbar, type SortKey, type ViewMode } from './components/DriveToolbar';
import { NewFolderDialog } from './components/NewFolderDialog';
import { RecentFilesView } from './components/RecentFilesView';
import { SharedWithMeView } from './components/SharedWithMeView';
import { TopBar } from './components/shell/TopBar';
import { Sidebar } from './components/shell/Sidebar';
import { MobileNav } from './components/shell/MobileNav';
import { useConfirm } from './components/ConfirmDialog';
import { getItemActions, itemId, itemName, type ItemActionKey, type ItemTarget } from './components/itemActions';
import { useSelection } from './hooks/useSelection';
import { useStableViewport } from './hooks/useStableViewport';
import { useDriveActions } from './hooks/useDriveActions';
import { useUploadManager } from './hooks/useUploadManager';
import { useFileAccessHistory, type FileAccessRecord } from './hooks/useFileAccessHistory';
import { partitionSelection } from './service/selection';
import SuccessToast from './components/SuccessToast';
import { formatFileSize } from './types/drive';

const VIEW_PREFS_KEY = 'driveViewPrefs';

interface ViewPrefs {
  viewMode: ViewMode;
  gridSize: GridSize;
  sortKey: SortKey;
}

function readViewPrefs(): ViewPrefs {
  const fallback: ViewPrefs = { viewMode: 'grid', gridSize: 'medium', sortKey: 'name' };
  try {
    const raw = localStorage.getItem(VIEW_PREFS_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<Record<keyof ViewPrefs, string>>;
    return {
      viewMode: parsed.viewMode === 'list' ? 'list' : 'grid',
      gridSize:
        parsed.gridSize === 'small' || parsed.gridSize === 'large' ? parsed.gridSize : 'medium',
      sortKey: parsed.sortKey === 'date' || parsed.sortKey === 'size' ? parsed.sortKey : 'name'
    };
  } catch {
    return fallback;
  }
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tagName = target.tagName.toLowerCase();
  return tagName === 'input' || tagName === 'textarea' || tagName === 'select' || target.isContentEditable;
}

const byName = (a: string, b: string): number => a.localeCompare(b, undefined, { sensitivity: 'base' });
const byNewest = (a?: string, b?: string): number => Date.parse(b ?? '') - Date.parse(a ?? '') || 0;

function sortFoldersByName(values: DriveFolder[]): DriveFolder[] {
  return [...values].sort((a, b) => byName(a.name, b.name));
}

function sortFolders(values: DriveFolder[], key: SortKey): DriveFolder[] {
  const sorted = sortFoldersByName(values);
  return key === 'date' ? sorted.sort((a, b) => byNewest(a.createdAt, b.createdAt)) : sorted;
}

function sortFiles(values: DriveFile[], key: SortKey): DriveFile[] {
  const sorted = [...values].sort((a, b) => byName(a.filename, b.filename));
  if (key === 'date') return sorted.sort((a, b) => byNewest(a.createdAt, b.createdAt));
  if (key === 'size') return sorted.sort((a, b) => b.size - a.size);
  return sorted;
}

/** '' for My files, otherwise '/A/B' — the shape folder paths come back in. */
function pathSegments(path: string): string[] {
  return path.split('/').filter(Boolean);
}

/** A placeholder DriveFile for downloads where only id + name are known. */
function fileStub(fileId: string, filename: string): DriveFile {
  return { fileId, filename, size: 0, createdAt: '' };
}

const TAB_TITLES: Record<Exclude<DriveTab, 'my-drive'>, string> = {
  'shared-with-me': 'Shared with me',
  recent: 'Recent'
};

function App(): React.JSX.Element {
  const confirm = useConfirm();

  // --- Auth ---
  // Read synchronously: an expired token is dropped here, so the app opens on
  // the sign-in page rather than a session whose first request fails.
  const [token, setToken] = useState<string | null>(() => getStoredSession());
  const [email, setEmail] = useState<string | null>(() => getEmail());
  /** Shown on the sign-in page after the session ended on its own. */
  const [sessionNotice, setSessionNotice] = useState('');

  // --- AI assistant (server is the source of truth for availability) ---
  const [assistantConfigured, setAssistantConfigured] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);

  // --- Drive state ---
  const [files, setFiles] = useState<DriveFile[]>([]);
  const [folders, setFolders] = useState<DriveFolder[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const [viewMode, setViewMode] = useState<ViewMode>(() => readViewPrefs().viewMode);
  const [gridSize, setGridSize] = useState<GridSize>(() => readViewPrefs().gridSize);
  const [sortKey, setSortKey] = useState<SortKey>(() => readViewPrefs().sortKey);
  const [currentPath, setCurrentPath] = useState('');
  const [createFolderOpen, setCreateFolderOpen] = useState(false);

  // --- Navigation ---
  const [driveTab, setDriveTab] = useState<DriveTab>('my-drive');
  const [navOpen, setNavOpen] = useState(false);
  const [folderTreeByPath, setFolderTreeByPath] = useState<Record<string, DriveFolder[]>>({});
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(() => new Set(['']));

  // --- Item menu + dialogs ---
  const [menu, setMenu] = useState<{ anchor: MenuAnchor; target: ItemTarget } | null>(null);
  const [renameTarget, setRenameTarget] = useState<RenameTarget>(null);
  const [moveItems, setMoveItems] = useState<MoveItem[]>([]);
  const [moveDialogOpen, setMoveDialogOpen] = useState(false);
  const [shareTarget, setShareTarget] = useState<ShareTarget>(null);
  const [toast, setToast] = useState('');
  const [previewFile, setPreviewFile] = useState<DriveFile | null>(null);

  // --- Shared with me ---
  const [sharedFiles, setSharedFiles] = useState<SharedFile[]>([]);
  const [sharedLoading, setSharedLoading] = useState(false);

  const { recentFiles, recordFileAccess, removeFileAccess } = useFileAccessHistory();
  // Undo iOS leaving the page panned after the keyboard closes (signed-in shell only).
  useStableViewport(token !== null);
  const { selectedItems, setSelectedItems, handleGridSelectionChange, handleListSelectionChange } =
    useSelection(currentPath);

  // =========================================================================
  // Data
  // =========================================================================

  const loadFiles = async (preserveError = false): Promise<void> => {
    setLoading(true);
    if (!preserveError) setError('');
    const result = await fetchFiles(currentPath || undefined);
    setFiles(result.files);
    setFolders(result.folders);
    setFolderTreeByPath((prev) => ({ ...prev, [currentPath]: sortFoldersByName(result.folders) }));
    if (result.error) setError(result.error);
    setLoading(false);
  };

  const loadSharedFiles = async (): Promise<void> => {
    setSharedLoading(true);
    setError('');
    const result = await fetchSharedWithMe();
    setSharedFiles(result.files);
    if (result.error) setError(result.error);
    setSharedLoading(false);
  };

  const {
    fileUploadInputRef,
    folderUploadInputRef,
    uploadItems,
    uploadStats,
    isUploading,
    uploadSummary,
    isUploadDragActive,
    setUploadSummary,
    openFilePicker,
    openFolderPicker,
    handleUploadFiles,
    uploadFromDataTransfer,
    handleCancelUpload,
    dismissUploads
  } = useUploadManager({ currentPath, enabled: !!token, setError, loadFiles });

  const {
    handleDownload,
    handleDownloadFolder,
    handleBulkDownloadAsZip,
    handleDelete,
    handleDeleteFolder,
    handleBulkDelete,
    handleDrop
  } = useDriveActions({
    files,
    folders,
    selectedItems,
    setFiles,
    setFolders,
    setSelectedItems,
    setLoading,
    setError,
    loadFiles,
    onFileAccess: recordFileAccess,
    confirm
  });

  // =========================================================================
  // Effects
  // =========================================================================

  useEffect(() => {
    if (!token) return;
    void loadFiles();
  }, [token, currentPath]);

  useEffect(() => {
    if (!token) {
      setAssistantConfigured(false);
      return;
    }
    let active = true;
    void agentStatus()
      .then((status) => {
        if (active) setAssistantConfigured(status.configured);
      })
      .catch(() => {
        if (active) setAssistantConfigured(false);
      });
    return (): void => {
      active = false;
    };
  }, [token]);

  useEffect(() => {
    if (!token || driveTab !== 'shared-with-me') return;
    void loadSharedFiles();
  }, [token, driveTab]);

  useEffect(() => {
    localStorage.setItem(VIEW_PREFS_KEY, JSON.stringify({ viewMode, gridSize, sortKey }));
  }, [viewMode, gridSize, sortKey]);

  // Keep every ancestor of the open folder expanded in the tree.
  useEffect(() => {
    setExpandedFolders((prev) => {
      const next = new Set(prev);
      next.add('');
      let acc = '';
      for (const segment of pathSegments(currentPath)) {
        acc = `${acc}/${segment}`;
        next.add(acc);
      }
      return next;
    });
  }, [currentPath]);

  // =========================================================================
  // Navigation
  // =========================================================================

  const openFolderPath = useCallback((path: string): void => {
    setDriveTab('my-drive');
    setCurrentPath(path === '/' ? '' : path);
    setNavOpen(false);
  }, []);

  const changeTab = useCallback((tab: DriveTab): void => {
    setDriveTab(tab);
    setNavOpen(false);
  }, []);

  const toggleFolderExpanded = useCallback((path: string): void => {
    setExpandedFolders((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  }, []);

  const handleOpenSearchFile = (file: SearchFileHit): void => {
    openFolderPath(file.folderPath);
    setPreviewFile(file);
  };

  // =========================================================================
  // Auth
  // =========================================================================

  const handleAuthenticated = (authToken: string): void => {
    setSessionNotice('');
    setToken(authToken);
    setEmail(getEmail());
  };

  /** Drop everything that belonged to the signed-in session. */
  const resetSession = useCallback((): void => {
    setToken(null);
    setEmail(null);
    setFiles([]);
    setFolders([]);
    setSharedFiles([]);
    setFolderTreeByPath({});
    setExpandedFolders(new Set(['']));
    setCurrentPath('');
    setDriveTab('my-drive');
    setError('');
    setPreviewFile(null);
    setShareTarget(null);
    setAssistantOpen(false);
  }, []);

  const handleLogout = (): void => {
    logout();
    setSessionNotice('');
    resetSession();
  };

  // The server rejected the token (401) or it reached its expiry time: go back
  // to the sign-in page instead of leaving a dead session on screen.
  useEffect(() => {
    if (!token) return;
    const onExpired = (): void => {
      setSessionNotice('Your session expired. Please sign in again.');
      resetSession();
    };
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);

    const exp = tokenExpiry(token);
    // setTimeout overflows above 2^31-1 ms (~24.8 days); re-check on wake then.
    const delay = exp === null ? 0 : Math.min(exp * 1000 - Date.now() - 30_000, 2 ** 31 - 1);
    const timer = window.setTimeout(expireSession, Math.max(0, delay));

    return (): void => {
      window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
      window.clearTimeout(timer);
    };
  }, [token, resetSession]);

  const handleAddPasskey = async (): Promise<void> => {
    if (!token) return;
    setError('');
    try {
      await registerPasskey(token);
      setToast('Passkey added. You can now sign in with it.');
    } catch (caughtError: unknown) {
      setError(caughtError instanceof Error ? caughtError.message : 'Could not add passkey');
    }
  };

  // =========================================================================
  // Create folder
  // =========================================================================

  const handleCreateFolder = async (name: string): Promise<void> => {
    setError('');
    try {
      const result = await createFolder(name, currentPath || undefined);
      if (result.error) {
        setError(result.error);
        return;
      }
      setCreateFolderOpen(false);
      await loadFiles();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create folder');
    }
  };

  // =========================================================================
  // Item actions (menu, ⋯ buttons, selection bar, phone sheet)
  // =========================================================================

  const sortedFolders = useMemo(() => sortFolders(folders, sortKey), [folders, sortKey]);
  const sortedFiles = useMemo(() => sortFiles(files, sortKey), [files, sortKey]);

  /** The single selected item, if exactly one is selected. */
  const singleSelected = useMemo<ItemTarget | null>(() => {
    if (selectedItems.size !== 1) return null;
    const [id] = Array.from(selectedItems);
    const file = files.find((f) => f.fileId === id);
    if (file) return { type: 'file', file };
    const folder = folders.find((f) => f.folderId === id);
    return folder ? { type: 'folder', folder } : null;
  }, [selectedItems, files, folders]);

  const handleOpenMenu = useCallback(
    (anchor: MenuAnchor, target: ItemTarget): void => {
      const id = itemId(target);
      if (!selectedItems.has(id)) setSelectedItems(new Set([id]));
      setMenu({ anchor, target });
    },
    [selectedItems, setSelectedItems]
  );

  const runItemAction = (key: ItemActionKey, target: ItemTarget | null): void => {
    const bulk = selectedItems.size > 1;
    switch (key) {
      case 'open':
        if (target?.type === 'folder') openFolderPath(target.folder.path);
        return;
      case 'preview':
        if (target?.type === 'file') setPreviewFile(target.file);
        return;
      case 'share':
        if (target?.type === 'file') setShareTarget({ type: 'file', file: target.file });
        return;
      case 'rename':
        if (target) setRenameTarget(target);
        return;
      case 'move': {
        const items: MoveItem[] = [];
        if (bulk) {
          const selection = partitionSelection(selectedItems, files, folders);
          selection.files.forEach((f) => items.push({ type: 'file', id: f.fileId, name: f.filename }));
          selection.folders.forEach((f) => items.push({ type: 'folder', id: f.folderId, path: f.path, name: f.name }));
        } else if (target?.type === 'file') {
          items.push({ type: 'file', id: target.file.fileId, name: target.file.filename });
        } else if (target?.type === 'folder') {
          items.push({ type: 'folder', id: target.folder.folderId, path: target.folder.path, name: target.folder.name });
        }
        if (items.length > 0) {
          setMoveItems(items);
          setMoveDialogOpen(true);
        }
        return;
      }
      case 'download':
        if (bulk) void handleBulkDownloadAsZip();
        else if (target?.type === 'file') void handleDownload(target.file);
        else if (target?.type === 'folder') void handleDownloadFolder(target.folder);
        return;
      case 'delete':
        if (bulk) void handleBulkDelete();
        else if (target?.type === 'file') void handleDelete(target.file);
        else if (target?.type === 'folder') void handleDeleteFolder(target.folder);
        return;
    }
  };

  // Single-key shortcuts (U / N / R / Esc) on the files view.
  useEffect(() => {
    if (!token || driveTab !== 'my-drive') return;
    const handleShortcuts = (event: KeyboardEvent): void => {
      if (event.defaultPrevented || isEditableTarget(event.target)) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      // Leave keys alone while a dialog or menu owns focus.
      if (document.querySelector('.MuiModal-root:not(.MuiModal-hidden)')) return;
      const key = event.key.toLowerCase();
      if (key === 'u') {
        event.preventDefault();
        openFilePicker();
      } else if (key === 'n') {
        event.preventDefault();
        setCreateFolderOpen(true);
      } else if (key === 'r') {
        event.preventDefault();
        void loadFiles();
      } else if (event.key === 'Escape') {
        if (isUploading) handleCancelUpload();
        else setSelectedItems(new Set());
      }
    };
    window.addEventListener('keydown', handleShortcuts);
    return (): void => window.removeEventListener('keydown', handleShortcuts);
  }, [currentPath, driveTab, isUploading, token]);

  // =========================================================================
  // Rename / move / share
  // =========================================================================

  const handleRenameSubmit = async (newName: string): Promise<void> => {
    if (!renameTarget) return;
    setLoading(true);
    setError('');
    const result =
      renameTarget.type === 'file'
        ? await renameFileResult(renameTarget.file.fileId, newName)
        : await renameFolderResult(renameTarget.folder.path, newName);
    const hasError = !result.success;
    if (hasError) setError(result.error ?? 'Rename failed');
    setRenameTarget(null);
    await loadFiles(hasError);
    setLoading(false);
  };

  const handleMoveConfirm = async (destinationPath: string): Promise<void> => {
    setMoveDialogOpen(false);
    setLoading(true);
    setError('');
    const errors: string[] = [];
    for (const item of moveItems) {
      const result =
        item.type === 'file'
          ? await moveFileResult(item.id, destinationPath)
          : await moveFolderResult(item.path ?? '', destinationPath);
      if (!result.success) errors.push(result.error ?? `Failed to move "${item.name}"`);
    }
    const hasErrors = errors.length > 0;
    if (hasErrors) setError(errors.join('; '));
    setMoveItems([]);
    setSelectedItems(new Set());
    await loadFiles(hasErrors);
    setLoading(false);
  };

  const handleShareSubmit = async (params: {
    fileId: string;
    shareWithEmail: string;
    permission: SharePermission;
    expiryDays: number;
  }): Promise<boolean> => {
    setError('');
    const result = await shareFileResult(params.fileId, params.shareWithEmail, params.permission, params.expiryDays);
    if (!result.success) {
      setError(result.error ?? 'Share failed');
      return false;
    }
    setToast(`Shared with ${params.shareWithEmail}`);
    void loadFiles(false);
    return true;
  };

  // =========================================================================
  // Derived
  // =========================================================================

  const listRows: DriveListRow[] = useMemo(
    () => [
      ...sortedFolders.map((f) => ({ id: f.folderId, type: 'folder' as const, folder: f })),
      ...sortedFiles.map((f) => ({ id: f.fileId, type: 'file' as const, file: f }))
    ],
    [sortedFolders, sortedFiles]
  );

  const selectionActions = getItemActions(singleSelected, selectedItems.size);
  const menuActions = menu ? getItemActions(menu.target, selectedItems.size) : [];
  const menuSubtitle =
    menu && selectedItems.size <= 1 && menu.target.type === 'file' ? formatFileSize(menu.target.file.size) : undefined;

  const segments = pathSegments(currentPath);
  const folderTitle = segments.length > 0 ? segments[segments.length - 1] : 'My files';
  const pageTitle = driveTab === 'my-drive' ? folderTitle : TAB_TITLES[driveTab];

  // =========================================================================
  // Render
  // =========================================================================

  if (!token) {
    return <AuthForm onAuthenticated={handleAuthenticated} sessionNotice={sessionNotice} />;
  }

  const sidebar = (
    <Sidebar
      driveTab={driveTab}
      onTabChange={changeTab}
      newDisabled={isUploading}
      onNewFolder={() => {
        setNavOpen(false);
        setCreateFolderOpen(true);
      }}
      onUploadFiles={() => {
        setNavOpen(false);
        openFilePicker();
      }}
      onUploadFolder={() => {
        setNavOpen(false);
        openFolderPicker();
      }}
      folderTreeByPath={folderTreeByPath}
      expandedFolders={expandedFolders}
      currentPath={currentPath}
      loading={loading}
      onSelectFolder={openFolderPath}
      onToggleFolder={toggleFolderExpanded}
    />
  );

  return (
    // Pinned to the window rather than sized with 100dvh: the page itself never
    // scrolls, so mobile browsers can't leave the shell shifted up.
    <Box sx={{ position: 'fixed', inset: 0, display: 'flex', flexDirection: 'column', bgcolor: 'background.default' }}>
      <Link
        href="#main-content"
        sx={{
          position: 'absolute',
          left: 8,
          top: -48,
          zIndex: (t) => t.zIndex.tooltip,
          px: 2,
          py: 1,
          borderRadius: '8px',
          bgcolor: 'background.paper',
          boxShadow: 'var(--drive-shadow-2)',
          '&:focus': { top: 8 }
        }}
      >
        Skip to content
      </Link>

      <TopBar
        email={email}
        onOpenNav={() => setNavOpen(true)}
        onOpenFolder={openFolderPath}
        onOpenFile={handleOpenSearchFile}
        onOpenAssistant={assistantConfigured ? () => setAssistantOpen(true) : undefined}
        onAddPasskey={passkeySupported() ? () => void handleAddPasskey() : undefined}
        onLogout={handleLogout}
        personalAreaUrl={config.personalAreaUrl}
      />

      <Box sx={{ flex: 1, minHeight: 0, display: 'flex' }}>
        <Box
          sx={{
            display: { xs: 'none', md: 'block' },
            width: 264,
            flexShrink: 0,
            borderRight: 1,
            borderColor: 'divider',
            bgcolor: 'background.paper',
            overflowY: 'auto',
            overscrollBehavior: 'contain'
          }}
        >
          {sidebar}
        </Box>
        <Drawer
          open={navOpen}
          onClose={() => setNavOpen(false)}
          sx={{ display: { md: 'none' } }}
          slotProps={{ paper: { sx: { width: 288 } } }}
        >
          {sidebar}
        </Drawer>

        <Box
          component="main"
          id="main-content"
          tabIndex={-1}
          // `contain`: reaching the end of the list doesn't scroll / rubber-band the page.
          sx={{ flex: 1, minWidth: 0, overflowY: 'auto', overscrollBehavior: 'contain', outline: 'none' }}
        >
          <Stack spacing={2.5} sx={{ px: { xs: 2, md: 4 }, pt: 3, pb: { xs: 14, md: 6 }, maxWidth: 1600, mx: 'auto' }}>
            <Box sx={{ display: 'flex', alignItems: 'flex-end', flexWrap: 'wrap', gap: 1.5 }}>
              <Box sx={{ mr: 'auto', minWidth: 0 }}>
                {driveTab === 'my-drive' && segments.length > 0 && (
                  <Breadcrumbs
                    aria-label="Folder path"
                    separator={<ChevronRightRoundedIcon sx={{ fontSize: 16 }} aria-hidden />}
                    sx={{ mb: 0.5, '& .MuiBreadcrumbs-ol': { flexWrap: 'wrap' } }}
                  >
                    <Link component="button" type="button" underline="hover" color="text.secondary" onClick={() => openFolderPath('')} sx={{ fontSize: '0.875rem' }}>
                      My files
                    </Link>
                    {segments.slice(0, -1).map((segment, index) => {
                      const target = `/${segments.slice(0, index + 1).join('/')}`;
                      return (
                        <Link key={target} component="button" type="button" underline="hover" color="text.secondary" onClick={() => openFolderPath(target)} sx={{ fontSize: '0.875rem' }}>
                          {segment}
                        </Link>
                      );
                    })}
                    <Typography aria-current="page" color="text.primary" sx={{ fontSize: '0.875rem' }}>
                      {folderTitle}
                    </Typography>
                  </Breadcrumbs>
                )}
                <Typography variant="h5" component="h1" noWrap>
                  {pageTitle}
                </Typography>
              </Box>
              {driveTab === 'my-drive' && (
                <Stack direction="row" spacing={1} sx={{ display: { xs: 'none', md: 'flex' } }}>
                  <Button
                    variant="outlined"
                    color="inherit"
                    startIcon={<CreateNewFolderRoundedIcon aria-hidden />}
                    onClick={() => setCreateFolderOpen(true)}
                    disabled={isUploading}
                  >
                    New folder
                  </Button>
                  <Button
                    variant="contained"
                    startIcon={<CloudUploadRoundedIcon aria-hidden />}
                    onClick={openFilePicker}
                    disabled={isUploading}
                  >
                    Upload
                  </Button>
                </Stack>
              )}
            </Box>

            {error && (
              <Alert severity="error" onClose={() => setError('')}>
                {error}
              </Alert>
            )}
            {uploadSummary && (
              <Alert severity="info" onClose={() => setUploadSummary('')}>
                {uploadSummary}
              </Alert>
            )}

            {driveTab === 'my-drive' && (
              <>
                {selectedItems.size > 0 ? (
                  <SelectionBar
                    count={selectedItems.size}
                    actions={selectionActions}
                    onAction={(key) => runItemAction(key, singleSelected)}
                    onClear={() => setSelectedItems(new Set())}
                  />
                ) : (
                  <DriveToolbar
                    folderCount={folders.length}
                    fileCount={files.length}
                    viewMode={viewMode}
                    onViewModeChange={setViewMode}
                    gridSize={gridSize}
                    onGridSizeChange={setGridSize}
                    sortKey={sortKey}
                    onSortKeyChange={setSortKey}
                  />
                )}
                {viewMode === 'grid' ? (
                  <GridLayout
                    files={sortedFiles}
                    folders={sortedFolders}
                    loading={loading}
                    selectedItems={selectedItems}
                    gridSize={gridSize}
                    onOpenFolder={(folder) => openFolderPath(folder.path)}
                    onPreviewFile={setPreviewFile}
                    onToggleSelect={(id) => handleGridSelectionChange(id, true)}
                    onOpenMenu={handleOpenMenu}
                    onDrop={handleDrop}
                    onExternalDropUpload={(folder, dataTransfer) => {
                      void uploadFromDataTransfer(dataTransfer, folder.path);
                    }}
                    getDownloadUrl={getFileDownloadUrl}
                    onUpload={openFilePicker}
                    onNewFolder={() => setCreateFolderOpen(true)}
                  />
                ) : (
                  <ListLayout
                    rows={listRows}
                    loading={loading}
                    selectedItems={selectedItems}
                    onOpenFolder={(folder) => openFolderPath(folder.path)}
                    onPreviewFile={setPreviewFile}
                    onOpenMenu={handleOpenMenu}
                    onSelectionChange={handleListSelectionChange}
                  />
                )}
              </>
            )}

            {driveTab === 'shared-with-me' && (
              <SharedWithMeView
                files={sharedFiles}
                loading={sharedLoading}
                onDownload={(file) => void handleDownload(fileStub(file.fileId, file.filename))}
              />
            )}

            {driveTab === 'recent' && (
              <RecentFilesView
                recentFiles={recentFiles}
                onOpenFile={(record: FileAccessRecord) => void handleDownload(fileStub(record.fileId, record.filename))}
                onRemoveFile={(record) => removeFileAccess(record.fileId)}
              />
            )}
          </Stack>
        </Box>
      </Box>

      <MobileNav driveTab={driveTab} onTabChange={changeTab} />

      {driveTab === 'my-drive' && (
        <Fab
          variant="extended"
          color="primary"
          onClick={openFilePicker}
          disabled={isUploading}
          sx={{
            display: { xs: 'inline-flex', md: 'none' },
            position: 'fixed',
            right: 16,
            bottom: 'calc(80px + env(safe-area-inset-bottom))',
            height: 56,
            borderRadius: '18px',
            gap: 1,
            boxShadow: 'var(--drive-shadow-3)'
          }}
        >
          <CloudUploadRoundedIcon aria-hidden />
          Upload
        </Fab>
      )}

      <input
        ref={fileUploadInputRef}
        type="file"
        hidden
        multiple
        aria-hidden
        tabIndex={-1}
        onChange={(event) => void handleUploadFiles(event)}
      />
      <input
        ref={(element) => {
          folderUploadInputRef.current = element;
          // React has no typed prop for directory pickers; set the attribute directly.
          element?.setAttribute('webkitdirectory', '');
        }}
        type="file"
        hidden
        multiple
        aria-hidden
        tabIndex={-1}
        onChange={(event) => void handleUploadFiles(event)}
      />

      <UploadProgressPanel
        uploadItems={uploadItems}
        uploadStats={uploadStats}
        isUploading={isUploading}
        onCancelUpload={handleCancelUpload}
        onDismiss={dismissUploads}
      />

      <ContextMenu
        anchor={menu?.anchor ?? null}
        actions={menuActions}
        title={menu ? (selectedItems.size > 1 ? `${selectedItems.size} items selected` : itemName(menu.target)) : undefined}
        subtitle={menuSubtitle}
        onAction={(key) => runItemAction(key, menu?.target ?? null)}
        onClose={() => setMenu(null)}
      />

      <NewFolderDialog
        open={createFolderOpen}
        parentPath={currentPath}
        onClose={() => setCreateFolderOpen(false)}
        onCreate={(name) => void handleCreateFolder(name)}
      />

      <RenameDialog target={renameTarget} onClose={() => setRenameTarget(null)} onSubmit={handleRenameSubmit} />

      <MoveDialog
        open={moveDialogOpen}
        items={moveItems}
        onClose={() => {
          setMoveDialogOpen(false);
          setMoveItems([]);
        }}
        onConfirm={handleMoveConfirm}
      />

      <ShareDialog
        target={shareTarget}
        onClose={() => setShareTarget(null)}
        onSubmit={handleShareSubmit}
        onShareChanged={() => void loadFiles(false)}
      />

      <PreviewModal
        file={previewFile}
        siblings={sortedFiles}
        folderPath={currentPath}
        onNavigate={setPreviewFile}
        onClose={() => setPreviewFile(null)}
        getDownloadUrl={getFileDownloadUrl}
        onDownload={handleDownload}
        onShare={(file) => setShareTarget({ type: 'file', file })}
      />

      <SuccessToast message={toast} onClose={() => setToast('')} />

      {assistantConfigured && (
        <Assistant open={assistantOpen} onClose={() => setAssistantOpen(false)} onApplied={() => loadFiles()} />
      )}

      <UploadDropOverlay visible={driveTab === 'my-drive' && isUploadDragActive} />
    </Box>
  );
}

export default App;
