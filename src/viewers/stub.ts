import type { ViewerHandle } from './contract';

// shortcut: fixed 3-page stand-in until Step 4's real viewers; replace with viewerFor().mount().
export function stubHandle(count = 3): ViewerHandle {
  let index = 0;
  const subs = new Set<() => void>();
  const goTo = (i: number) => { index = Math.max(0, Math.min(count - 1, i)); subs.forEach((f) => f()); };
  return {
    position: () => ({ index, count, label: `${index + 1} / ${count}` }),
    next: () => goTo(index + 1),
    prev: () => goTo(index - 1),
    goTo,
    zoom: () => {},
    targets: () => [],
    onChange: (fn) => { subs.add(fn); return () => subs.delete(fn); },
    destroy: () => subs.clear(),
  };
}
