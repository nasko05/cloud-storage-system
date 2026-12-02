import { useEffect } from 'react';

function isTextEntry(element: Element | null): boolean {
  if (!(element instanceof HTMLElement)) return false;
  if (element.isContentEditable) return true;
  if (element instanceof HTMLTextAreaElement) return true;
  if (element instanceof HTMLInputElement) {
    return !['button', 'checkbox', 'radio', 'submit', 'reset', 'file', 'range', 'color'].includes(element.type);
  }
  return false;
}

/**
 * Keeps a full-window app shell aligned with the screen on iOS (Safari and
 * every iOS browser, which all use WebKit).
 *
 * When the on-screen keyboard opens, iOS pans the page to keep the focused
 * input visible. After the keyboard closes it sometimes leaves the page
 * panned until the next touch scroll, so the header slides off the top and a
 * gap appears under the bottom bar. Once no text field is focused, this puts
 * the page back at the top if it is out of place.
 */
export function useStableViewport(enabled = true): void {
  useEffect(() => {
    if (!enabled) return undefined;
    const viewport = window.visualViewport;
    let timer: number | undefined;

    const realign = (): void => {
      // The keyboard is still up (focus moved to another field): leave it.
      if (isTextEntry(document.activeElement)) return;
      const offset = viewport ? viewport.offsetTop : 0;
      if (window.scrollY !== 0 || window.scrollX !== 0 || offset !== 0) {
        window.scrollTo(0, 0);
      }
    };

    // Give the keyboard time to start closing and focus time to settle.
    const realignSoon = (): void => {
      window.clearTimeout(timer);
      timer = window.setTimeout(realign, 120);
    };

    window.addEventListener('focusout', realignSoon);
    viewport?.addEventListener('resize', realignSoon);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('focusout', realignSoon);
      viewport?.removeEventListener('resize', realignSoon);
    };
  }, [enabled]);
}
