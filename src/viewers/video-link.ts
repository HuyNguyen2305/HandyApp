import type { Viewer } from './contract';
import type { VideoLink } from '../session/video-link';

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

type Player = { time(): number; duration(): number; seek(t: number): void; playPause(): void; volume(delta: number): void; listen(fn: () => void): () => void; destroy(): void };

let ytApi: Promise<void> | undefined;
const loadYouTube = () => ytApi ??= new Promise<void>((ok, fail) => {
  const w = window as any;
  if (w.YT?.Player) return ok();
  w.onYouTubeIframeAPIReady = () => ok();
  const s = document.createElement('script');
  s.src = 'https://www.youtube.com/iframe_api';
  s.onerror = () => { ytApi = undefined; fail(new Error('YouTube player failed to load')); };
  document.head.append(s);
});

async function youtube(box: HTMLElement, link: VideoLink, blocked: () => void): Promise<Player> {
  await loadYouTube();
  const target = document.createElement('div');
  box.append(target);
  const subs = new Set<() => void>();
  let yt: any;
  let dead = false;
  const stop = () => { try { yt?.destroy?.(); } catch { /* player already gone */ } };
  await new Promise<void>((ok, fail) => {
    const timer = setTimeout(() => { stop(); fail(new Error('YouTube player did not start')); }, 10_000);
    const done = () => { clearTimeout(timer); ok(); };
    yt = new (window as any).YT.Player(target, {
      width: '100%', height: '100%', videoId: link.id,
      playerVars: { start: link.startSeconds ?? 0, rel: 0 },
      events: {
        onReady: done,
        onError: (e: { data: number }) => {
          if (e.data === 101 || e.data === 150) { stop(); dead = true; blocked(); done(); } // embedding is disabled: offer the site
          else { clearTimeout(timer); stop(); fail(new Error(`YouTube error ${e.data}`)); } // deleted, private or invalid
        },
        onStateChange: () => subs.forEach((f) => f()),
      },
    });
  });
  if (dead) return { time: () => 0, duration: () => 0, seek() {}, playPause() {}, volume() {}, listen: () => () => {}, destroy() {} };
  let seen = '';
  const poll = setInterval(() => { // tell the page only when the clock or length changed, not every tick
    const now = `${Math.floor(yt.getCurrentTime?.() ?? 0)}/${Math.floor(yt.getDuration?.() ?? 0)}`;
    if (now !== seen) { seen = now; subs.forEach((f) => f()); }
  }, 500);
  return {
    time: () => yt.getCurrentTime?.() ?? 0,
    duration: () => yt.getDuration?.() ?? 0,
    seek: (t) => yt.seekTo(t, true),
    volume: (d) => yt.setVolume?.(Math.min(100, Math.max(0, (yt.getVolume?.() ?? 100) + d * 100))), // YouTube volume is 0..100
    playPause: () => ([1, 3].includes(yt.getPlayerState?.()) ? yt.pauseVideo?.() : yt.playVideo?.()), // 1 = playing, 3 = buffering while playing
    listen: (fn) => { subs.add(fn); return () => subs.delete(fn); },
    destroy() { clearInterval(poll); stop(); },
  };
}

async function vimeo(box: HTMLElement, link: VideoLink): Promise<Player> {
  const { default: VimeoPlayer } = await import('@vimeo/player');
  const p = new VimeoPlayer(box, { id: Number(link.id), responsive: true });
  let t = 0, d = 0;
  const subs = new Set<() => void>();
  p.on('timeupdate', (e) => { t = e.seconds; d = e.duration; subs.forEach((f) => f()); });
  try { d = await p.getDuration(); } catch (e) { void p.destroy(); throw e; } // private or deleted video
  return {
    time: () => t, duration: () => d,
    seek: (s) => void p.setCurrentTime(s),
    volume: (d) => void p.getVolume().then((x) => p.setVolume(Math.min(1, Math.max(0, x + d)))).catch(() => {}),
    playPause: () => void p.getPaused().then((paused) => (paused ? p.play() : p.pause())).catch(() => {}),
    listen: (fn) => { subs.add(fn); return () => subs.delete(fn); },
    destroy: () => void p.destroy(),
  };
}

async function direct(box: HTMLElement, link: VideoLink): Promise<Player> {
  const v = document.createElement('video');
  v.controls = true;
  v.style.cssText = 'max-width:100%;max-height:100%';
  box.append(v);
  await new Promise<void>((ok, fail) => { v.onloadedmetadata = () => ok(); v.onerror = () => fail(new Error('video failed to load')); v.src = link.src!; });
  return {
    time: () => v.currentTime, duration: () => v.duration,
    seek: (s) => { v.currentTime = s; },
    playPause() { if (v.paused) void v.play().catch(() => {}); else v.pause(); },
    volume: (d) => { v.volume = Math.min(1, Math.max(0, v.volume + d)); },
    listen(fn) { v.addEventListener('timeupdate', fn); return () => v.removeEventListener('timeupdate', fn); },
    destroy() { v.pause(); v.removeAttribute('src'); },
  };
}

export const videoLink: Viewer = {
  kinds: ['video-link'],
  async mount(el, item) {
    const link = item.source as VideoLink;
    const box = document.createElement('div');
    box.style.cssText = 'width:100%;height:100%;display:flex;align-items:center;justify-content:center';
    el.replaceChildren(box);
    const blocked = () => {
      box.innerHTML = '<div style="text-align:center"><p style="font-size:20px;margin:0 0 16px">This video can\'t be played outside its site</p><a class="btn btn-secondary" style="display:inline-flex;align-items:center;text-decoration:none" target="_blank" rel="noopener noreferrer">Open on YouTube</a></div>';
      box.querySelector('a')!.href = link.original.startsWith('http') ? link.original : `https://${link.original}`;
    };
    const player = await (link.provider === 'youtube' ? youtube(box, link, blocked) : link.provider === 'vimeo' ? vimeo(box, link) : direct(box, link));
    const seek = (t: number) => player.seek(Math.max(0, Math.min(player.duration() || t, t)));
    return {
      position: () => ({ index: player.time(), count: player.duration(), label: `${clock(player.time())} / ${clock(player.duration())}` }),
      next: () => seek(player.time() + 10),
      prev: () => seek(player.time() - 10),
      goTo: seek,
      pan: (dx) => seek(player.time() + (dx / 2) * player.duration()), // as in video.ts
      zoom() {},
      playPause: player.playPause,
      volume: player.volume,
      targets: () => [],
      onChange: player.listen,
      destroy() { player.destroy(); el.replaceChildren(); },
    };
  },
};
