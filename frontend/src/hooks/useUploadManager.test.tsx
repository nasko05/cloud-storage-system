import type { ChangeEvent } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { createFolder, uploadFile } from '../api';
import { useUploadManager } from './useUploadManager';

vi.mock('../api', () => ({
  createFolder: vi.fn(),
  uploadFile: vi.fn()
}));

const createFolderMock = vi.mocked(createFolder);
const uploadFileMock = vi.mocked(uploadFile);

/** A file as the folder picker hands it over: with its path inside the picked folder. */
function pickedFile(relativePath: string): File {
  const file = new File(['x'], relativePath.split('/').pop() ?? relativePath);
  Object.defineProperty(file, 'webkitRelativePath', { value: relativePath });
  return file;
}

function later<T>(value: T, ms = 20): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms));
}

function laterError(message: string, ms = 20): Promise<never> {
  return new Promise((_, reject) => setTimeout(() => reject(new Error(message)), ms));
}

async function uploadPicked(currentPath: string, paths: string[]) {
  const setError = vi.fn();
  const loadFiles = vi.fn().mockResolvedValue(undefined);
  const { result } = renderHook(() =>
    useUploadManager({ currentPath, enabled: true, setError, loadFiles })
  );
  const event = {
    target: { files: paths.map(pickedFile), value: 'picked' }
  } as unknown as ChangeEvent<HTMLInputElement>;
  await act(async () => {
    await result.current.handleUploadFiles(event);
  });
  return { setError, summary: result.current.uploadSummary };
}

const createdFolders = () => createFolderMock.mock.calls.map(([name, parent]) => [name, parent]);
const uploadDestinations = () => uploadFileMock.mock.calls.map(([file, path]) => [file.name, path]);

beforeEach(() => {
  createFolderMock.mockReset();
  uploadFileMock.mockReset();
  uploadFileMock.mockResolvedValue('file-id');
});

describe('useUploadManager folder upload', () => {
  it('creates each folder once while several files upload into it in parallel', async () => {
    createFolderMock.mockImplementation(() => later({ folderId: 'folder-id' }));

    const { setError, summary } = await uploadPicked('/', [
      'Trip/a.jpg',
      'Trip/b.jpg',
      'Trip/c.jpg',
      'Trip/Day 1/d.jpg'
    ]);

    expect(createdFolders()).toEqual([
      ['Trip', undefined],
      ['Day 1', '/Trip']
    ]);
    expect(uploadDestinations()).toEqual([
      ['a.jpg', '/Trip'],
      ['b.jpg', '/Trip'],
      ['c.jpg', '/Trip'],
      ['d.jpg', '/Trip/Day 1']
    ]);
    expect(setError).not.toHaveBeenCalledWith(expect.stringMatching(/failed/));
    expect(summary).toBe('Uploaded 4 file(s) successfully');
  });

  it('does not re-create the folder being uploaded into or its parents', async () => {
    createFolderMock.mockImplementation(() => later({ folderId: 'folder-id' }));

    await uploadPicked('/Photos/2026', ['Trip/a.jpg', 'Trip/b.jpg']);

    expect(createdFolders()).toEqual([['Trip', '/Photos/2026']]);
    expect(uploadDestinations()).toEqual([
      ['a.jpg', '/Photos/2026/Trip'],
      ['b.jpg', '/Photos/2026/Trip']
    ]);
  });

  it('treats a folder that already exists as created', async () => {
    createFolderMock.mockImplementation(() =>
      laterError('A folder with that name already exists in destination folder')
    );

    const { summary } = await uploadPicked('/', ['Trip/a.jpg', 'Trip/b.jpg']);

    expect(createFolderMock).toHaveBeenCalledTimes(1);
    expect(uploadFileMock).toHaveBeenCalledTimes(2);
    expect(summary).toBe('Uploaded 2 file(s) successfully');
  });

  it('fails the files waiting on a failed create, and a later file tries again', async () => {
    createFolderMock
      .mockImplementationOnce(() => laterError('Network down'))
      .mockImplementation(() => later({ folderId: 'folder-id' }));

    // Three workers start on the first three files and share the failing
    // create; the fourth file starts after it failed and retries.
    const { setError } = await uploadPicked('/', [
      'Trip/a.jpg',
      'Trip/b.jpg',
      'Trip/c.jpg',
      'Trip/d.jpg'
    ]);

    expect(createFolderMock).toHaveBeenCalledTimes(2);
    expect(uploadDestinations()).toEqual([['d.jpg', '/Trip']]);
    expect(setError).toHaveBeenLastCalledWith('Uploaded 1 file(s), 3 failed');
  });
});
