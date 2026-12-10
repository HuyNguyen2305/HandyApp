# Hand tracking foundation (Phase 2, steps 1-3): design

Status: written for approval, 2026-12-10. Nothing is built yet.

## Intent and why

Hand Remote is for presenting files from a laptop. The user wants to control the open file with a hand in front of the webcam, instead of a clicker or the arrow keys. Phase 2 is built in five steps, in this order, chosen by the user:

1. Find the hands in the camera frame.
2. Say which hand it is: left, right or both.
3. Say what the hands are doing: which fingers, and which action or whole-hand pose.
4. The user lists the gestures they want as app functions (not part of this design).
5. Connect the gestures to the app (not part of this design).

This design covers steps 1-3 only: a **foundation that sees and describes hands**. It touches no viewer. Success means a person can open a live debug view and see their hands found, labelled and described correctly.

## Goals

- Find up to two hands anywhere in the frame of a laptop webcam, palm or back of the hand toward the camera.
- Label each hand left or right correctly, for the mirrored view people expect.
- Describe each hand per frame: finger by finger (extended or curled), how closed a pinch is, how fast and in which direction the hand moves, and the distance between two hands.
- A per-mode range setting (Desktop and Projector) that ignores hands that look too small, meaning too far away.
- A live debug view in Settings that draws the hand skeleton and the description. It is also the way the user judges steps 1-3.
- Tracking runs off the main thread, so the page stays smooth.

## Non-goals

- Any gesture named for the app ("swipe = next page"). That is step 4 and 5.
- `pan` and scroll on `ViewerHandle`, snap targets and highlights, the rules table. These are step 5 and later.
- Edge-on hands, gloves, several people, tracking outside a laptop webcam setup.
- Recording, uploading or saving any camera frame or hand data. Video stays in the page and in the worker, in memory.
- Rust or WASM of our own. MediaPipe's own WASM is used as it ships.

## Anti-goals (a failure even if it technically works)

- A page that stutters while zooming or scrolling because tracking runs on the main thread.
- Left and right swapped in the mirrored view.
- Camera frames or hand data leaving the computer, or model files fetched from a CDN at run time.
- A guard against accidental triggers that the user said they do not want (no "engage" gesture). Range is the only filter.

## Constraints

- Static site, no backend. Models and WASM are served from the app's own `dist/`.
- The camera needs `https` or `localhost`.
- The Content-Security-Policy in `vite.config.ts` already allows `worker-src 'self' blob:` and `'wasm-unsafe-eval'`. It may need the model file types and `Permissions-Policy: camera=(self)`.
- Plain-TypeScript modules with no React inside; UI in `src/ui/`. Tokens for colours; 44 px labelled controls.
- Tests: logic in Vitest, real camera and worker behaviour in Playwright.

## Approaches considered

Decision 1, where tracking runs:
- **A. Main thread.** Simplest, but each frame's analysis (about 10-30 ms) shares the thread that draws the page, so zoom and scroll could stutter.
- **B. Web Worker. Chosen.** Smooth page. More setup, and MediaPipe's browser library has had trouble in some worker setups, so a throwaway test comes first. If it fails, fall back to A behind the same interface.
- **C. Another library (TensorFlow.js hand models).** Older, weaker at telling left from right. Dropped.

Decision 2, how to describe what the hand is doing:
- **X. MediaPipe's built-in Gesture Recognizer.** Only about seven fixed gestures. Too limited for "which fingers, which action". Dropped.
- **Y. Own rules on the 21 hand points. Chosen.** Handles any gesture listed in step 4 and is easy to test with recorded data.

Engine language: **TypeScript** (the user does not have Rust, and Rust would not make this faster: MediaPipe does the heavy work, and the rules are tiny). The engine sits behind one interface, so Rust can replace it later.

## Design

```
camera (getUserMedia, mirrored preview)
  -> Tracker (main thread): sends each frame as an ImageBitmap
       -> Worker: MediaPipe HandLandmarker (VIDEO mode, 2 hands)
       <- raw hands: label, score, 21 landmarks
  -> Hand model: mirror fix, range filter, per-hand smoothing
  -> Describer: per-finger state, pinch, motion, two-hand distance
  -> HandState stream (consumed by the debug view now, by the rules table in step 5)
```

Files (new):
```
src/hands/types.ts        Hand, HandFrame, HandState, FingerName
src/hands/tracker.ts      camera + worker lifecycle, onFrame(), start(deviceId), stop()
src/hands/worker.ts       MediaPipe HandLandmarker inside a Web Worker
src/hands/hand-model.ts   mirror fix, range filter, smoothing (pure, no DOM)
src/hands/describe.ts     finger states, pinch, velocity, two-hand distance (pure, no DOM)
src/ui/HandDebugView.tsx  camera + skeleton overlay + the text description
public/mediapipe/         hand_landmarker.task and the vision WASM files, served locally
tests/unit/hands/         recorded landmark fixtures -> expected description
tests/fixtures/hands/     recorded landmark JSON; a short fake-camera video for e2e
```

Core types (shape, the builder may refine):
```ts
type Landmark = { x: number; y: number; z: number };          // 0..1 in the frame
type Hand = { side: 'left' | 'right'; score: number; landmarks: Landmark[]; size: number };
//   size = palm width as a fraction of the frame width; the range filter compares it
type FingerName = 'thumb' | 'index' | 'middle' | 'ring' | 'pinky';
type HandState = Hand & {
  fingers: Record<FingerName, 'extended' | 'curled'>;
  pinch: number;                  // 0 = thumb and index touching, 1 = wide open
  velocity: { x: number; y: number };   // per second, in frame widths
};
type HandFrame = { time: number; hands: HandState[]; twoHandDistance: number | null };
```

Handedness: MediaPipe reports the label for a mirrored image. The camera preview is mirrored for the user, so the label is used as the user sees it, and the pure `hand-model` has one tested place where this is decided.

Range: `Profile` grows one value per mode (for example `range: { desktop: number; projector: number }`, as a minimum hand size). Settings gets a slider. Defaults: Desktop shorter, Projector longer. Profile `version` stays 1 only if old profiles still load with a default; otherwise the importer must handle the missing field (the builder decides, and tests it).

## Steps and done-tests

Throwaway test first (not kept): MediaPipe HandLandmarker runs in a Web Worker under Vite in Chrome. If it fails, use approach A and say so.

1. **Find hands.** Done when: in a Playwright run with a fake camera video of a hand, the debug view shows a hand within a time limit; with an empty scene it shows none; a small (far) hand is ignored when the range is high and shown when it is low. Camera permission denied or no camera shows a plain message, and the rest of the app still works.
2. **Which hand.** Done when: a recorded left-hand fixture gives `left` and a right-hand fixture gives `right` in the mirrored view; two hands are reported as two entries with different sides; the unit test fails if the mirror fix is removed.
3. **What the hand does.** Done when: unit tests on recorded landmarks give the right finger states for open palm, fist, point and pinch; `pinch` goes from 1 to near 0 across a recorded pinch; `velocity` has the right sign for a recorded move; `twoHandDistance` grows across a recorded two-hand spread. Smoothing does not flip a finger state on one noisy frame.
4. **Settings and debug view.** Done when: the Settings panel shows the camera with the skeleton and the description, the range slider changes what counts per mode, and the camera stops (the camera light goes out) when the panel closes.

Review rule: after the third Phase 2 step, run `ponytail-review` and `/code-review` on the diff and fix the findings.

## Left to the builder

- The smoothing method and its strength (for example a one-euro filter), and the finger-state thresholds. Tune on recorded data, and write the numbers in `vault/memory.md`.
- The exact frame rate and frame size sent to the worker; lower the size first if frames drop.
- How the worker receives frames (ImageBitmap transfer is expected).
- Whether MediaPipe's `.task` model and WASM files are copied by a Vite plugin or committed under `public/`.
- Whether the Profile change needs a version bump.
- The look of the debug view, within the existing tokens.

## Docs to update when this is approved

- `CLAUDE.md` and the plan: replace "Rust→WASM gesture engine" with "TypeScript gesture engine behind one interface (Rust optional later)".
- `vault/progress.md`: replace Phase 2's list with these five steps.
