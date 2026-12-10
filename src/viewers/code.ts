import type { Viewer } from './contract';
import { extensionOf } from '../session/kinds';

// shortcut: a keyword regex finds functions (any nesting, C-like and Python/Go/Ruby keywords), not a real parser; upgrade if a language needs it.
const FN = /^(?:export\s+)?(?:default\s+)?(?:const|let|var)\s+\w+\s*=\s*(?:async\s*)?(?:\([^)]*\)|\w+)\s*(?::[^=]+)?=>|^\s*(?:(?:pub(?:\([^)]*\))?|async|export|default|static|unsafe|const|extern)\s+)*(?:fn|function|def|func)\b/;

const BIG = 1_000_000; // shortcut: above ~1 MB Shiki would freeze the tab, so show plain text; upgrade with a worker if people need big files highlighted.

export const code: Viewer = {
  kinds: ['code'],
  async mount(el, item) {
    const text = await (item.source as File).text();
    const { codeToHtml } = await import('shiki');
    const render = (lang: string) => codeToHtml(text, { lang, theme: 'github-dark' });
    const big = text.length > BIG;
    const html = big ? '' : await render(extensionOf(item.name)).catch(() => render('text'));
    const box = document.createElement('div');
    box.style.cssText = 'width:100%;height:100%;overflow:auto;font:14px/1.6 var(--font-code)';
    if (big) box.append(document.createElement('pre')); else box.innerHTML = html;
    const pre = box.querySelector('pre')!;
    if (big) pre.textContent = text;
    el.replaceChildren(box);
    pre.style.cssText = 'margin:0;padding:24px;min-height:100%;width:max-content;min-width:100%';
    const lines = [...box.querySelectorAll<HTMLElement>('.line')];
    const fns = lines.filter((l) => FN.test(l.textContent ?? ''));
    let cur = 0, parked = 0;
    const subs = new Set<() => void>();
    const top = (l: HTMLElement) => l.offsetTop - pre.offsetTop - 24;
    const goTo = (i: number) => {
      if (!fns.length) return;
      cur = Math.max(0, Math.min(fns.length - 1, i));
      box.scrollTop = top(fns[cur]);
      parked = box.scrollTop; // the browser may clamp this near the end of the file
      subs.forEach((f) => f());
    };
    // Scrolling by hand moves "current" to the last function above the top edge.
    box.addEventListener('scroll', () => {
      if (!fns.length || Math.abs(box.scrollTop - parked) < 2) return;
      parked = box.scrollTop;
      cur = Math.max(0, fns.filter((l) => top(l) <= box.scrollTop + 1).length - 1);
      subs.forEach((f) => f());
    });
    return {
      position: () => fns.length
        ? { index: cur, count: fns.length, label: `fn ${cur + 1} / ${fns.length}` }
        : { index: 0, count: 1, label: '1 / 1' },
      next: () => goTo(cur + 1),
      prev: () => goTo(cur - 1),
      goTo,
      zoom() {},
      targets: () => fns.map((l, i) => ({ id: `fn-${i}`, rect: l.getBoundingClientRect(), role: 'block' as const })),
      onChange(fn) { subs.add(fn); return () => subs.delete(fn); },
      destroy: () => el.replaceChildren(),
    };
  },
};
