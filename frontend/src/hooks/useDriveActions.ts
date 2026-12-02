import { useCallback } from 'react';
import { partitionSelection } from '../service/selection';
import { openInNewTab } from '../utils';
import type { DriveFile, DriveFolder } from '../types/drive';
import type { ConfirmFn } from '../components/ConfirmDialog';
import { deleteFolder } from '../api';
import {
  getFileDownloadUrl,
  getBulkDownloadZipUrl,
  deleteFileResult,
  moveFileResult,
  moveFolderResult
} from '../service/driveService';

export interface UseDriveActionsInput {
  files: DriveFile[];
  folders: DriveFolder[];
  selectedItems: Set<string>;
  setFiles: React.Dispatch<React.SetStateAction<DriveFile[]>>;
  setFolders: React.Dispatch<React.SetStateAction<DriveFolder[]>>;
  setSelectedItems: React.Dispatch<React.SetStateAction<Set<string>>>;
  setLoading: React.Dispatch<React.SetStateAction<boolean>>;
  setError: React.Dispatch<React.SetStateAction<string>>;
  loadFiles: (preserveError?: boolean) => Promise<void>;
  onFileAccess?: (file: DriveFile) => void;
  /** Asks before anything destructive (the shared confirm dialog). */
  confirm: ConfirmFn;
}

export interface UseDriveActionsReturn {
  handleDownload: (file: DriveFile) => Promise<void>;
  handleDownloadFolder: (folder: DriveFolder) => Promise<void>;
  handleBulkDownloadAsZip: () => Promise<void>;
  handleDelete: (file: DriveFile) => Promise<void>;
  handleDeleteFolder: (folder: DriveFolder) => Promise<void>;
  handleBulkDelete: () => Promise<void>;
  handleDrop: (
    targetFolder: DriveFolder,
    dragData: { type: 'file' | 'folder'; id: string }
  ) => Promise<void>;
}

export function useDriveActions({
  files,
  folders,
  selectedItems,
  setFiles,
  setFolders,
  setSelectedItems,
  setLoading,
  setError,
  loadFiles,
  onFileAccess,
  confirm
}: UseDriveActionsInput): UseDriveActionsReturn {

  async function handleDownload(file: DriveFile): Promise<void> {
    const url = await getFileDownloadUrl(file.fileId);
    if (url) {
      onFileAccess?.(file);
      openInNewTab(url);
    } else {
      setError('Download failed');
    }
  }

  async function handleDownloadFolder(folder: DriveFolder): Promise<void> {
    setLoading(true);
    setError('');
    const result = await getBulkDownloadZipUrl([], [folder.path]);
    setLoading(false);
    if (result.downloadUrl) {
      openInNewTab(result.downloadUrl);
    } else {
      setError(result.error ?? 'Failed to create ZIP');
    }
  }

  async function handleBulkDownloadAsZip(): Promise<void> {
    const selection = partitionSelection(selectedItems, files, folders);
    const fileIds = selection.files.map((f) => f.fileId);
    const folderPaths = selection.folders.map((f) => f.path);
    if (fileIds.length === 0 && folderPaths.length === 0) {
      setError('No files or folders to download');
      return;
    }
    setLoading(true);
    setError('');
    const result = await getBulkDownloadZipUrl(fileIds, folderPaths);
    setLoading(false);
    if (result.downloadUrl) {
      openInNewTab(result.downloadUrl);
    } else {
      setError(result.error ?? 'Failed to create ZIP');
    }
  }

  async function handleDelete(file: DriveFile): Promise<void> {
    const confirmed = await confirm({
      title: `Delete “${file.filename}”?`,
      message: 'It will be deleted for you and for everyone it is shared with. This can’t be undone.',
      danger: true
    });
    if (!confirmed) return;
    setLoading(true);
    setError('');
    const result = await deleteFileResult(file.fileId);
    if (result.success) {
      setFiles((current) => current.filter((entry) => entry.fileId !== file.fileId));
      setSelectedItems((prev) => {
        const next = new Set(prev);
        next.delete(file.fileId);
        return next;
      });
    } else {
      setError(result.error ?? 'Delete failed');
    }
    setLoading(false);
  }

  async function handleDeleteFolder(folder: DriveFolder): Promise<void> {
    const confirmed = await confirm({
      title: `Delete folder “${folder.name}”?`,
      message: 'This can’t be undone.',
      danger: true
    });
    if (!confirmed) return;
    setLoading(true);
    setError('');

    const removeFromState = (): void => {
      setFolders((current) => current.filter((f) => f.folderId !== folder.folderId));
      setSelectedItems((prev) => {
        const next = new Set(prev);
        next.delete(folder.folderId);
        return next;
      });
    };

    // The API rejects deleting a non-empty folder with 409 "Folder is not empty".
    // Offer to cascade-delete its contents instead of dead-ending.
    const handleFailure = async (message: string): Promise<void> => {
      if (!/not empty/i.test(message)) {
        setError(message);
        return;
      }
      const deleteAll = await confirm({
        title: `“${folder.name}” is not empty`,
        message: 'Delete the folder and everything inside it? This can’t be undone.',
        confirmLabel: 'Delete everything',
        danger: true
      });
      if (!deleteAll) return;
      try {
        const result = await deleteFolder(folder.path, true);
        if (result.error) {
          setError(result.error);
        } else {
          removeFromState();
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to delete folder');
      }
    };

    try {
      const result = await deleteFolder(folder.path);
      if (result.error) {
        await handleFailure(result.error);
      } else {
        removeFromState();
      }
    } catch (err) {
      await handleFailure(err instanceof Error ? err.message : 'Failed to delete folder');
    }
    setLoading(false);
  }

  async function handleBulkDelete(): Promise<void> {
    const confirmed = await confirm({
      title: `Delete ${selectedItems.size} items?`,
      message: 'The selected files and folders will be deleted. This can’t be undone.',
      danger: true
    });
    if (!confirmed) return;
    setLoading(true);
    setError('');
    let failCount = 0;
    const selection = partitionSelection(selectedItems, files, folders);
    for (const file of selection.files) {
      const r = await deleteFileResult(file.fileId);
      if (!r.success) failCount += 1;
    }
    for (const folder of selection.folders) {
      try {
        const r = await deleteFolder(folder.path);
        if (r.error) failCount += 1;
      } catch {
        failCount += 1;
      }
    }
    const hasErrors = failCount > 0;
    if (hasErrors) {
      setError(`${failCount} item(s) failed to delete`);
    }
    setSelectedItems(new Set());
    await loadFiles(hasErrors);
    setLoading(false);
  }

  const handleDrop = useCallback(
    async (
      targetFolder: DriveFolder,
      dragData: { type: 'file' | 'folder'; id: string }
    ): Promise<void> => {
      setLoading(true);
      setError('');

      // If multiple items are selected and the dragged item is among them, move all
      const idsToMove: Array<{ type: 'file' | 'folder'; id: string; path?: string }> = [];
      if (selectedItems.has(dragData.id) && selectedItems.size > 1) {
        const selection = partitionSelection(selectedItems, files, folders);
        for (const file of selection.files) {
          idsToMove.push({ type: 'file', id: file.fileId });
        }
        for (const folder of selection.folders) {
          idsToMove.push({ type: 'folder', id: folder.folderId, path: folder.path });
        }
      } else {
        if (dragData.type === 'folder') {
          const folder = folders.find((f) => f.folderId === dragData.id);
          idsToMove.push({ type: 'folder', id: dragData.id, path: folder?.path });
        } else {
          idsToMove.push({ type: 'file', id: dragData.id });
        }
      }

      const errors: string[] = [];
      for (const item of idsToMove) {
        let result;
        if (item.type === 'file') {
          result = await moveFileResult(item.id, targetFolder.path);
        } else {
          result = await moveFolderResult(item.path ?? '', targetFolder.path);
        }
        if (!result.success) {
          errors.push(result.error ?? 'Move failed');
        }
      }

      const hasErrors = errors.length > 0;
      if (hasErrors) {
        setError(errors.join('; '));
      }

      setSelectedItems(new Set());
      await loadFiles(hasErrors);
      setLoading(false);
    },
    [selectedItems, files, folders, setLoading, setError, setSelectedItems, loadFiles]
  );

  return { handleDownload, handleDownloadFolder, handleBulkDownloadAsZip, handleDelete, handleDeleteFolder, handleBulkDelete, handleDrop };
}
