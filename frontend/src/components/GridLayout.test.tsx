import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../test-utils';
import type { DriveFile, DriveFolder } from '../types/drive';
import { GridLayout, type GridLayoutProps } from './GridLayout';

const brief: DriveFile = { fileId: 'f1', filename: 'Brief.pdf', size: 2048, createdAt: '2026-11-28T10:00:00Z' };
const photos: DriveFolder = { folderId: 'd1', name: 'Photos', path: '/Photos' };

function setup(overrides: Partial<GridLayoutProps> = {}) {
  const props: GridLayoutProps = {
    files: [brief],
    folders: [photos],
    selectedItems: new Set(),
    onOpenFolder: vi.fn(),
    onPreviewFile: vi.fn(),
    onToggleSelect: vi.fn(),
    onOpenMenu: vi.fn(),
    ...overrides
  };
  renderWithProviders(<GridLayout {...props} />);
  return props;
}

describe('GridLayout', () => {
  it('labels every checkbox with the item it selects', async () => {
    const user = userEvent.setup();
    const props = setup({ selectedItems: new Set(['d1']) });
    expect(screen.getByRole('checkbox', { name: 'Select Photos' })).toBeChecked();
    const fileBox = screen.getByRole('checkbox', { name: 'Select Brief.pdf' });
    expect(fileBox).not.toBeChecked();

    await user.click(fileBox);
    expect(props.onToggleSelect).toHaveBeenCalledWith('f1');
    expect(props.onPreviewFile).not.toHaveBeenCalled();
  });

  it('previews a file from the keyboard and opens a folder on click', async () => {
    const user = userEvent.setup();
    const props = setup();
    screen.getByRole('button', { name: 'Open Brief.pdf' }).focus();
    await user.keyboard('{Enter}');
    expect(props.onPreviewFile).toHaveBeenCalledWith(brief);

    await user.click(screen.getByRole('button', { name: /^Photos/ }));
    expect(props.onOpenFolder).toHaveBeenCalledWith(photos);
  });

  it('toggles selection instead of opening on Ctrl-click', async () => {
    const user = userEvent.setup();
    const props = setup();
    await user.keyboard('{Control>}');
    await user.click(screen.getByRole('button', { name: 'Open Brief.pdf' }));
    await user.keyboard('{/Control}');
    expect(props.onToggleSelect).toHaveBeenCalledWith('f1');
    expect(props.onPreviewFile).not.toHaveBeenCalled();
  });

  it('opens the item menu from the ⋯ button, anchored to it', async () => {
    const user = userEvent.setup();
    const props = setup();
    const more = screen.getByRole('button', { name: 'More actions for Brief.pdf' });
    await user.click(more);
    expect(props.onOpenMenu).toHaveBeenCalledWith({ kind: 'element', element: more }, { type: 'file', file: brief });
  });

  it('offers Upload and New folder when the folder is empty', async () => {
    const user = userEvent.setup();
    const onUpload = vi.fn();
    const onNewFolder = vi.fn();
    setup({ files: [], folders: [], onUpload, onNewFolder });
    expect(screen.getByRole('heading', { name: 'This folder is empty' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Upload' }));
    await user.click(screen.getByRole('button', { name: 'New folder' }));
    expect(onUpload).toHaveBeenCalledTimes(1);
    expect(onNewFolder).toHaveBeenCalledTimes(1);
  });
});
