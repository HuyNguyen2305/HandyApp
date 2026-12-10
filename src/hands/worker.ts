// Runs inside a classic Web Worker (built to public/mediapipe/hand-worker.js by scripts/copy-mediapipe.mjs).
import { FilesetResolver, GestureRecognizer, type GestureRecognizerResult } from '@mediapipe/tasks-vision';
import { createDetector } from './detector';

const ctx = self as unknown as { postMessage(m: unknown): void; onmessage: ((e: { data: any }) => void) | null; location: Location };
let detector: ReturnType<typeof createDetector<GestureRecognizerResult>> | undefined;
const point = (p: { x: number; y: number; z: number }) => ({ x: p.x, y: p.y, z: p.z });

ctx.onmessage = async (e) => {
  try {
    if (e.data.type === 'init') {
      const fileset = await FilesetResolver.forVisionTasks(new URL('wasm', ctx.location.href).href);
      // The trained gesture model: hand landmarks plus a shape name per hand.
      const d = createDetector(async (delegate) => {
        const r = await GestureRecognizer.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: new URL('gesture_recognizer.task', ctx.location.href).href, delegate },
          runningMode: 'VIDEO',
          numHands: 2,
        });
        return { detectForVideo: (image: ImageBitmap, time: number) => r.recognizeForVideo(image, time), close: () => r.close() };
      });
      const delegate = await d.start();
      detector = d;
      ctx.postMessage({ type: 'ready', delegate });
    } else if (e.data.type === 'frame' && detector) {
      const { bitmap, time } = e.data as { bitmap: ImageBitmap; time: number };
      try {
        const r = await detector.detect(bitmap, time);
        // Label and world points are attached here, per hand, so they stay with their hand when the hand model filters and sorts.
        const hands = r.landmarks.map((lm, i) => ({
          label: r.handedness[i][0].categoryName,
          score: r.handedness[i][0].score,
          landmarks: lm.map(point),
          world: (r.worldLandmarks[i] ?? []).map(point),
          gesture: { name: r.gestures[i]?.[0]?.categoryName ?? 'None', score: r.gestures[i]?.[0]?.score ?? 0 },
        }));
        ctx.postMessage({ type: 'hands', time, delegate: detector.delegate(), hands });
      } finally { bitmap.close(); }
    }
  } catch (err) {
    ctx.postMessage({ type: 'error', message: String((err as Error)?.message ?? err) });
  }
};
