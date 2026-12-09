import { image } from '../../../src/viewers/image';

describe('image viewer', () => {
  it('zooms and revokes its object URL on destroy', async () => {
    const revoke = vi.fn();
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = revoke;
    const el = document.createElement('div');
    const p = image.mount(el, { id: 'i', name: 'a.png', kind: 'image', source: new File([], 'a.png') });
    el.querySelector('img')!.dispatchEvent(new Event('load'));
    const h = await p;
    h.zoom(2);
    expect(el.querySelector('img')!.style.transform).toBe('scale(2)');
    h.destroy();
    expect(revoke).toHaveBeenCalledWith('blob:x');
  });
});
