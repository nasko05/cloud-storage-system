import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

/** A minimal in-memory Web Storage. */
class MemoryStorage implements Storage {
  private items = new Map<string, string>();

  get length(): number {
    return this.items.size;
  }

  clear(): void {
    this.items.clear();
  }

  getItem(key: string): string | null {
    return this.items.has(key) ? (this.items.get(key) as string) : null;
  }

  key(index: number): string | null {
    return Array.from(this.items.keys())[index] ?? null;
  }

  removeItem(key: string): void {
    this.items.delete(key);
  }

  setItem(key: string, value: string): void {
    this.items.set(key, String(value));
  }
}

// Node 25+ ships its own global localStorage / sessionStorage. Without
// --localstorage-file they are unusable (undefined, or throw on access) and
// they shadow jsdom's, so CI on newer Node failed every test that touched
// storage. Probe each one and swap in an in-memory Storage when it doesn't work.
for (const name of ['localStorage', 'sessionStorage'] as const) {
  let usable = false;
  try {
    const storage = globalThis[name];
    storage.setItem('__probe__', '1');
    storage.removeItem('__probe__');
    usable = true;
  } catch {
    usable = false;
  }
  if (!usable) {
    const replacement = new MemoryStorage();
    Object.defineProperty(globalThis, name, { value: replacement, configurable: true, writable: true });
    if (typeof window !== 'undefined' && window !== globalThis) {
      Object.defineProperty(window, name, { value: replacement, configurable: true, writable: true });
    }
  }
}

// jsdom has no matchMedia; MUI's useMediaQuery and the colour-scheme
// provider both read it. Default to a wide, light-mode screen.
if (!window.matchMedia) {
  window.matchMedia = (query: string): MediaQueryList =>
    ({
      matches: /min-width/.test(query),
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false
    }) as MediaQueryList;
}

afterEach(() => {
  cleanup();
  localStorage.clear();
});
