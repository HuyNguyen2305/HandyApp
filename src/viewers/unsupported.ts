import type { Viewer } from './contract';

export const unsupported: Viewer = {
  kinds: ['unsupported'],
  async mount(el, item) {
    el.innerHTML = '<div style="text-align:center;color:var(--muted)"><p style="font-size:20px;color:var(--text);margin:0 0 8px">Can\'t preview this file</p><p class="name" style="margin:0;font-size:15px"></p></div>';
    el.querySelector('.name')!.textContent = item.name;
    return {
      position: () => ({ index: 0, count: 1, label: '1 / 1' }),
      next() {}, prev() {}, goTo() {}, zoom() {},
      targets: () => [],
      onChange: () => () => {},
      destroy: () => el.replaceChildren(),
    };
  },
};
