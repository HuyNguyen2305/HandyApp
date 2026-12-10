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
    let canvas = document.createElement('canvas');
    el.replaceChildren(canvas);
    const subs = new Set<() => void>();
    let index = 0, zoom = 1, task: RenderTask | null = null, dead = false, token = 0;
    let drawn = { zoom: 1, w: 0, h: 0 }, sharp: ReturnType<typeof setTimeout> | undefined; // the zoom and CSS size the page on screen was drawn at

    const render = async () => {
      task?.cancel();
      const mine = ++token;
      const page = await doc.getPage(index + 1);
      if (dead || mine !== token) return; // a newer render took over
      const base = page.getViewport({ scale: 1 });
      const fit = Math.min(el.clientWidth / base.width, el.clientHeight / base.height) || 1;
      const at = zoom, vp = page.getViewport({ scale: fit * at * devicePixelRatio });
      // Drawn off screen and swapped in when done, so the page on screen never goes blank while a new one is drawn.
      const next = document.createElement('canvas');
      next.width = vp.width; next.height = vp.height;
      const w = vp.width / devicePixelRatio, h = vp.height / devicePixelRatio;
      next.style.width = `${w}px`; next.style.height = `${h}px`;
      task = page.render({ canvas: next, viewport: vp });
      try { await task.promise; } catch { return; } // cancelled: paging or zooming fast, a newer render took over
      if (dead || mine !== token) return;
      canvas.replaceWith(next); canvas = next;
      drawn = { zoom: at, w, h };
      if (at !== zoom) stretch(); // zoomed again while drawing
    };
    // Shows a zoom at once by stretching the page on screen; it is drawn sharp once the zoom stops. Hand zoom sends ~30 small steps a second.
    const stretch = () => {
      if (!drawn.w) return; // nothing drawn yet
      canvas.style.width = `${(drawn.w * zoom) / drawn.zoom}px`; canvas.style.height = `${(drawn.h * zoom) / drawn.zoom}px`;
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
      zoom(f) {
        zoom = Math.min(5, Math.max(0.25, zoom * f));
        stretch();
        clearTimeout(sharp); sharp = setTimeout(() => void render(), 150);
      },
      scroll: (dy) => el.scrollBy({ top: dy * el.clientHeight * 0.5 }),
      pan: (dx, dy) => el.scrollBy({ left: -dx * el.clientWidth, top: -dy * el.clientHeight }),
      targets: () => [],
      onChange: (fn) => { subs.add(fn); return () => subs.delete(fn); },
      destroy() { dead = true; clearTimeout(sharp); resize.disconnect(); task?.cancel(); void loading.destroy(); subs.clear(); el.replaceChildren(); },
    };
  },
};
