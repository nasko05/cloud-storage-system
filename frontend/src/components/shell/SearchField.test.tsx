import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../test-utils';
import type { SearchResults } from '../../types/drive';
import { SearchField } from './SearchField';

const results: SearchResults = {
  folders: [{ folderId: 'd1', name: 'Spring launch', path: '/Projects/Spring launch' }],
  files: [
    { fileId: 'f1', filename: 'Launch brief.pdf', size: 2048, createdAt: '', folderPath: '/Projects/Spring launch' }
  ],
  truncated: false
};

function setup(search = vi.fn(async () => results)) {
  const onOpenFolder = vi.fn();
  const onOpenFile = vi.fn();
  renderWithProviders(
    <SearchField onOpenFolder={onOpenFolder} onOpenFile={onOpenFile} search={search} debounceMs={0} />
  );
  return { search, onOpenFolder, onOpenFile, input: screen.getByRole('combobox', { name: 'Search files and folders' }) };
}

describe('SearchField', () => {
  it('queries once the user types and groups folders before files', async () => {
    const user = userEvent.setup();
    const { search, input } = setup();
    await user.type(input, 'lau');

    await waitFor(() => expect(search).toHaveBeenLastCalledWith('lau'));
    const listbox = await screen.findByRole('listbox');
    expect(screen.getByRole('group', { name: 'Folders' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Files' })).toBeInTheDocument();
    const options = Array.from(listbox.querySelectorAll('[role="option"]')).map((o) => o.textContent);
    expect(options[0]).toContain('Spring launch');
    expect(options[1]).toContain('Launch brief.pdf');
    expect(options[1]).toContain('in /Projects/Spring launch');
  });

  it('opens the first result on Enter and moves through results with the arrows', async () => {
    const user = userEvent.setup();
    const { onOpenFolder, onOpenFile, input } = setup();
    await user.type(input, 'spring');
    await screen.findByRole('option', { name: /^Spring launch/ });
    await user.keyboard('{Enter}');
    expect(onOpenFolder).toHaveBeenCalledWith('/Projects/Spring launch');

    await user.type(input, 'spring');
    await screen.findByRole('option', { name: /^Launch brief/ });
    await user.keyboard('{ArrowDown}{Enter}');
    expect(onOpenFile).toHaveBeenCalledWith(results.files[0]);
  });

  it('opens a file hit for preview', async () => {
    const user = userEvent.setup();
    const { onOpenFile, input } = setup();
    await user.type(input, 'brief');
    await user.click(await screen.findByRole('option', { name: /Launch brief\.pdf/ }));
    expect(onOpenFile).toHaveBeenCalledWith(results.files[0]);
  });

  it('does not search for blank input and reports failures', async () => {
    const user = userEvent.setup();
    const search = vi.fn(async (): Promise<SearchResults> => {
      throw new Error('Search is unavailable');
    });
    const { input } = setup(search);

    await user.type(input, '   ');
    expect(search).not.toHaveBeenCalled();

    await user.type(input, 'x');
    expect(await screen.findByText('Search is unavailable')).toBeInTheDocument();
  });

  it('focuses from anywhere with Ctrl+K', async () => {
    const user = userEvent.setup();
    const { input } = setup();
    expect(input).not.toHaveFocus();
    await user.keyboard('{Control>}k{/Control}');
    expect(input).toHaveFocus();
  });
});
