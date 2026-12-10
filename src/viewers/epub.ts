import type { Viewer } from './contract';

const CSP = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">`; // a book must not reach the internet
const STYLE = CSP + '<style>body{background:#0e1014;color:#c9ced6;font:18px/1.7 Inter,system-ui,sans-serif;max-width:70ch;margin:0 auto;padding:32px}a{color:#5b9bff}img{max-width:100%}</style>';

// shortcut: chapters render in a script-free iframe, so book images and CSS are not shown; upgrade if books need them.
export const epub: Viewer = {
  kinds: ['epub'],
  async mount(el, item) {
    const { default: JSZip } = await import('jszip');
    const zip = await JSZip.loadAsync(item.source as File);
    const read = (path: string) => {
      const f = zip.file(decodeURI(path));
      if (!f) throw new Error(`epub is missing ${path}`);
      return f.async('string');
    };
    const xml = (s: string) => new DOMParser().parseFromString(s, 'application/xml');
    const opfPath = xml(await read('META-INF/container.xml')).querySelector('rootfile')!.getAttribute('full-path')!;
    const opf = xml(await read(opfPath));
    const dir = opfPath.includes('/') ? opfPath.slice(0, opfPath.lastIndexOf('/') + 1) : '';
    const hrefs = new Map([...opf.querySelectorAll('manifest > item')].map((i) => [i.getAttribute('id')!, i.getAttribute('href')!]));
    const spine = [...opf.querySelectorAll('spine > itemref')].map((r) => new URL(hrefs.get(r.getAttribute('idref')!)!, `https://book/${dir}`).pathname.slice(1)); // resolves ../ in hrefs
    if (!spine.length) throw new Error('epub has no chapters');
    const frame = document.createElement('iframe');
    frame.setAttribute('sandbox', ''); // no scripts from the book
    frame.title = item.name;
    frame.style.cssText = 'width:100%;height:100%;border:0;background:var(--bg)';
    el.replaceChildren(frame);
    let cur = 0, seq = 0;
    const subs = new Set<() => void>();
    const show = async (i: number) => {
      const mine = ++seq; // a slower, older read must not overwrite a newer one
      cur = Math.max(0, Math.min(spine.length - 1, i));
      const html = await read(spine[cur]);
      if (mine !== seq) return;
      frame.srcdoc = STYLE + html;
      subs.forEach((f) => f());
    };
    await show(0);
    return {
      position: () => ({ index: cur, count: spine.length, label: `${cur + 1} / ${spine.length}` }),
      next: () => void show(cur + 1),
      prev: () => void show(cur - 1),
      goTo: (i) => void show(i),
      zoom() {},
      targets: () => [],
      onChange(fn) { subs.add(fn); return () => subs.delete(fn); },
      destroy: () => el.replaceChildren(),
    };
  },
};
