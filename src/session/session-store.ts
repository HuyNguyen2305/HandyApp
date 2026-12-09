import { detectKind, extensionOf, type Kind } from './kinds';
import type { VideoLink } from './video-link';

export type SessionItem = { id: string; name: string; kind: Kind; source: File | VideoLink };

export type SessionStore = {
  items(): SessionItem[];
  selected(): SessionItem | null;
  add(files: File[]): Promise<number>;
  addLink(link: VideoLink): void;
  select(id: string): void;
  remove(id: string): void;
  subscribe(fn: () => void): () => void;
};

const isFolder = (f: File) => f.type === '' && f.size === 0 && extensionOf(f.name) === '';
const sameFile = (a: File, b: File) => a.name === b.name && a.size === b.size && a.lastModified === b.lastModified;

export function linkLabel(link: VideoLink): string {
  if (link.provider === 'youtube') return `YouTube: ${link.id}`;
  if (link.provider === 'vimeo') return `Vimeo: ${link.id}`;
  return link.src?.split('/').pop() || link.original;
}

export function createSessionStore(): SessionStore {
  let list: SessionItem[] = [];
  let selectedId: string | null = null;
  let seq = 0;
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((fn) => fn());
  const nextId = () => `item-${++seq}`;

  return {
    items: () => list,
    selected: () => list.find((i) => i.id === selectedId) ?? null,
    async add(files) {
      // Read the heads first so the list update below stays one synchronous step (order and dedupe stay safe).
      const heads = await Promise.all(files.map(async (f) => new Uint8Array(await f.slice(0, 512).arrayBuffer())));
      let skipped = 0;
      for (const [n, f] of files.entries()) {
        if (isFolder(f)) { skipped++; continue; }
        const existing = list.find((i) => i.source instanceof File && sameFile(i.source, f));
        if (existing) { selectedId = existing.id; continue; }
        const item: SessionItem = { id: nextId(), name: f.name, kind: detectKind(f.name, f.type, heads[n]), source: f };
        list = [...list, item];
        selectedId = item.id;
      }
      emit();
      return skipped;
    },
    addLink(link) {
      const existing = list.find((i) => !(i.source instanceof File) && (i.source as VideoLink).original === link.original);
      if (existing) { selectedId = existing.id; emit(); return; }
      const item: SessionItem = { id: nextId(), name: linkLabel(link), kind: 'video-link', source: link };
      list = [...list, item];
      selectedId = item.id;
      emit();
    },
    select(id) {
      if (list.some((i) => i.id === id)) { selectedId = id; emit(); }
    },
    remove(id) {
      const idx = list.findIndex((i) => i.id === id);
      if (idx < 0) return;
      list = list.filter((i) => i.id !== id);
      if (selectedId === id) selectedId = (list[idx] ?? list[idx - 1])?.id ?? null;
      emit();
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}
