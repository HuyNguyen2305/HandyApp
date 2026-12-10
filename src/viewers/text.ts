import type { Viewer } from './contract';
import { readText } from './read-text';

// Markdown shows as plain text. shortcut: no markdown rendering, upgrade if people ask for it.
export const text: Viewer = {
  kinds: ['text', 'markdown'],
  async mount(el, item) {
    const box = document.createElement('div');
    box.style.cssText = 'width:100%;height:100%;overflow:auto';
    const pre = document.createElement('pre');
    pre.style.cssText = 'margin:0 auto;padding:32px;max-width:80ch;white-space:pre-wrap;overflow-wrap:anywhere;font:16px/1.7 var(--font-ui);color:var(--text-2)';
    pre.textContent = await readText(item.source as File);
    box.append(pre);
    el.replaceChildren(box);
    const page = () => box.clientHeight || 1; // 0 while hidden
    const count = () => Math.max(1, Math.ceil(box.scrollHeight / page()));
    // The browser clamps scrollTop, so a short last page is detected by reaching the bottom.
    const index = () => box.scrollTop + box.clientHeight >= box.scrollHeight - 1 ? count() - 1 : Math.min(count() - 1, Math.round(box.scrollTop / page()));
    const goTo = (i: number) => { box.scrollTop = Math.max(0, Math.min(count() - 1, i)) * page(); };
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
