# Gesture Redo Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the eight old recognizers with one lock / fire / rest state machine over shapes from MediaPipe's trained gesture model plus three rules of our own.

**Architecture:** worker (`GestureRecognizer`) → hand model (passes label and world landmarks through) → describer (`shapeOf`) → engine (one state machine) → dispatcher → viewer / app. The overlay shows each hand's shape as seen, locked or spent.

**Tech Stack:** `@mediapipe/tasks-vision` 1.3.0, TypeScript, React, Vitest + jsdom, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-10-gesture-redo-design.md`

## Global Constraints

- Sizes and colours come from `src/styles/tokens.css`; nothing hard-coded.
- Every bug fix starts with a failing test; every task writes its test first.
- `check.html` and `scratch/` are never committed.
- `npm run lint`, `npm test`, `npx playwright test` pass at the end of every task.
- Commits end with the session's Co-Authored-By and Claude-Session lines.

## Review Focus

1. A label lost for a few frames while the hand moves (blur) must not end a locked move: the move still fires.
2. Two hands, one moving: each hand's label must stay with that hand after the hand model sorts by position.
3. A hand that just fired, still holding the shape and drifting back: no second command until it rests.
4. "None" between two shapes is not rest: point → (None) → point does not re-arm.
5. A drag ended by the hand leaving the camera: no stuck drag, and the hand comes back armed.

---

### Task 1: Worker runs `GestureRecognizer`; each hand carries its label and world landmarks

**Files:** modify `src/hands/worker.ts`, `src/hands/types.ts`, `src/hands/hand-model.ts`, `scripts/copy-mediapipe.mjs` (nothing to change if it only copies wasm); add `public/mediapipe/gesture_recognizer.task`; remove `public/mediapipe/hand_landmarker.task`. Tests: `tests/unit/hands/hand-model.test.ts`, `tests/unit/hands/tracker.test.ts`.

**Interfaces:**
- Produces: `RawHand = { label; score; landmarks; world: Landmark[]; gesture: { name: string; score: number } }`; `Hand` gains `world` and `gesture`, unchanged by mirroring or smoothing.

- [ ] Test: two hands whose order the model swaps (sorted by position) keep their own `gesture` and `world`. Run, watch it fail.
- [ ] Pass them through in `hand-model.ts`; worker posts them (`r.gestures[i][0]`, `r.worldLandmarks[i]`), using `recognizeForVideo` through `createDetector` (adapter object with `detectForVideo`).
- [ ] Unit + e2e `hands*.spec.ts` pass (the real worker starts under the fake camera). Commit.

### Task 2: `shapeOf` classifier; describer gives each hand a `shape`

**Files:** create `src/hands/shape.ts`, `tests/unit/hands/shape.test.ts`; modify `src/hands/describe.ts`, `src/hands/types.ts`, `src/ui/HandDebugView.tsx`, `tests/unit/hands/synthetic.ts`, `tests/unit/hands/describe.test.ts`, `tests/unit/ui/hand-debug-view.test.tsx`.

**Interfaces:**
- Produces: `type Shape = 'palm' | 'fist' | 'point' | 'v' | 'thumbUp' | 'thumbDown' | 'pinch' | 'three' | 'l' | 'none'`; `shapeOf(h: { gesture; world; landmarks }): Shape`; `HandState = Hand & { shape: Shape }` (no `fingers`, `pinch`, `velocity`); `SHAPE_NAME: Record<Shape, string>` for the UI.

- [ ] Tests: model labels map (`Open_Palm`→palm … `ILoveYou`→none); a score under 0.55 → none; synthetic pinch / three / L read as such whatever the model says; a plain V (thumb in) stays `v`; a fist stays `fist`; a thumbs up (index curled) stays `thumbUp`. Watch fail.
- [ ] Implement with the check page's rules (straightness > 0.8, thumb away > 0.9, pinch gap < 0.3 with index reach > 1.1, L: thumb up and index sideways in the image).
- [ ] Debug view shows the shape name. Commit.

### Task 3: One engine: lock, fire, rest

**Files:** rewrite `src/gestures/engine.ts`, `src/gestures/types.ts`, `src/gestures/thresholds.ts`; delete `src/gestures/{pointer,grip,swipe,scroll,spread,fist,thumb}.ts` and their tests, `tests/unit/gestures/pipeline.test.ts`, `tests/unit/ui/gesture-chain.test.ts`; rewrite `tests/unit/gestures/engine.test.ts`, `tests/unit/gestures/frames.ts`.

**Interfaces:**
- Produces: `GestureEvent = page{dir} | file{dir} | fullscreen{on: boolean} | sidebar{open: boolean} | drag{dx, dy} | zoom{factor} | volume{delta} | playpause`; `createGestureEngine(): { update(frame): GestureEvent[]; status(): HandStatus[] }`, `HandStatus = { hand: Side; shape: Shape; phase: 'seen' | 'locked' | 'spent' }`.
- Values: `LOCK_S` 0.3, `LOSS_GRACE_S` 0.3, `MOVE_DIST` 0.08, `AXIS_RATIO` 1.5, `ZOOM_RATE` 1.25 per s, `VOLUME_STEP` 0.05 every `VOLUME_EVERY_S` 0.5, `PAIR_DEADBAND` 0.02.

- [ ] Tests (shape sequences at 30 fps): point held 0.2 s then moved: nothing; point locked, moved right 0.1 → one `page +1`; moved back left while still pointing → nothing; palm 0.3 s then point+left → `page -1`; point up/down → fullscreen on/off; V left/right/up/down → file / sidebar; label lost 0.2 s mid-move still fires; point → none → point does not re-arm; hand gone 0.3 s re-arms; fist locked: `drag` per frame with the wrist's movement; pinch held 1 s → zoom product ≈ 1/1.25; three → ≈ 1.25, independent of frame rate (20 vs 30 fps); thumbs up held 1.2 s → 3 volume +0.05; L → one playpause; two palms apart → zoom > 1, still → none; status phases seen → locked → spent; two hands keep separate states. Watch fail.
- [ ] Implement. Delete the old recognizers and their tests. Commit.

### Task 4: Dispatcher, app wiring and overlay

**Files:** modify `src/ui/dispatch.ts`, `src/App.tsx`, `src/ui/feedback.ts`, `src/ui/aim.ts`, `src/ui/AimLayer.tsx`, `src/ui/GestureLayer.tsx`, `src/viewers/video.ts`, `src/viewers/video-link.ts`, `src/ui/PasteLinkDialog.tsx`, `src/ui/SettingsPanel.tsx`, `src/ui/Sidebar.tsx` (drop `data-gesture-*`); tests `tests/unit/ui/{dispatch,feedback,aim,aim.feedback,aim-layer,gesture-layer}.test.*`, `tests/e2e/gesture-dispatch.spec.ts`, `tests/e2e/gestures.spec.ts`.

**Interfaces:**
- Consumes: Task 3's events and `status()`.
- Produces: `DispatchDeps = { handle(); fullscreen(on: boolean); setSidebar(open: boolean); selectFile(delta) }`; `Pose = { hand; name; phase }`; video handles get `pan(dx)` that seeks `dx × duration`.

- [ ] Tests: dispatcher maps each event (page → next/prev, file → selectFile, fullscreen on/off, sidebar open/close, drag → pan, zoom, volume, playpause); labels for each event; readout shows seen dimmed, locked in the hand colour, spent as "open palm to go again"; video pan seeks. e2e: file and page events change file and page; sidebar open/close; no dot or ring. Watch fail.
- [ ] Implement. Commit.

### Task 5: Replay real recordings; docs

**Files:** rewrite `tests/unit/gestures/replay.test.ts` (reads `tests/fixtures/hands/hand-recordings.json`, the check page's format, skips when missing); `vault/gestures.md`, `vault/progress.md`, `vault/memory.md`, `CLAUDE.md` file list.

- [ ] Test: for each recording, frames after the first 0.3 s classify as the recorded shape at least 80% of the time (`Two palms`: both hands palm). Skips today.
- [ ] Docs: the new set replaces the old table; progress says what to try. Commit.
- [ ] Whole-branch review (`ponytail-review`), fix findings test-first.
