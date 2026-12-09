import { createSessionStore } from '../../../src/session/session-store';

const file = (name: string, size = 10, lastModified = 1) =>
  new File([new Uint8Array(size)], name, { lastModified, type: name.endsWith('.pdf') ? 'application/pdf' : '' });

describe('session store', () => {
  it('adds files in order and selects the last one added', async () => {
    const s = createSessionStore();
    await s.add([file('a.pdf'), file('b.png')]);
    expect(s.items().map((i) => i.name)).toEqual(['a.pdf', 'b.png']);
    expect(s.selected()?.name).toBe('b.png');
    expect(s.items()[1].kind).toBe('image');
  });
  it('selects the existing entry when the same file is opened again', async () => {
    const s = createSessionStore();
    const a = file('a.pdf');
    await s.add([a, file('b.png')]);
    await s.add([file('a.pdf')]);
    expect(s.items()).toHaveLength(2);
    expect(s.selected()?.name).toBe('a.pdf');
  });
  it('selects the next item when the selected middle item is removed', async () => {
    const s = createSessionStore();
    await s.add([file('a.pdf'), file('b.png'), file('c.mp4')]);
    const b = s.items()[1];
    s.select(b.id);
    s.remove(b.id);
    expect(s.selected()?.name).toBe('c.mp4');
  });
  it('selects the previous item when the selected last item is removed', async () => {
    const s = createSessionStore();
    await s.add([file('a.pdf'), file('b.png')]);
    s.remove(s.items()[1].id);
    expect(s.selected()?.name).toBe('a.pdf');
  });
  it('has nothing selected after removing the only item', async () => {
    const s = createSessionStore();
    await s.add([file('a.pdf')]);
    s.remove(s.items()[0].id);
    expect(s.selected()).toBeNull();
  });
  it('skips folder entries and reports how many were skipped', async () => {
    const s = createSessionStore();
    const folder = new File([], 'Photos', { type: '' });
    const skipped = await s.add([folder, file('a.pdf')]);
    expect(s.items().map((i) => i.name)).toEqual(['a.pdf']);
    expect(skipped).toBe(1);
  });
  it('adds video links and notifies subscribers', async () => {
    const s = createSessionStore();
    const fn = vi.fn();
    s.subscribe(fn);
    s.addLink({ provider: 'youtube', id: 'abc123XYZ_-', original: 'https://youtu.be/abc123XYZ_-' });
    expect(s.selected()?.kind).toBe('video-link');
    expect(fn).toHaveBeenCalled();
  });
  it('sniffs an unknown file: UTF-8 text is text, NUL bytes are unsupported', async () => {
    const s = createSessionStore();
    await s.add([
      new File(['hello world'], 'Makefile', { lastModified: 1 }),
      new File([new Uint8Array([1, 0, 2, 0])], 'blob', { lastModified: 2 }),
    ]);
    expect(s.items().map((i) => i.kind)).toEqual(['text', 'unsupported']);
  });
});
