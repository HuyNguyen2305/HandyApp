import type { HighlighterCore } from 'shiki/core';
import type { Viewer } from './contract';
import { extensionOf } from '../session/kinds';
import { readText } from './read-text';

// shortcut: a keyword regex finds functions (any nesting, C-like and Python/Go/Ruby keywords), not a real parser; upgrade if a language needs it.
const FN = /^(?:export\s+)?(?:default\s+)?(?:const|let|var)\s+\w+\s*=\s*(?:async\s*)?(?:\([^)]*\)|\w+)\s*(?::[^=]+)?=>|^\s*(?:(?:pub(?:\([^)]*\))?|async|export|default|static|unsafe|const|extern)\s+)*(?:fn|function|def|func)\b/;

// Only the languages kinds.ts can send here are loaded, one grammar at a time.
const GRAMMAR: Record<string, () => Promise<{ default: unknown }>> = {
  c: () => import('@shikijs/langs/c'),
  cpp: () => import('@shikijs/langs/cpp'),
  csharp: () => import('@shikijs/langs/csharp'),
  css: () => import('@shikijs/langs/css'),
  dart: () => import('@shikijs/langs/dart'),
  go: () => import('@shikijs/langs/go'),
  html: () => import('@shikijs/langs/html'),
  java: () => import('@shikijs/langs/java'),
  javascript: () => import('@shikijs/langs/javascript'),
  json: () => import('@shikijs/langs/json'),
  jsx: () => import('@shikijs/langs/jsx'),
  kotlin: () => import('@shikijs/langs/kotlin'),
  lua: () => import('@shikijs/langs/lua'),
  php: () => import('@shikijs/langs/php'),
  python: () => import('@shikijs/langs/python'),
  r: () => import('@shikijs/langs/r'),
  ruby: () => import('@shikijs/langs/ruby'),
  rust: () => import('@shikijs/langs/rust'),
  scala: () => import('@shikijs/langs/scala'),
  scss: () => import('@shikijs/langs/scss'),
  shellscript: () => import('@shikijs/langs/shellscript'),
  sql: () => import('@shikijs/langs/sql'),
  svelte: () => import('@shikijs/langs/svelte'),
  swift: () => import('@shikijs/langs/swift'),
  toml: () => import('@shikijs/langs/toml'),
  tsx: () => import('@shikijs/langs/tsx'),
  typescript: () => import('@shikijs/langs/typescript'),
  vue: () => import('@shikijs/langs/vue'),
  yaml: () => import('@shikijs/langs/yaml'),
};
const LANG_OF_EXT: Record<string, string> = { rs: 'rust', ts: 'typescript', tsx: 'tsx', js: 'javascript', jsx: 'jsx', mjs: 'javascript', cjs: 'javascript', py: 'python', go: 'go', java: 'java', c: 'c', cpp: 'cpp', cc: 'cpp', h: 'cpp', hpp: 'cpp', cs: 'csharp', rb: 'ruby', php: 'php', swift: 'swift', kt: 'kotlin', sql: 'sql', sh: 'shellscript', bash: 'shellscript', json: 'json', yaml: 'yaml', yml: 'yaml', toml: 'toml', html: 'html', css: 'css', scss: 'scss', vue: 'vue', svelte: 'svelte', lua: 'lua', dart: 'dart', r: 'r', scala: 'scala' };

let highlighter: Promise<HighlighterCore> | undefined;
async function highlight(text: string, ext: string): Promise<string> {
  const lang = LANG_OF_EXT[ext];
  highlighter ??= Promise.all([import('shiki/core'), import('shiki/engine/oniguruma'), import('@shikijs/themes/github-dark')])
    .then(([core, engine, theme]) => core.createHighlighterCore({ themes: [theme.default], langs: [], engine: engine.createOnigurumaEngine(import('shiki/wasm')) }));
  const h = await highlighter;
  if (lang && !h.getLoadedLanguages().includes(lang)) await h.loadLanguage((await GRAMMAR[lang]()).default as never);
  return h.codeToHtml(text, { lang: lang ?? 'text', theme: 'github-dark' });
}

const BIG = 1_000_000; // shortcut: above ~1 MB Shiki would freeze the tab, so show plain text; upgrade with a worker if people need big files highlighted.

export const code: Viewer = {
  kinds: ['code'],
  async mount(el, item) {
    const text = await readText(item.source as File);
    const big = text.length > BIG;
    const html = big ? '' : await highlight(text, extensionOf(item.name));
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
      scroll: (dy) => box.scrollBy({ top: dy * box.clientHeight * 0.5 }),
      pan: (dx, dy) => box.scrollBy({ left: -dx * box.clientWidth, top: -dy * box.clientHeight }),
      targets: () => fns.map((l, i) => ({ id: `fn-${i}`, rect: l.getBoundingClientRect(), role: 'block' as const })),
      onChange(fn) { subs.add(fn); return () => subs.delete(fn); },
      destroy: () => el.replaceChildren(),
    };
  },
};
