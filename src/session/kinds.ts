export type Kind = 'pdf' | 'image' | 'video' | 'video-link' | 'code' | 'markdown' | 'text' | 'epub' | 'unsupported';

const CODE = 'rs ts tsx js jsx mjs cjs py go java c cpp cc h hpp cs rb php swift kt sql sh bash json yaml yml toml html css scss vue svelte lua dart r scala'.split(' ');
const BY_EXT: Record<string, Kind> = {
  pdf: 'pdf', epub: 'epub',
  md: 'markdown', markdown: 'markdown',
  txt: 'text', log: 'text', csv: 'text',
  png: 'image', jpg: 'image', jpeg: 'image', gif: 'image', webp: 'image', avif: 'image', svg: 'image', bmp: 'image',
  mp4: 'video', webm: 'video', mov: 'video', m4v: 'video', ogv: 'video',
};
for (const ext of CODE) BY_EXT[ext] = 'code';

export function extensionOf(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : '';
}

export function looksLikeText(head: Uint8Array): boolean {
  if (head.includes(0)) return false;
  try {
    new TextDecoder('utf-8', { fatal: true }).decode(head);
    return true;
  } catch {
    return false;
  }
}

export function detectKind(name: string, mime: string, head?: Uint8Array): Kind {
  const byExt = BY_EXT[extensionOf(name)];
  if (byExt) return byExt;
  if (mime === 'application/pdf') return 'pdf';
  if (mime.startsWith('image/')) return 'image';
  if (mime.startsWith('video/')) return 'video';
  if (mime.startsWith('text/')) return 'text';
  if (head && head.length > 0 && looksLikeText(head)) return 'text';
  return 'unsupported';
}
