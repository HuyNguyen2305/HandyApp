import type { Viewer } from './contract';

export const image: Viewer = {
  kinds: ['image'],
  async mount(el, item) {
    const url = URL.createObjectURL(item.source as File);
    const img = document.createElement('img');
    img.alt = item.name;
    img.style.cssText = 'max-width:100%;max-height:100%;object-fit:contain';
    el.replaceChildren(img);
    await new Promise<void>((ok, fail) => { img.onload = () => ok(); img.onerror = () => fail(new Error('image failed to load')); img.src = url; })
      .catch((e) => { URL.revokeObjectURL(url); throw e; });
    let scale = 1, fit: { w: number; h: number } | null = null;
    return {
      position: () => ({ index: 0, count: 1, label: '1 / 1' }),
      next() {}, prev() {}, goTo() {},
      zoom(f) {
        fit ??= { w: img.width, h: img.height }; // the size it was fitted to at first
        scale = Math.min(8, Math.max(0.25, scale * f));
        img.style.cssText = `width:${fit.w * scale}px;height:${fit.h * scale}px;max-width:none;max-height:none`;
      },
      scroll: (dy) => el.scrollBy({ top: dy * el.clientHeight * 0.5 }),
      pan: (dx, dy) => el.scrollBy({ left: -dx * el.clientWidth, top: -dy * el.clientHeight }),
      targets: () => [],
      onChange: () => () => {},
      destroy() { URL.revokeObjectURL(url); el.replaceChildren(); },
    };
  },
};
