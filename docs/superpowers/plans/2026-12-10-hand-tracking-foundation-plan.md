# Hand Tracking Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Find up to two hands in a laptop webcam feed, say which is left or right, describe each hand finger by finger, and show it all in a live debug view in Settings, with a per-mode range setting.

**Architecture:** The camera frame goes to a Web Worker that runs MediaPipe's HandLandmarker. Plain-TS modules turn the raw hands into a clean `HandFrame` stream: `hand-model` (side, range filter, smoothing) then `describe` (fingers, pinch, motion). Nothing touches a viewer; step 5 of Phase 2 will consume `HandFrame`.

**Tech Stack:** `@mediapipe/tasks-vision` 1.3.0, TypeScript, Vite worker, Vitest, Playwright with Chrome's fake camera.

**Spec:** `docs/superpowers/specs/2026-12-10-hand-tracking-foundation-design.md`

## Global Constraints

- TypeScript engine; no Rust or WASM of our own.
- Model and MediaPipe WASM are served from the app (`public/mediapipe/`), never from a CDN.
- No camera frame or hand data is stored or sent anywhere.
- `src/hands/` has no React; UI is in `src/ui/`; colours and sizes from `tokens.css`; 44 px labelled controls.
- Up to 2 hands. Landmarks are 21 points, `x`,`y`,`z` in 0..1 of the frame. Index: 0 wrist; thumb 1-4 (CMC, MCP, IP, TIP); index 5-8; middle 9-12; ring 13-16; pinky 17-20 (each MCP, PIP, DIP, TIP).
- The preview is mirrored for the user. Left and right are as the user sees them.
- Tests first and watch them fail; every bug fix starts with a failing test; run `npm run lint`, `npm test`, `npx playwright test` before each commit.
- After Task 6 (the third Phase 2 task group), run `ponytail-review` and `/code-review` and fix the findings.

## Review Focus

1. **Camera denied or missing:** plain message in the debug view; the rest of the app keeps working. (Task 4 and 6 tests.)
2. **Panel opened and closed fast:** at most one camera stream ever runs, and none after close (the camera light goes out). (Task 4 test.)
3. **Hand leaves and re-enters the frame:** smoothing and finger state reset, so no velocity spike or stale finger state. (Task 2 and 3 tests.)
4. **Worker or model fails to load:** a message and the app keeps working; no endless retry. (Task 4 test.)
5. **Tab hidden or camera unplugged mid-run:** tracking pauses or stops cleanly and the stream ends. (Task 4 test.)

---

### Task 1: Throwaway check that MediaPipe runs in a worker

**Files:** scratch only: `scratch/worker-check/` (not committed). Create `public/mediapipe/` with the real model and WASM (kept).

**Interfaces:** Produces the decision recorded in `vault/memory.md`: worker works (use approach B) or not (use approach A behind the same `Tracker` interface, Task 4).

- [ ] **Step 1: Ask the user before downloading** `hand_landmarker.task` (about 8 MB, from `storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task`). On a yes, save it to `public/mediapipe/hand_landmarker.task`.
- [ ] **Step 2: `npm i @mediapipe/tasks-vision@1.3.0`.** Copy `node_modules/@mediapipe/tasks-vision/wasm/*` to `public/mediapipe/wasm/`. Add `scripts/copy-mediapipe.mjs` that does this copy, and call it from `predev` and `prebuild` so the files are never committed (add `public/mediapipe/wasm/` to `.gitignore`; the model file is committed).
- [ ] **Step 3:** In `scratch/`, write a module worker that calls `FilesetResolver.forVisionTasks('/mediapipe/wasm')`, `HandLandmarker.createFromOptions` (`runningMode: 'VIDEO'`, `numHands: 2`, model path `/mediapipe/hand_landmarker.task`) and `detectForVideo(bitmap, ts)` on one still hand photo, and posts back the result. Run it in Chrome through `npm run dev`.
- [ ] **Step 4: Verify.** Expected: the result has 21 landmarks and a `handedness` label. If the module worker fails (for example `importScripts is not defined`), try a classic worker (`new Worker(url)` without `{type:'module'}`, Vite `worker.format: 'iife'`). If neither works, record "approach A" and continue; Task 4 then runs the same code on the main thread.
- [ ] **Step 5:** Write the result and the exact working worker settings into `vault/memory.md`. Commit `public/mediapipe/hand_landmarker.task`, the copy script, `package.json`, `.gitignore`, `vault/memory.md`: `chore: add MediaPipe model and copy script`.

---

### Task 2: Hand model: side, range filter, smoothing (spec step 2)

**Files:**
- Create: `src/hands/types.ts`, `src/hands/hand-model.ts`
- Test: `tests/unit/hands/hand-model.test.ts`, `tests/unit/hands/synthetic.ts` (builds landmark sets: `openPalm()`, `fist()`, `point()`, `pinch(amount)`, each placeable by `at(x, y, scale)`)

**Interfaces:** Produces (also used by Tasks 3, 4, 5, 6):
```ts
export type Landmark = { x: number; y: number; z: number };
export type FingerName = 'thumb' | 'index' | 'middle' | 'ring' | 'pinky';
export type RawHand = { label: 'Left' | 'Right'; score: number; landmarks: Landmark[] }; // label as MediaPipe reports it
export type Hand = { side: 'left' | 'right'; score: number; landmarks: Landmark[]; size: number }; // size = palm width (landmarks 5 to 17) as a fraction of frame width
export type HandState = Hand & { fingers: Record<FingerName, 'extended' | 'curled'>; pinch: number; velocity: { x: number; y: number } };
export type HandFrame = { time: number; hands: HandState[]; twoHandDistance: number | null };
export const reachToMinSize = (reach: number): number;               // 0.25 - 0.23 * clamp(reach, 0, 1)
export function createHandModel(): { update(raw: RawHand[], time: number, minSize: number): Hand[] };
```

- [ ] **Step 1: Write failing tests** in `hand-model.test.ts`:
  - `'MediaPipe Left is the user\'s right hand in the mirrored view'`: `update([{label:'Left',…}], 0, 0)[0].side` is `'right'`; `'Right'` gives `'left'`. (This is the one place the flip lives; the test fails if it is removed.)
  - `'two hands come out as two entries with different sides'`.
  - `'ignores a hand smaller than minSize'`: an `openPalm` at scale giving `size` 0.05 is dropped with `minSize` 0.08 and kept with `minSize` 0.04.
  - `'reachToMinSize(0) is 0.25, (1) is 0.02, and clamps outside 0..1'`.
  - `'smoothing: a one-frame jump of 0.3 in x moves the output by less than 0.15'`, and `'steady input stays within 0.001 of the input'`.
  - `'a hand that disappears for a frame and returns is not smoothed from its old position'` (first frame back equals the raw position).
- [ ] **Step 2:** Run `npx vitest run tests/unit/hands/hand-model.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement** `types.ts` and `hand-model.ts`. Smoothing is a one-euro filter per landmark coordinate, kept per `side` slot; drop a slot's state when that side is absent in a frame. Defaults: `minCutoff` 1.0, `beta` 0.05 (tune on recorded data, write the numbers in `vault/memory.md`). Compute `size` from the smoothed landmarks 5 and 17.
- [ ] **Step 4:** Run the tests. Expected: PASS. Run `npm run lint`.
- [ ] **Step 5: Commit** `feat: hand model with mirror fix, range filter and smoothing`.

---

### Task 3: Describer: fingers, pinch, motion, two hands (spec step 3)

**Files:**
- Create: `src/hands/describe.ts`
- Test: `tests/unit/hands/describe.test.ts`

**Interfaces:**
- Consumes: `Hand`, `HandState`, `HandFrame`, `FingerName` (Task 2), `synthetic.ts`.
- Produces: `export function createDescriber(): { describe(hands: Hand[], time: number): HandFrame }`.

- [ ] **Step 1: Write failing tests:**
  - `'open palm: all five fingers extended'`; `'fist: all five curled'`; `'point: only index extended'`.
  - `'pinch goes from near 1 (open) to under 0.2 (touching)'` over `pinch(1)`, `pinch(0.5)`, `pinch(0)`.
  - `'velocity.x is positive when the hand moves right across frames and negative when it moves left'` (three frames 33 ms apart).
  - `'twoHandDistance grows when two hands move apart and is null with one hand'`.
  - `'one noisy frame does not flip a finger state'` (hysteresis: a state changes only after 2 consecutive frames that disagree).
  - `'a hand that leaves and returns has velocity 0 on its first frame back and its fingers re-evaluated'`.
- [ ] **Step 2:** Run `npx vitest run tests/unit/hands/describe.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `createDescriber`. Rules (the builder tunes the numbers on recorded data and records them in `vault/memory.md`): a non-thumb finger is `extended` when its tip is farther from the wrist than its PIP; the thumb is `extended` when its tip is farther from the pinky MCP (17) than its IP (3); `pinch = clamp(dist(4, 8) / (1.5 * palmWidth), 0, 1)`; `velocity` is the change of the wrist (0) per second, in frame widths; `twoHandDistance` is the distance between the two wrists, `null` unless two hands.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5: Commit** `feat: describe fingers, pinch, motion and two-hand distance`.

---

### Task 4: Tracker and worker (spec step 1)

**Files:**
- Create: `src/hands/worker.ts`, `src/hands/tracker.ts`
- Test: `tests/unit/hands/tracker.test.ts` (with a fake worker and fake `getUserMedia`)

**Interfaces:**
- Consumes: `createHandModel`, `createDescriber`, `reachToMinSize` (Tasks 2 and 3), the worker settings from Task 1.
- Produces:
```ts
export type TrackerStatus = 'idle' | 'starting' | 'running' | 'denied' | 'no-camera' | 'error';
export type Tracker = {
  start(opts: { deviceId: string | null; reach: number }): Promise<void>;   // idempotent: a second start while starting or running does nothing
  stop(): void;                                                             // ends every track; safe to call twice
  setReach(reach: number): void;
  onFrame(fn: (f: HandFrame) => void): () => void;
  onStatus(fn: (s: TrackerStatus, detail?: string) => void): () => void;
  stream(): MediaStream | null;                                             // for the debug view's <video>
};
export function createTracker(): Tracker;
```
Worker message contract: main to worker `{type:'init'}` then `{type:'frame', bitmap: ImageBitmap, time: number}` (bitmap transferred); worker to main `{type:'ready'}`, `{type:'hands', time, hands: RawHand[]}`, `{type:'error', message}`.

- [ ] **Step 1: Write failing tests** in `tracker.test.ts`:
  - `'start twice quickly opens one stream'` (fake `getUserMedia` called once).
  - `'stop ends all tracks and a later start works'`.
  - `'permission denied sets status denied and does not throw'`; `'NotFoundError sets no-camera'`.
  - `'a worker error sets status error and does not retry'`.
  - `'document hidden pauses frame sending; visible resumes'`.
  - `'a track ending (camera unplugged) sets status error and stops'`.
- [ ] **Step 2:** Run `npx vitest run tests/unit/hands/tracker.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `worker.ts` (create the HandLandmarker from `/mediapipe/wasm` and `/mediapipe/hand_landmarker.task` with `runningMode:'VIDEO'`, `numHands:2`; map each result to `RawHand` using `handedness[i][0].categoryName` and `.score`) and `tracker.ts`. Frame loop: `video.requestVideoFrameCallback`, `createImageBitmap(video, {resizeWidth: 480})`, send at most one frame in flight (drop frames while the worker is busy). Camera: `getUserMedia({video:{deviceId, width:640, height:480}})`. If Task 1 chose approach A, run the worker's code in-process behind the same message contract.
- [ ] **Step 4:** Run the tests. Expected: PASS. `npm run lint`.
- [ ] **Step 5: Commit** `feat: hand tracker with MediaPipe worker`.

---

### Task 5: Range setting in the profile and Settings

**Files:**
- Modify: `src/settings/profile.ts`, `src/ui/SettingsPanel.tsx`
- Test: `tests/unit/settings/profile.test.ts`, `tests/unit/ui/settings-panel.test.tsx`

**Interfaces:**
- Consumes: `reachToMinSize` (Task 2).
- Produces: `Profile` gains `reach: { desktop: number; projector: number }` (0..1; higher sees smaller, farther hands). `defaultProfile.reach = { desktop: 0.75, projector: 0.9 }`. `version` stays `1`.

- [ ] **Step 1: Write failing tests:**
  - profile: `'defaults include reach 0.75 and 0.9'`; `'a stored profile without reach loads with the default reach'`; `'import accepts a version 1 file without reach'`; `'import rejects reach outside 0..1 or not a number'` and leaves the stored profile unchanged.
  - panel: `'a Range slider labelled "Range" shows the reach of the current view and changes only that view'` (`input[type=range]` with `aria-label="Range"`, min 0, max 1, step 0.05).
- [ ] **Step 2:** Run both test files. Expected: FAIL.
- [ ] **Step 3: Implement** in `profile.ts`: `parse` fills a missing `reach` with the default and rejects a bad one. In `SettingsPanel.tsx` add the slider under the Desktop/Projector buttons, with a one-line hint ("Higher sees smaller, farther hands").
- [ ] **Step 4:** Run the tests. Expected: PASS. `npm run lint`.
- [ ] **Step 5: Commit** `feat: per-mode range setting`.

---

### Task 6: Debug view and end-to-end (spec step 4 and the step 1 done-test)

**Files:**
- Create: `src/ui/HandDebugView.tsx`
- Modify: `src/ui/SettingsPanel.tsx`, `src/App.tsx` (own one `Tracker` for the app), `vite.config.ts` (CSP: add `Permissions-Policy: camera=(self)` to preview headers and `_headers`; allow what the model needs), `playwright.config.ts` (Chrome fake camera args), `tests/fixtures/hands/` (fake-camera clips and recorded landmark JSON)
- Test: `tests/e2e/hands.spec.ts`

**Interfaces:**
- Consumes: `Tracker`, `HandFrame`, `Profile.reach` and `view`, `reachToMinSize`.
- Produces: `HandDebugView({ tracker, profile })`: a mirrored `<video>`, a skeleton overlay in `--hand-left` and `--hand-right` colours, and a text line per hand ("Left · thumb, index extended · pinch 0.2"). Opening Settings calls `tracker.start`; closing it calls `tracker.stop`.

- [ ] **Step 1: Get test footage.** Ask the user to record two short clips with the laptop webcam (an open right hand; two hands spreading apart) and convert them to `.mjpeg`; put them in `tests/fixtures/hands/`. Also add `empty.mjpeg` (a still wall). Ask the user to click "Copy frame JSON" in the debug view for a fist, a point and a pinch and save the results as `tests/fixtures/hands/*.json` for the Task 3 tests to replay (add a replay test per file: fingers and pinch match what the user performed).
- [ ] **Step 2: Write failing e2e tests** in `hands.spec.ts` (Chrome args `--use-fake-device-for-media-stream --use-fake-ui-for-media-stream --use-file-for-fake-video-capture=<clip>`; one Playwright project per clip):
  - `'open hand clip: the debug view shows one hand, labelled and with five extended fingers, within 5 seconds'`.
  - `'empty clip: shows "No hands"'`.
  - `'two-hand clip: shows two hands, one left and one right'`.
  - `'a small hand is ignored at maximum Range and shown at minimum'` (drag the slider; check the text).
  - `'closing Settings stops the camera'`: `page.evaluate` that every `MediaStreamTrack` is `readyState === 'ended'`.
  - `'permission denied shows a plain message and the file viewer still works'` (launch without the fake-UI flag and deny).
  - `'opening and closing Settings five times quickly leaves no live track'`.
- [ ] **Step 3: Implement** `HandDebugView`, wire the `Tracker` in `App.tsx` and into the panel. Keep colours and sizes from tokens. Add a "Copy frame JSON" button (44 px, labelled) that copies the current `HandFrame` landmarks.
- [ ] **Step 4:** Run `npm run lint`, `npm test`, `npx playwright test`. Expected: all PASS.
- [ ] **Step 5: Commit** `feat: hand debug view in settings`.
- [ ] **Step 6: Review.** Run `ponytail-review` and `/code-review` on everything since `main`, fix the findings with a test first, then update `vault/progress.md` and `vault/memory.md` (thresholds, smoothing numbers, the worker decision) and commit `docs: hand tracking foundation notes`.

---

## Self-review notes

- Spec coverage: find hands (Task 4, 6), which hand (Task 2), what the hand does (Task 3), range per mode (Task 2 `reachToMinSize`, Task 5), debug view and camera stop (Task 6), worker with fallback (Task 1, 4), model served locally (Task 1), no data leaves the computer (Global Constraints, Task 1 copy script), CSP and camera permission (Task 6).
- Type names are the ones in Task 2's block throughout.
- Not covered on purpose: named gestures, `pan`/scroll, snap targets, the rules table (steps 4 and 5).
