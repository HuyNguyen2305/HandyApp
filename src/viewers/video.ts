import type { Viewer } from './contract';

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export const video: Viewer = {
  kinds: ['video'],
  async mount(el, item) {
    const url = URL.createObjectURL(item.source as File);
    const v = document.createElement('video');
    v.controls = true;
    v.style.cssText = 'max-width:100%;max-height:100%';
    el.replaceChildren(v);
    await new Promise<void>((ok, fail) => { v.onloadedmetadata = () => ok(); v.onerror = () => fail(new Error('video failed to load')); v.src = url; })
      .catch((e) => { URL.revokeObjectURL(url); throw e; });
    const seek = (t: number) => { v.currentTime = Math.max(0, Math.min(v.duration, t)); };
    return {
      position: () => ({ index: v.currentTime, count: v.duration, label: `${clock(v.currentTime)} / ${clock(v.duration)}` }),
      next: () => seek(v.currentTime + 10),
      prev: () => seek(v.currentTime - 10),
      goTo: seek,
      pan: (dx) => seek(v.currentTime + (dx / 2) * v.duration), // a fist drag (dx 2: the hand across the whole camera frame) moves through the whole video
      zoom() {},
      volume: (d) => { v.volume = Math.min(1, Math.max(0, v.volume + d)); },
      playPause() { if (v.paused) void v.play().catch(() => {}); else v.pause(); }, // the browser may refuse to start it
      targets: () => [],
      onChange(fn) {
        v.addEventListener('timeupdate', fn); v.addEventListener('seeked', fn);
        return () => { v.removeEventListener('timeupdate', fn); v.removeEventListener('seeked', fn); };
      },
      destroy() { v.pause(); v.removeAttribute('src'); URL.revokeObjectURL(url); el.replaceChildren(); },
    };
  },
};
