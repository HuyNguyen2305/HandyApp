import { viewerFor } from '../../../src/viewers/registry';

describe('viewerFor', () => {
  it('returns the viewer registered for a kind', () => {
    for (const k of ['pdf', 'image', 'video', 'code', 'markdown', 'text', 'epub'] as const) expect(viewerFor(k).kinds).toContain(k);
  });
  it('falls back to the unsupported viewer for kinds with no viewer yet', () => {
    expect(viewerFor('video-link').kinds).toContain('unsupported');
    expect(viewerFor('unsupported').kinds).toContain('unsupported');
  });
  it('unsupported viewer mounts a card and a one-page handle', async () => {
    const el = document.createElement('div');
    const item = { id: 'i', name: 'x.bin', kind: 'unsupported' as const, source: new File([], 'x.bin') };
    const h = await viewerFor('unsupported').mount(el, item);
    expect(el.textContent).toContain('x.bin');
    expect(h.position().count).toBe(1);
    h.next(); h.prev();
    expect(h.position().index).toBe(0);
    h.destroy();
    expect(el.textContent).toBe('');
  });
});
