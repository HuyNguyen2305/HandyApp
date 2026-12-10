import type { Side } from '../gestures/types';

export type Aim = { pointer: { x: number; y: number; hand: Side } | null; highlight: DOMRect | null };

// Where the hand points now. The overlay subscribes to it, so a moving finger redraws the overlay and not the whole app.
export function createAim() {
  let value: Aim = { pointer: null, highlight: null };
  const subs = new Set<() => void>();
  return {
    get: () => value,
    set(pointer: Aim['pointer'], highlight: Aim['highlight']) { value = { pointer, highlight }; subs.forEach((f) => f()); },
    subscribe(f: () => void) { subs.add(f); return () => subs.delete(f); },
  };
}
