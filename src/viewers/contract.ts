import type { Kind } from '../session/kinds';
import type { SessionItem } from '../session/session-store';

export type Position = { index: number; count: number; label: string };
export type SnapTarget = { id: string; rect: DOMRect; role: 'page' | 'link' | 'control' | 'block' };

export interface ViewerHandle {
  position(): Position;
  next(): void;
  prev(): void;
  goTo(index: number): void;
  zoom(factor: number): void;
  // Optional: a viewer that cannot do one of these leaves it out, and the gesture does nothing there.
  scroll?(dy: number): void; // dy of 1 = half a screen down, -1 = half a screen up
  pan?(dx: number, dy: number): void; // the content follows the hand: dx, dy are its movement as a fraction of the view
  volume?(delta: number): void;
  playPause?(): void;
  targets(): SnapTarget[];
  onChange(fn: () => void): () => void;
  destroy(): void;
}

export interface Viewer {
  kinds: Kind[];
  mount(el: HTMLElement, item: SessionItem): Promise<ViewerHandle>;
}
