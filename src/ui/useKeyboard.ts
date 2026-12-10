import { useEffect } from 'react';
import type { ViewerHandle } from '../viewers/contract';

export function useKeyboard(handle: ViewerHandle | null, toggleFullscreen: () => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.repeat && (e.key === 'f' || e.key === 'F')) return;
      if (t.closest('dialog, input, textarea, select, [contenteditable]') || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'ArrowRight') handle?.next();
      else if (e.key === 'ArrowLeft') handle?.prev();
      else if (e.key === 'f' || e.key === 'F') toggleFullscreen();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handle, toggleFullscreen]);
}
