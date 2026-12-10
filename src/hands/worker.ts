// Runs inside a classic Web Worker (built to public/mediapipe/hand-worker.js by scripts/copy-mediapipe.mjs).
import { FilesetResolver, HandLandmarker, type HandLandmarkerResult } from '@mediapipe/tasks-vision';
import { createDetector } from './detector';

const ctx = self as unknown as { postMessage(m: unknown): void; onmessage: ((e: { data: any }) => void) | null; location: Location };
let detector: ReturnType<typeof createDetector<HandLandmarkerResult>> | undefined;

ctx.onmessage = async (e) => {
  try {
    if (e.data.type === 'init') {
      const fileset = await FilesetResolver.forVisionTasks(new URL('wasm', ctx.location.href).href);
      const d = createDetector((delegate) => HandLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: new URL('hand_landmarker.task', ctx.location.href).href, delegate },
        runningMode: 'VIDEO',
        numHands: 2,
      }));
      const delegate = await d.start();
      detector = d;
      ctx.postMessage({ type: 'ready', delegate });
    } else if (e.data.type === 'frame' && detector) {
      const { bitmap, time } = e.data as { bitmap: ImageBitmap; time: number };
      try {
        const r = await detector.detect(bitmap, time);
        ctx.postMessage({ type: 'hands', time, delegate: detector.delegate(), hands: r.landmarks.map((lm, i) => ({ label: r.handedness[i][0].categoryName, score: r.handedness[i][0].score, landmarks: lm.map((p) => ({ x: p.x, y: p.y, z: p.z })) })) });
      } finally { bitmap.close(); }
    }
  } catch (err) {
    ctx.postMessage({ type: 'error', message: String((err as Error)?.message ?? err) });
  }
};
