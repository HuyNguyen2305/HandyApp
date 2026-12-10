import { createDescriber } from './describe';
import { createHandModel, reachToMinSize } from './hand-model';
import type { HandFrame, RawHand } from './types';

export type TrackerStatus = 'idle' | 'starting' | 'running' | 'denied' | 'no-camera' | 'error';

export type Tracker = {
  start(opts: { deviceId: string | null; reach: number }): Promise<void>; // a second start while starting or running does nothing
  stop(): void; // ends every track; safe to call twice
  setReach(reach: number): void;
  onFrame(fn: (f: HandFrame) => void): () => void;
  onStatus(fn: (s: TrackerStatus, detail?: string) => void): () => void;
  stream(): MediaStream | null;
  status(): TrackerStatus;
  stats(): TrackerStats; // for the camera view in Settings: is detection keeping up?
};
// cameraFps is what the camera itself sends: a webcam in a dark room slows to 7.5 to gather light, and no setting can stop it.
export type TrackerStats = { delegate: 'GPU' | 'CPU' | null; fps: number; detectMs: number; cameraFps: number };

type WorkerLike = { postMessage(m: unknown, transfer?: Transferable[]): void; terminate(): void; onmessage: ((e: { data: any }) => void) | null; onerror: ((e: { message: string }) => void) | null };
type VideoLike = { srcObject: MediaStream | null; play(): Promise<void>; requestVideoFrameCallback(cb: () => void): number; cancelVideoFrameCallback(id: number): void };
export type TrackerDeps = {
  getUserMedia(c: MediaStreamConstraints): Promise<MediaStream>;
  createWorker(): WorkerLike;
  createVideo(): VideoLike;
  grab(v: VideoLike): Promise<ImageBitmap>;
  now(): number;
};

const realDeps: TrackerDeps = {
  getUserMedia: (c) => navigator.mediaDevices.getUserMedia(c),
  // A classic worker built by scripts/copy-mediapipe.mjs; a module worker fails in Vite dev (see vault/memory.md).
  createWorker: () => new Worker(`${import.meta.env.BASE_URL}mediapipe/hand-worker.js`) as unknown as WorkerLike,
  createVideo: () => Object.assign(document.createElement('video'), { muted: true, playsInline: true }) as unknown as VideoLike,
  grab: (v) => createImageBitmap(v as unknown as HTMLVideoElement, { resizeWidth: 480 }),
  now: () => performance.now(),
};

export function createTracker(deps: TrackerDeps = realDeps): Tracker {
  let status: TrackerStatus = 'idle';
  let gen = 0; // bumped by stop(), so a start that is still waiting knows it was cancelled
  let starting: Promise<void> | null = null;
  let current: { stream: MediaStream; worker: WorkerLike; video: VideoLike | null; loopId: number } | null = null;
  let reach = 0.75, busy = false;
  let stats: TrackerStats = { delegate: null, fps: 0, detectMs: 0, cameraFps: 0 }, lastReply = 0, lastCamera = 0;
  const ease = (old: number, now: number) => (old ? old * 0.8 + now * 0.2 : now); // a running average that follows changes within a few frames
  const frameSubs = new Set<(f: HandFrame) => void>();
  const statusSubs = new Set<(s: TrackerStatus, d?: string) => void>();
  const setStatus = (s: TrackerStatus, detail?: string) => { status = s; statusSubs.forEach((f) => f(s, detail)); };

  const teardown = () => {
    if (!current) return;
    const { stream, worker, video, loopId } = current;
    current = null; busy = false;
    video?.cancelVideoFrameCallback(loopId);
    stream.getTracks().forEach((t) => t.stop());
    worker.terminate();
  };
  const fail = (detail: string) => { gen++; teardown(); setStatus('error', detail); };

  async function run(opts: { deviceId: string | null; reach: number }, my: number) {
    let stream: MediaStream;
    try {
      stream = await deps.getUserMedia({ video: { deviceId: opts.deviceId ? { exact: opts.deviceId } : undefined, width: { ideal: 640 }, height: { ideal: 480 } } });
    } catch (e) {
      if (my !== gen) return;
      const name = (e as DOMException).name;
      if (name === 'NotAllowedError' || name === 'SecurityError') setStatus('denied');
      else if (name === 'NotFoundError' || name === 'OverconstrainedError') setStatus('no-camera');
      else setStatus('error', (e as Error).message);
      return;
    }
    if (my !== gen) { stream.getTracks().forEach((t) => t.stop()); return; } // stop() came while the camera was opening
    reach = opts.reach;
    stats = { delegate: null, fps: 0, detectMs: 0, cameraFps: 0 }; lastReply = 0; lastCamera = 0;
    const model = createHandModel(), describer = createDescriber();
    const worker = deps.createWorker();
    current = { stream, worker, video: null, loopId: 0 };
    stream.getVideoTracks()[0]?.addEventListener('ended', () => { if (my === gen) fail('The camera was disconnected'); });
    const ready = new Promise<void>((ok, bad) => {
      worker.onmessage = (e) => { if (e.data.type === 'ready') { stats.delegate = e.data.delegate ?? null; ok(); } else if (e.data.type === 'error') bad(new Error(e.data.message)); };
      worker.onerror = (e) => bad(new Error(e.message));
    });
    worker.postMessage({ type: 'init' });
    try { await ready; } catch (e) { if (my === gen) fail((e as Error).message); return; }
    if (my !== gen) return;
    worker.onmessage = (e) => {
      const m = e.data;
      if (m.type === 'hands') {
        busy = false;
        if (m.delegate) stats.delegate = m.delegate; // the worker may have moved to the CPU
        const now = deps.now();
        stats.detectMs = ease(stats.detectMs, now - m.time); // m.time is when the frame was sent
        if (lastReply) stats.fps = ease(stats.fps, 1000 / Math.max(1, now - lastReply));
        lastReply = now;
        const hands = model.update(m.hands as RawHand[], m.time, reachToMinSize(reach));
        const frame = describer.describe(hands, m.time);
        frameSubs.forEach((f) => f(frame));
      } else if (m.type === 'error') fail(m.message);
    };
    worker.onerror = (e) => fail(e.message);
    const video = deps.createVideo();
    video.srcObject = stream;
    try { await video.play(); } catch (e) { if (my === gen) fail((e as Error).message); return; }
    if (my !== gen) return;
    current.video = video;
    const onFrame = async () => {
      if (my !== gen || !current) return;
      current.loopId = video.requestVideoFrameCallback(onFrame); // first, so a slow grab does not skip camera frames
      const now = deps.now(), gap = now - lastCamera;
      if (lastCamera && gap < 1000) stats.cameraFps = ease(stats.cameraFps, 1000 / Math.max(1, gap)); // a longer gap is a hidden tab, not the camera
      lastCamera = now;
      if (!document.hidden && !busy) { // one frame in flight at a time; none while the tab is hidden
        busy = true;
        try { const bitmap = await deps.grab(video); worker.postMessage({ type: 'frame', bitmap, time: deps.now() }, [bitmap]); } catch { busy = false; }
      }
    };
    current.loopId = video.requestVideoFrameCallback(onFrame);
    setStatus('running');
  }

  return {
    start(opts) {
      if (starting) return starting;
      if (status === 'running') return Promise.resolve();
      const my = ++gen;
      setStatus('starting');
      const p: Promise<void> = run(opts, my)
        .catch((e) => { if (my === gen) fail((e as Error).message); }) // anything unexpected ends in 'error', never a stuck 'starting'
        .finally(() => { if (starting === p) starting = null; });
      return starting = p;
    },
    stop() { gen++; starting = null; teardown(); if (status !== 'idle') setStatus('idle'); }, // a start() after this begins a fresh run
    setReach(r) { reach = r; },
    onFrame(fn) { frameSubs.add(fn); return () => frameSubs.delete(fn); },
    onStatus(fn) { statusSubs.add(fn); return () => statusSubs.delete(fn); },
    stream: () => current?.stream ?? null,
    status: () => status,
    stats: () => ({ ...stats }),
  };
}
