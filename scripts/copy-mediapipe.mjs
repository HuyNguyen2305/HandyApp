// Copies MediaPipe's WASM files next to the app, so tracking never loads code from a CDN.
import { cpSync, mkdirSync } from 'node:fs';

mkdirSync('public/mediapipe', { recursive: true });
cpSync('node_modules/@mediapipe/tasks-vision/wasm', 'public/mediapipe/wasm', { recursive: true });
