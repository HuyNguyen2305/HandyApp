import { createTracker, type TrackerDeps, type TrackerStatus } from '../../../src/hands/tracker';
import { openPalm } from './synthetic';

class FakeTrack {
  readyState = 'live';
  private ended: (() => void)[] = [];
  stop() { this.readyState = 'ended'; }
  addEventListener(_: string, fn: () => void) { this.ended.push(fn); }
  end() { this.readyState = 'ended'; this.ended.forEach((f) => f()); }
}
class FakeWorker {
  posted: { type: string }[] = [];
  terminated = false;
  onmessage: ((e: { data: unknown }) => void) | null = null;
  onerror: ((e: { message: string }) => void) | null = null;
  constructor(private onInit: (w: FakeWorker) => void) {}
  postMessage(m: { type: string }) { this.posted.push(m); if (m.type === 'init') queueMicrotask(() => this.onInit(this)); }
  terminate() { this.terminated = true; }
  emit(data: unknown) { this.onmessage?.({ data }); }
}

function setup(opts: { media?: () => Promise<unknown>; init?: (w: FakeWorker) => void; play?: () => Promise<void>; now?: () => number; grab?: () => Promise<ImageBitmap> } = {}) {
  const tracks: FakeTrack[] = [];
  const workers: FakeWorker[] = [];
  let frameCb: (() => void) | null = null;
  const media = vi.fn(opts.media ?? (async () => { const t = new FakeTrack(); tracks.push(t); return { getTracks: () => [t], getVideoTracks: () => [t] }; }));
  const deps = {
    getUserMedia: media,
    createWorker: () => { const w = new FakeWorker(opts.init ?? ((x) => x.emit({ type: 'ready' }))); workers.push(w); return w; },
    createVideo: () => ({ srcObject: null, videoWidth: 640, videoHeight: 480, play: opts.play ?? (async () => {}), requestVideoFrameCallback: (cb: () => void) => { frameCb = cb; return 1; }, cancelVideoFrameCallback: () => { frameCb = null; } }),
    grab: opts.grab ?? (async () => ({ close() {} }) as ImageBitmap),
    now: opts.now ?? (() => 0),
  } as unknown as TrackerDeps;
  const tracker = createTracker(deps);
  const statuses: TrackerStatus[] = [];
  tracker.onStatus((s) => statuses.push(s));
  const tick = async () => { const cb = frameCb; frameCb = null; cb?.(); await new Promise((r) => setTimeout(r, 0)); };
  return { tracker, media, tracks, workers, statuses, tick };
}
const frames = (w: FakeWorker) => w.posted.filter((m) => m.type === 'frame').length;
const opts = { deviceId: null, reach: 0.75 };

describe('tracker', () => {
  it('start twice quickly opens one stream and one worker', async () => {
    const { tracker, media, workers } = setup();
    await Promise.all([tracker.start(opts), tracker.start(opts)]);
    expect(media).toHaveBeenCalledTimes(1);
    expect(workers).toHaveLength(1);
  });
  it('status() reports where the tracker is now', async () => {
    const { tracker } = setup();
    expect(tracker.status()).toBe('idle');
    await tracker.start(opts);
    expect(tracker.status()).toBe('running');
    tracker.stop();
    expect(tracker.status()).toBe('idle');
  });
  it('stop ends every track and a later start works', async () => {
    const { tracker, tracks, workers, statuses } = setup();
    await tracker.start(opts);
    tracker.stop(); tracker.stop();
    expect(tracks.every((t) => t.readyState === 'ended')).toBe(true);
    expect(workers[0].terminated).toBe(true);
    await tracker.start(opts);
    expect(statuses.at(-1)).toBe('running');
    expect(tracks).toHaveLength(2);
  });
  it('stopping while the camera is still starting leaves no live track', async () => {
    let release!: (s: unknown) => void;
    const track = new FakeTrack();
    const { tracker } = setup({ media: () => new Promise((r) => { release = r; }) });
    const started = tracker.start(opts);
    tracker.stop();
    release({ getTracks: () => [track], getVideoTracks: () => [track] });
    await started;
    expect(track.readyState).toBe('ended');
  });
  it('permission denied sets denied and does not throw; no camera sets no-camera', async () => {
    const denied = setup({ media: async () => { throw new DOMException('no', 'NotAllowedError'); } });
    await expect(denied.tracker.start(opts)).resolves.toBeUndefined();
    expect(denied.statuses.at(-1)).toBe('denied');
    const none = setup({ media: async () => { throw new DOMException('none', 'NotFoundError'); } });
    await none.tracker.start(opts);
    expect(none.statuses.at(-1)).toBe('no-camera');
  });
  it('a worker that fails to start sets error, stops the camera and does not retry', async () => {
    const { tracker, media, workers, tracks, statuses } = setup({ init: (w) => w.emit({ type: 'error', message: 'model failed' }) });
    await tracker.start(opts);
    expect(statuses.at(-1)).toBe('error');
    expect(tracks.every((t) => t.readyState === 'ended')).toBe(true);
    expect(media).toHaveBeenCalledTimes(1);
    expect(workers).toHaveLength(1);
  });
  it('stats() says which processor runs the detection, how many frames a second it manages and how long each takes', async () => {
    let clock = 0;
    const { tracker, workers, tick } = setup({ now: () => clock, init: (w) => w.emit({ type: 'ready', delegate: 'GPU' }) });
    await tracker.start(opts);
    for (let i = 0; i < 20; i++) {
      await tick();
      const sent = (workers[0].posted.filter((m) => m.type === 'frame').at(-1) as unknown as { time: number }).time;
      clock += 20; // detection takes 20 ms
      workers[0].emit({ type: 'hands', time: sent, hands: [] });
      clock += 30; // the next camera frame comes 50 ms after the last one: 20 frames a second
    }
    const s = tracker.stats();
    expect(s.delegate).toBe('GPU');
    expect(s.detectMs).toBeCloseTo(20, 0);
    expect(s.fps).toBeCloseTo(20, 0);
  });
  it('stats() also says how many frames a second the camera itself sends (a dark room slows a webcam to 7.5)', async () => {
    let clock = 0;
    const { tracker, workers, tick } = setup({ now: () => clock });
    await tracker.start(opts);
    for (let i = 0; i < 20; i++) {
      clock += 133; // a new camera frame every 133 ms
      await tick();
      const sent = (workers[0].posted.filter((m) => m.type === 'frame').at(-1) as unknown as { time: number }).time;
      workers[0].emit({ type: 'hands', time: sent, hands: [] });
    }
    expect(tracker.stats().cameraFps).toBeCloseTo(7.5, 0);
  });
  it('stats() follows the worker when detection moves from the GPU to the CPU', async () => {
    const { tracker, workers, tick } = setup({ init: (w) => w.emit({ type: 'ready', delegate: 'GPU' }) });
    await tracker.start(opts);
    await tick();
    workers[0].emit({ type: 'hands', time: 0, delegate: 'CPU', hands: [] });
    expect(tracker.stats().delegate).toBe('CPU');
  });
  // Review 2026-12-10: the camera count only ran between grabs, so a slow grab or a hidden tab read as a dark room.
  it('counts every camera frame while a slow grab is still pending', async () => {
    let clock = 0;
    const { tracker, tick } = setup({ now: () => clock, grab: () => new Promise<ImageBitmap>(() => {}) });
    await tracker.start(opts);
    for (let i = 0; i < 20; i++) { clock += 33; await tick(); }
    expect(tracker.stats().cameraFps).toBeCloseTo(30, 0);
  });
  it('a long gap (the tab was hidden) does not pull the camera count down', async () => {
    let clock = 0;
    const { tracker, tick } = setup({ now: () => clock });
    await tracker.start(opts);
    for (let i = 0; i < 20; i++) { clock += 33; await tick(); }
    clock += 10_000; await tick();
    clock += 33; await tick();
    expect(tracker.stats().cameraFps).toBeCloseTo(30, 0);
  });
  it('sends one frame at a time and turns the worker reply into a HandFrame', async () => {
    const { tracker, workers, tick } = setup();
    const got: unknown[] = [];
    tracker.onFrame((f) => got.push(f));
    await tracker.start(opts);
    await tick(); await tick();
    expect(frames(workers[0])).toBe(1); // the second tick waits for the reply
    workers[0].emit({ type: 'hands', time: 0, hands: [{ label: 'Left', score: 0.9, landmarks: openPalm(), world: openPalm(), gesture: { name: 'Open_Palm', score: 0.9 } }] });
    expect(got).toHaveLength(1);
    expect((got[0] as { hands: { shape: string }[] }).hands.map((h) => h.shape)).toEqual(['palm']); // the shape is read on the way
    await tick();
    expect(frames(workers[0])).toBe(2);
  });
  it('pauses while the tab is hidden and resumes when it is visible', async () => {
    const { tracker, workers, tick } = setup();
    await tracker.start(opts);
    await tick();
    workers[0].emit({ type: 'hands', time: 0, hands: [] });
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    document.dispatchEvent(new Event('visibilitychange'));
    await tick();
    expect(frames(workers[0])).toBe(1);
    hidden.mockReturnValue(false);
    document.dispatchEvent(new Event('visibilitychange'));
    await tick();
    expect(frames(workers[0])).toBe(2);
    hidden.mockRestore();
    tracker.stop();
  });
  it('a camera that is unplugged sets error and stops everything', async () => {
    const { tracker, tracks, workers, statuses } = setup();
    await tracker.start(opts);
    tracks[0].end();
    expect(statuses.at(-1)).toBe('error');
    expect(workers[0].terminated).toBe(true);
  });
  it('start right after stop begins a fresh run instead of returning the cancelled one', async () => {
    const resolvers: ((s: unknown) => void)[] = [];
    const tracks: FakeTrack[] = [];
    const { tracker, media, statuses } = setup({ media: () => new Promise((r) => { resolvers.push(r); }) });
    const first = tracker.start(opts);
    tracker.stop();
    const second = tracker.start(opts);
    expect(media).toHaveBeenCalledTimes(2);
    for (const r of resolvers) { const t = new FakeTrack(); tracks.push(t); r({ getTracks: () => [t], getVideoTracks: () => [t] }); }
    await Promise.all([first, second]);
    expect(statuses.at(-1)).toBe('running');
    expect(tracks[0].readyState).toBe('ended');
    expect(tracks[1].readyState).toBe('live');
  });
  it('a video that cannot play sets error, stops the camera and the worker, and start still resolves', async () => {
    const { tracker, tracks, workers, statuses } = setup({ play: async () => { throw new Error('interrupted'); } });
    await expect(tracker.start(opts)).resolves.toBeUndefined();
    expect(statuses.at(-1)).toBe('error');
    expect(tracks.every((t) => t.readyState === 'ended')).toBe(true);
    expect(workers[0].terminated).toBe(true);
  });
});
