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
  targets(): SnapTarget[];
  onChange(fn: () => void): () => void;
  destroy(): void;
}

export interface Viewer {
  kinds: Kind[];
  mount(el: HTMLElement, item: SessionItem): Promise<ViewerHandle>;
}
