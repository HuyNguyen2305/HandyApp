// Prepares hand tracking: copies MediaPipe's WASM next to the app (no CDN) and builds the worker as a classic script.
import { cpSync, mkdirSync } from 'node:fs';
import { build } from 'vite';

mkdirSync('public/mediapipe', { recursive: true });
cpSync('node_modules/@mediapipe/tasks-vision/wasm', 'public/mediapipe/wasm', { recursive: true });

await build({
  configFile: false,
  logLevel: 'warn',
  build: {
    lib: { entry: 'src/hands/worker.ts', formats: ['iife'], name: 'HandWorker', fileName: () => 'hand-worker.js' },
    outDir: 'public/mediapipe',
    emptyOutDir: false,
    copyPublicDir: false,
  },
});
