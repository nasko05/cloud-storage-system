import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { useStableViewport } from './useStableViewport';

function Shell({ enabled = true }: { enabled?: boolean }): React.ReactElement {
  useStableViewport(enabled);
  return (
    <>
      <input aria-label="Search" />
      <input aria-label="Name" />
      <button type="button">Done</button>
    </>
  );
}

let scrollTo: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.useFakeTimers();
  scrollTo = vi.fn();
  vi.stubGlobal('scrollTo', scrollTo);
  // As iOS leaves it after the keyboard closes: panned down.
  Object.defineProperty(window, 'scrollY', { value: 80, configurable: true });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  Object.defineProperty(window, 'scrollY', { value: 0, configurable: true });
});

describe('useStableViewport', () => {
  it('puts the page back at the top once the text field loses focus', () => {
    render(<Shell />);
    act(() => screen.getByRole('textbox', { name: 'Search' }).focus());
    act(() => screen.getByRole('button', { name: 'Done' }).focus());
    act(() => vi.advanceTimersByTime(200));
    expect(scrollTo).toHaveBeenCalledWith(0, 0);
  });

  it('leaves the page alone while focus moves to another field (keyboard still up)', () => {
    render(<Shell />);
    act(() => screen.getByRole('textbox', { name: 'Search' }).focus());
    act(() => screen.getByRole('textbox', { name: 'Name' }).focus());
    act(() => vi.advanceTimersByTime(200));
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('does nothing when the page is already in place', () => {
    Object.defineProperty(window, 'scrollY', { value: 0, configurable: true });
    render(<Shell />);
    act(() => screen.getByRole('textbox', { name: 'Search' }).focus());
    act(() => screen.getByRole('button', { name: 'Done' }).focus());
    act(() => vi.advanceTimersByTime(200));
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('is off when disabled (signed-out pages scroll normally)', () => {
    render(<Shell enabled={false} />);
    act(() => screen.getByRole('textbox', { name: 'Search' }).focus());
    act(() => screen.getByRole('button', { name: 'Done' }).focus());
    act(() => vi.advanceTimersByTime(200));
    expect(scrollTo).not.toHaveBeenCalled();
  });
});
