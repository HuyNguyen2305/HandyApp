// Runs inside a classic Web Worker (built to public/mediapipe/hand-worker.js by scripts/copy-mediapipe.mjs).
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';

const ctx = self as unknown as { postMessage(m: unknown): void; onmessage: ((e: { data: any }) => void) | null; location: Location };
let landmarker: HandLandmarker | undefined;

ctx.onmessage = async (e) => {
  try {
    if (e.data.type === 'init') {
      const fileset = await FilesetResolver.forVisionTasks(new URL('wasm', ctx.location.href).href);
      // The GPU is about 5x faster on a laptop (24 ms against 125 ms a frame, measured 2026-12-10); the CPU is the fallback.
      const open = (delegate: 'GPU' | 'CPU') => HandLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: new URL('hand_landmarker.task', ctx.location.href).href, delegate },
        runningMode: 'VIDEO',
        numHands: 2,
      });
      let delegate: 'GPU' | 'CPU' = 'GPU';
      try { landmarker = await open('GPU'); } catch { delegate = 'CPU'; landmarker = await open('CPU'); }
      ctx.postMessage({ type: 'ready', delegate });
    } else if (e.data.type === 'frame' && landmarker) {
      const { bitmap, time } = e.data as { bitmap: ImageBitmap; time: number };
      const r = landmarker.detectForVideo(bitmap, time);
      bitmap.close();
      ctx.postMessage({ type: 'hands', time, hands: r.landmarks.map((lm, i) => ({ label: r.handedness[i][0].categoryName, score: r.handedness[i][0].score, landmarks: lm.map((p) => ({ x: p.x, y: p.y, z: p.z })) })) });
    }
  } catch (err) {
    ctx.postMessage({ type: 'error', message: String((err as Error)?.message ?? err) });
  }
};
