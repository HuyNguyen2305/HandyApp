import { useEffect, useRef, useState } from 'react';
import type { Tracker, TrackerStats, TrackerStatus } from '../hands/tracker';
import type { FingerName, HandFrame } from '../hands/types';
import type { Profile } from '../settings/profile';

const LINKS = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]];
const W = 320, H = 240;
const MESSAGE: Partial<Record<TrackerStatus, string>> = {
  starting: 'Starting the camera…',
  denied: 'Camera access was denied. Allow it in the browser to use hand tracking.',
  'no-camera': 'No camera found.',
};

function draw(canvas: HTMLCanvasElement | null, frame: HandFrame) {
  const g = canvas?.getContext('2d');
  if (!canvas || !g) return;
  g.clearRect(0, 0, W, H);
  const css = getComputedStyle(document.documentElement);
  for (const h of frame.hands) { // landmarks are already in the mirrored view, like the preview
    g.strokeStyle = g.fillStyle = css.getPropertyValue(h.side === 'left' ? '--hand-left' : '--hand-right').trim() || '#fff';
    g.lineWidth = 2;
    g.beginPath();
    for (const [a, b] of LINKS) { g.moveTo(h.landmarks[a].x * W, h.landmarks[a].y * H); g.lineTo(h.landmarks[b].x * W, h.landmarks[b].y * H); }
    g.stroke();
    for (const p of h.landmarks) { g.beginPath(); g.arc(p.x * W, p.y * H, 3, 0, 7); g.fill(); }
  }
}

const statsLine = (s: TrackerStats) => `Camera ${Math.round(s.cameraFps)} frames/s · detection on the ${s.delegate ?? '…'}, ${Math.round(s.fps)} frames/s, ${Math.round(s.detectMs)} ms each`;
// Below this the camera has slowed itself down; a webcam does that in a dark room, and gestures get slow and hard to see.
const SLOW_CAMERA_FPS = 15;

const describe = (f: HandFrame['hands'][number]) => {
  const out = (Object.keys(f.fingers) as FingerName[]).filter((n) => f.fingers[n] === 'extended');
  return `${f.side === 'left' ? 'Left' : 'Right'} · ${out.length ? `${out.join(', ')} extended` : 'no fingers extended'} · pinch ${f.pinch.toFixed(1)}`;
};

// Opening it starts the camera; closing it stops the camera, unless gestures are on and the app is using it.
export function HandDebugView({ tracker, profile }: { tracker: Tracker; profile: Profile }) {
  const video = useRef<HTMLVideoElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  const slowRef = useRef(false);
  const [status, setStatus] = useState<TrackerStatus>(tracker.status());
  const keep = useRef(profile.gestures); // read at close time, so flipping the switch while open counts
  keep.current = profile.gestures;
  const [detail, setDetail] = useState<string>();
  const [frame, setFrame] = useState<HandFrame | null>(null);
  const reach = profile.reach[profile.view];

  // Restarts only when the camera changes; reach is passed to the running tracker by the effect below.
  useEffect(() => {
    const offStatus = tracker.onStatus((s, d) => { setStatus(s); setDetail(d); if (video.current) video.current.srcObject = s === 'running' ? tracker.stream() : null; });
    const offFrame = tracker.onFrame((f) => { setFrame(f); draw(canvas.current, f); });
    if (tracker.status() === 'running' && video.current) video.current.srcObject = tracker.stream(); // already on for gestures
    void tracker.start({ deviceId: profile.cameraId, reach });
    return () => { offStatus(); offFrame(); if (!keep.current) tracker.stop(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tracker, profile.cameraId]);
  useEffect(() => tracker.setReach(reach), [tracker, reach]);

  const running = status === 'running';
  // On below SLOW_CAMERA_FPS, off again a little above it, so a camera hovering near the line does not make the warning flicker.
  const cameraFps = tracker.stats().cameraFps;
  const slow = (slowRef.current = cameraFps > 0 && cameraFps < (slowRef.current ? SLOW_CAMERA_FPS + 3 : SLOW_CAMERA_FPS));
  const note = MESSAGE[status] ?? (status === 'error' ? `Something went wrong with the camera or tracking${detail ? `: ${detail}` : ''}.` : null);
  return (
    <div data-testid="hand-debug" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ position: 'relative', width: W, height: H, background: 'var(--bg)', borderRadius: 'var(--radius)', overflow: 'hidden', display: running ? 'block' : 'none' }}>
        <video ref={video} autoPlay muted playsInline width={W} height={H} style={{ position: 'absolute', inset: 0, transform: 'scaleX(-1)' }} />
        <canvas ref={canvas} width={W} height={H} style={{ position: 'absolute', inset: 0 }} />
      </div>
      {note && <span role="status" style={{ color: 'var(--muted)', fontSize: 'var(--fs-small)' }}>{note}</span>}
      {running && <span data-testid="hand-stats" style={{ fontSize: 'var(--fs-small)', color: 'var(--muted)' }}>{statsLine(tracker.stats())}</span>}
      {running && slow && (
        <span role="status" style={{ fontSize: 'var(--fs-small)', color: 'var(--text-2)' }}>
          The camera has slowed down, usually because the room is too dark. More light on your hands makes gestures faster and easier to see.
        </span>
      )}
      {running && (
        <div style={{ fontSize: 'var(--fs-small)', color: 'var(--text-2)', display: 'flex', flexDirection: 'column', gap: 4 }}>
          {frame?.hands.length ? frame.hands.map((h) => <span key={h.side}>{describe(h)}</span>) : <span>No hands</span>}
        </div>
      )}
      <button className="btn btn-secondary" disabled={!frame?.hands.length} onClick={() => void navigator.clipboard.writeText(JSON.stringify(frame!.hands.map(({ side, landmarks, size }) => ({ side, size, landmarks }))))}>
        Copy frame JSON
      </button>
    </div>
  );
}
