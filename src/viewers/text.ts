import type { Viewer } from './contract';

// Markdown shows as plain text. shortcut: no markdown rendering, upgrade if people ask for it.
export const text: Viewer = {
  kinds: ['text', 'markdown'],
  async mount(el, item) {
    const box = document.createElement('div');
    box.style.cssText = 'width:100%;height:100%;overflow:auto';
    const pre = document.createElement('pre');
    pre.style.cssText = 'margin:0 auto;padding:32px;max-width:80ch;white-space:pre-wrap;overflow-wrap:anywhere;font:16px/1.7 var(--font-ui);color:var(--text-2)';
    pre.textContent = await (item.source as File).text();
    box.append(pre);
    el.replaceChildren(box);
    const count = () => Math.max(1, Math.ceil(box.scrollHeight / box.clientHeight));
    const index = () => Math.min(count() - 1, Math.round(box.scrollTop / box.clientHeight));
    const goTo = (i: number) => { box.scrollTop = Math.max(0, Math.min(count() - 1, i)) * box.clientHeight; };
    return {
      position: () => ({ index: index(), count: count(), label: `${index() + 1} / ${count()}` }),
      next: () => goTo(index() + 1),
      prev: () => goTo(index() - 1),
      goTo,
      zoom() {},
      targets: () => [],
      onChange(fn) { box.addEventListener('scroll', fn); return () => box.removeEventListener('scroll', fn); },
      destroy: () => el.replaceChildren(),
    };
  },
};
