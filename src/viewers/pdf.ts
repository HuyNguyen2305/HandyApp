import { getDocument, GlobalWorkerOptions, type RenderTask } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { Viewer } from './contract';

GlobalWorkerOptions.workerSrc = workerUrl;

// Only the current page is ever rendered, so a 300-page file opens as fast as a 3-page one.
export const pdf: Viewer = {
  kinds: ['pdf'],
  async mount(el, item) {
    const loading = getDocument({ data: new Uint8Array(await (item.source as File).arrayBuffer()) });
    const doc = await loading.promise;
    const canvas = document.createElement('canvas');
        el.replaceChildren(canvas);
    const subs = new Set<() => void>();
    let index = 0, zoom = 1, task: RenderTask | null = null, dead = false, token = 0;

    const render = async () => {
      task?.cancel();
      const mine = ++token;
      const page = await doc.getPage(index + 1);
      if (dead || mine !== token) return; // a newer render took over
      const base = page.getViewport({ scale: 1 });
      const fit = Math.min(el.clientWidth / base.width, el.clientHeight / base.height) || 1;
      const vp = page.getViewport({ scale: fit * zoom * devicePixelRatio });
      canvas.width = vp.width; canvas.height = vp.height;
      canvas.style.width = `${vp.width / devicePixelRatio}px`; canvas.style.height = `${vp.height / devicePixelRatio}px`;
      task = page.render({ canvas, viewport: vp });
      await task.promise.catch(() => {}); // a cancelled render is expected when paging fast
    };
    const goTo = (i: number) => {
      const n = Math.max(0, Math.min(doc.numPages - 1, i));
      if (n !== index) { index = n; void render(); }
      subs.forEach((f) => f());
    };
    await render();
    const resize = new ResizeObserver(() => void render()); // refit on full screen, sidebar toggle, window resize
    resize.observe(el);
    return {
      position: () => ({ index, count: doc.numPages, label: `${index + 1} / ${doc.numPages}` }),
      next: () => goTo(index + 1),
      prev: () => goTo(index - 1),
      goTo,
      zoom(f) { zoom = Math.min(5, Math.max(0.25, zoom * f)); void render(); },
      scroll: (dy) => el.scrollBy({ top: dy * el.clientHeight * 0.5 }),
      pan: (dx, dy) => el.scrollBy({ left: -dx * el.clientWidth, top: -dy * el.clientHeight }),
      targets: () => [],
      onChange: (fn) => { subs.add(fn); return () => subs.delete(fn); },
      destroy() { dead = true; resize.disconnect(); task?.cancel(); void loading.destroy(); subs.clear(); el.replaceChildren(); },
    };
  },
};
