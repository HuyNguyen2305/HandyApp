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
    const img = el.querySelector('img')!;
    Object.defineProperty(img, 'width', { value: 100 });
    Object.defineProperty(img, 'height', { value: 50 });
    h.zoom(2); // real size, not a transform, so the scroll area grows with it
    expect([img.style.width, img.style.height]).toEqual(['200px', '100px']);
    h.destroy();
    expect(revoke).toHaveBeenCalledWith('blob:x');
  });
});
