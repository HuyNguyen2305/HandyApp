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
    let scale = 1;
    return {
      position: () => ({ index: 0, count: 1, label: '1 / 1' }),
      next() {}, prev() {}, goTo() {},
      zoom(f) { scale = Math.min(8, Math.max(0.25, scale * f)); img.style.transform = `scale(${scale})`; },
      targets: () => [],
      onChange: () => () => {},
      destroy() { URL.revokeObjectURL(url); el.replaceChildren(); },
    };
  },
};
