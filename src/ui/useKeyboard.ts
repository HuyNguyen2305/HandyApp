import { useEffect } from 'react';
import type { ViewerHandle } from '../viewers/contract';

export function useKeyboard(handle: ViewerHandle | null, toggleFullscreen: () => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.matches('input, textarea, select, [contenteditable]') || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') handle?.next();
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') handle?.prev();
      else if (e.key === 'f' || e.key === 'F') toggleFullscreen();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handle, toggleFullscreen]);
}
