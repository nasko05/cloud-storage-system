import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../test-utils';
import { SelectionBar } from './SelectionBar';
import { getItemActions } from './itemActions';

const folder = { type: 'folder' as const, folder: { folderId: 'd1', name: 'Photos', path: '/Photos' } };

describe('SelectionBar', () => {
  it('announces the count and names each action in full', () => {
    renderWithProviders(
      <SelectionBar count={3} actions={getItemActions(null, 3)} onAction={vi.fn()} onClear={vi.fn()} />
    );
    expect(screen.getByRole('toolbar', { name: 'Selection actions' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('3 selected');
    // Short visible labels, full accessible names.
    expect(screen.getByRole('button', { name: 'Download 3 as ZIP' })).toHaveTextContent('Download');
    expect(screen.getByRole('button', { name: 'Move 3 items…' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete 3 items' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Rename' })).not.toBeInTheDocument();
  });

  it('runs the chosen action and clears', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    const onClear = vi.fn();
    renderWithProviders(
      <SelectionBar count={1} actions={getItemActions(folder, 1)} onAction={onAction} onClear={onClear} />
    );
    // "Open" is left to the card itself; the bar keeps the item actions.
    expect(screen.queryByRole('button', { name: 'Open' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Rename' }));
    expect(onAction).toHaveBeenCalledWith('rename');

    await user.click(screen.getByRole('button', { name: 'Clear selection' }));
    expect(onClear).toHaveBeenCalledTimes(1);
  });
});
