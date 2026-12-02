import React from 'react';
import { describe, expect, it } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../test-utils';
import { COLOR_MODE_STORAGE_KEY } from '../../theme';
import { ColorModeToggle } from './ColorModeToggle';

describe('ColorModeToggle', () => {
  it('switches to dark, applies it to <html>, remembers it and marks the choice', async () => {
    const user = userEvent.setup();
    renderWithProviders(<ColorModeToggle />);

    await user.click(await screen.findByRole('button', { name: 'Appearance: Light' }));
    await user.click(screen.getByRole('menuitemradio', { name: 'Dark' }));

    await waitFor(() => expect(document.documentElement).toHaveAttribute('data-color-scheme', 'dark'));
    expect(localStorage.getItem(COLOR_MODE_STORAGE_KEY)).toBe('dark');

    await user.click(screen.getByRole('button', { name: 'Appearance: Dark' }));
    expect(screen.getByRole('menuitemradio', { name: 'Dark' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('menuitemradio', { name: 'Light' })).toHaveAttribute('aria-checked', 'false');
  });
});
