import { detectKind } from '../../../src/session/kinds';

const utf8 = new TextEncoder().encode('hello world\nsecond line');
const withNul = new Uint8Array([0x48, 0x00, 0x49, 0x00]);

describe('detectKind', () => {
  it('uses the extension first', () => {
    expect(detectKind('deck.pdf', '')).toBe('pdf');
    expect(detectKind('a.rs', '')).toBe('code');
    expect(detectKind('a.md', '')).toBe('markdown');
    expect(detectKind('photo.JPG', '')).toBe('image');
    expect(detectKind('clip.mp4', '')).toBe('video');
    expect(detectKind('book.epub', '')).toBe('epub');
  });
  it('falls back to MIME type', () => {
    expect(detectKind('noext', 'image/png')).toBe('image');
    expect(detectKind('noext', 'video/webm')).toBe('video');
  });
  it('sniffs unknown files as text or unsupported', () => {
    expect(detectKind('notes', '', utf8)).toBe('text');
    expect(detectKind('x.bin', '', withNul)).toBe('unsupported');
    expect(detectKind('x.bin', '')).toBe('unsupported');
  });
});
