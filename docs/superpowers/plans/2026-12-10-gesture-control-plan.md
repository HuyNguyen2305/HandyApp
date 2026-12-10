# Gesture Control Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the `HandFrame` stream into the 17 single-hand and 1 two-hand gestures in `vault/gestures.md`, wired to the app through `ViewerHandle` and UI commands.

**Architecture:** `src/gestures/` holds plain-TS recognizers (one per gesture group) run by `createGestureEngine` in priority order; a recognizer that owns a hand hides it from the ones after it. A dispatcher in `src/ui/` turns `GestureEvent`s into viewer and UI actions. Thresholds live in one file.

**Tech Stack:** TypeScript, React 18, Vitest + jsdom, Playwright. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-10-gesture-control-design.md` (list: `vault/gestures.md`).

## Global Constraints
- Every colour, size and font comes from `src/styles/tokens.css`; controls are 44 px (`--touch`) and labelled.
- No files or video are uploaded or persisted; only the profile persists (IndexedDB, `profile.ts`, version stays 1, old profiles load with defaults).
- All actions go through `ViewerHandle` or a UI command. Gesture code never touches a viewer's DOM.
- Recognizers are pure: input `HandFrame`s, output events. No timers, no `Date.now()`; time comes from `frame.time` (seconds).
- Every constant (distance, speed, duration) is exported from `src/gestures/thresholds.ts`.
- Run `npm run lint`, `npm test` and `npm run e2e` before each commit that touches code. Test first, watch it fail.
- Code review (ponytail-review, then /code-review) after Task 3, 6, 9 and 12.

## Review Focus
1. A hand that disappears mid-gesture (drag, hold, zoom) ends the gesture cleanly: Task 3 (drag end), Task 7 (zoom end).
2. A one- or two-frame detection drop does not end a drag or hold (grace period 0.15 s): Task 3.
3. A hand entering the frame fast must not count as a swipe, and the return stroke after a swipe must not swipe back: Task 4.
4. Closing the Settings debug view must not stop the camera while gestures are on: Task 5.
5. The browser refuses `requestFullscreen` without a user click, so gesture 9 needs a fallback: Task 10.

## File map
```
src/gestures/types.ts        GestureEvent, Recognizer, Side
src/gestures/thresholds.ts   every tunable number
src/gestures/engine.ts       createGestureEngine, defaultRecognizers
src/gestures/pointer.ts      pointerRecognizer
src/gestures/pinch.ts        pinchRecognizer (choose/open/options/drag)
src/gestures/swipe.ts        swipeRecognizer
src/gestures/scroll.ts       twoFingerScrollRecognizer
src/gestures/spread.ts       spreadRecognizer (two-finger zoom), twoFistZoomRecognizer
src/gestures/fist.ts         fistRecognizer (drag/pan, hold still, palm<->fist)
src/gestures/thumb.ts        thumbRecognizer
src/ui/GestureLayer.tsx      pointer dot + highlight overlay
src/ui/dispatch.ts           createDispatcher: GestureEvent -> actions
tests/unit/gestures/frames.ts  frame builders (uses tests/unit/hands/synthetic.ts)
```

---

### Task 1: Engine, event types and test frame builders

**Files:**
- Create: `src/gestures/types.ts`, `src/gestures/thresholds.ts`, `src/gestures/engine.ts`, `tests/unit/gestures/frames.ts`, `tests/unit/gestures/engine.test.ts`

**Interfaces:**
- Produces:
```ts
export type Side = 'left' | 'right';
export type GestureEvent =
  | { type: 'pointer'; hand: Side; x: number; y: number }          // x,y 0..1 of the view, mirrored
  | { type: 'pointer-lost'; hand: Side }
  | { type: 'choose' | 'open' | 'options'; hand: Side; x: number; y: number }
  | { type: 'drag'; hand: Side; phase: 'start' | 'move' | 'end'; dx: number; dy: number } // since start, 0..1
  | { type: 'swipe'; hand: Side; dir: 'left' | 'right' | 'up' | 'down' }
  | { type: 'scroll'; hand: Side; dy: number }                      // change since last event
  | { type: 'zoom'; factor: number }                                // multiply, 1 = none
  | { type: 'pan'; dx: number; dy: number }                         // change since last event
  | { type: 'fullscreen'; on: boolean }
  | { type: 'playpause' }
  | { type: 'confirm' }
  | { type: 'volume'; delta: number }
  | { type: 'sidebar' };
export type Recognizer = { update(frame: HandFrame): { events: GestureEvent[]; owns: Side[] } };
export function createGestureEngine(recognizers?: Recognizer[]): { update(frame: HandFrame): GestureEvent[] };
export function defaultRecognizers(): Recognizer[]; // priority order; later tasks add to it
// tests/unit/gestures/frames.ts
export function frames(): { at(time: number, hands: { side: Side; landmarks: Landmark[] }[]): HandFrame }; // uses createDescriber, one per call to frames()
```

- [ ] **Step 1: Write `engine.test.ts`.** Tests: (a) an event from a recognizer is returned; (b) hands in `owns` are removed from the frame given to the next recognizer (`hands` filtered, `twoHandDistance` null when fewer than 2 left); (c) with no recognizers `update` returns `[]`.
- [ ] **Step 2: Run** `npm test -- tests/unit/gestures/engine.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement** the files above. `defaultRecognizers()` returns `[]` for now. `thresholds.ts` starts empty (`export {}`) and grows per task.
- [ ] **Step 4: Run** the same test. Expected: PASS. Then `npm run lint`.
- [ ] **Step 5: Commit** `feat: gesture engine skeleton`.

### Task 2: Pointer recognizer and overlay

**Files:**
- Create: `src/gestures/pointer.ts`, `src/ui/GestureLayer.tsx`, `tests/unit/gestures/pointer.test.ts`
- Modify: `src/gestures/engine.ts` (add to `defaultRecognizers`, last in the list), `src/gestures/thresholds.ts`

**Interfaces:**
- Consumes: `Recognizer`, `frames()`, synthetic `point()`.
- Produces: `pointerRecognizer(): Recognizer`; `GestureLayer({ pointer: {x,y} | null, highlight: DOMRect | null })` (React, absolutely positioned dot and ring, `pointer-events: none`, colours from tokens).

- [ ] **Step 1: Write tests.** (a) A `point()` hand (index extended, others curled, thumb curled) emits `pointer` with `x,y` equal to the index fingertip landmark 8, and owns the hand. (b) An open palm emits nothing. (c) After the pose ends, one `pointer-lost` is emitted, then nothing. (d) `x,y` are clamped to 0..1.
- [ ] **Step 2: Run** the test. Expected: FAIL.
- [ ] **Step 3: Implement** `pointerRecognizer` and `GestureLayer` (component has a render test: dot is at the given position, `aria-hidden`).
- [ ] **Step 4: Run** `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: pointer gesture`.

### Task 3: Pinch family: choose, open, options, drag

**Files:**
- Create: `src/gestures/pinch.ts`, `tests/unit/gestures/pinch.test.ts`
- Modify: `src/gestures/engine.ts`, `src/gestures/thresholds.ts`

**Interfaces:**
- Produces: `pinchRecognizer(): Recognizer`. Thresholds: `PINCH_ON = 0.35`, `PINCH_OFF = 0.55` (hysteresis on `HandState.pinch`), `DOUBLE_PINCH_S = 0.35`, `HOLD_OPTIONS_S = 3`, `DRAG_START = 0.03` (frame widths), `LOSS_GRACE_S = 0.15`.
- Position of the pinch: midpoint of landmarks 4 and 8. It is placed before the pointer in `defaultRecognizers` (higher priority).

- [ ] **Step 1: Write tests** (frames at 30 fps):
  - Single pinch then release, nothing for 0.4 s → one `choose`, emitted only after `DOUBLE_PINCH_S` (not before).
  - Two pinches within 0.35 s → one `open`, no `choose`.
  - Pinch held still 3 s → one `options`; releasing afterwards emits no `choose`.
  - Pinch held and moved 0.05 → `drag` start, move…, end on release; no `choose`/`options`.
  - Pinch held and moved after 2 s still → drag (moving always wins before 3 s).
  - Hand missing for 0.1 s during a drag → drag continues; missing for 0.3 s → `drag` end.
  - Hand removed (empty frames) after `options` fired → no events afterwards.
- [ ] **Step 2: Run** the test. Expected: FAIL.
- [ ] **Step 3: Implement** `pinchRecognizer` as one small state machine per side. The pinch hand is owned (`owns`) while pinching or waiting for a second pinch.
- [ ] **Step 4: Run** `npm test` and `npm run lint`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: pinch gestures`. Then run the review (ponytail-review, /code-review) and fix findings.

### Task 4: Swipes (whole hand)

**Files:**
- Create: `src/gestures/swipe.ts`, `tests/unit/gestures/swipe.test.ts`
- Modify: `src/gestures/engine.ts`, `src/gestures/thresholds.ts`

**Interfaces:**
- Produces: `swipeRecognizer(): Recognizer`. Thresholds: `SWIPE_SPEED = 1.2` (frame widths/s of wrist velocity), `SWIPE_DISTANCE = 0.2`, `SETTLE_S = 0.3` (hand must be tracked this long first), `SWIPE_COOLDOWN_S = 0.6`.
- Rule: only an all-fingers-extended hand counts; direction is the dominant axis of travel; one `swipe` per stroke.

- [ ] **Step 1: Write tests:** a fast left→right palm stroke over 0.2 distance → `swipe` `right`; same for left, up, down; a slow move → nothing; a fist moving fast → nothing; a hand that appears already moving fast (tracked < `SETTLE_S`) → nothing; the return stroke within the cooldown → nothing; the same return stroke after the cooldown → a swipe.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** `swipeRecognizer` (accumulate travel while speed is above `SWIPE_SPEED`; fire when distance passes `SWIPE_DISTANCE`).
- [ ] **Step 4: Run** `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: swipe gestures`.

### Task 5: Dispatcher, App wiring, gestures switch, `scroll()` on viewers

**Files:**
- Create: `src/ui/dispatch.ts`, `tests/unit/ui/dispatch.test.ts`
- Modify: `src/viewers/contract.ts`, `src/viewers/{code,pdf,image,text,epub,video,video-link,unsupported}.ts` (only where a method makes sense), `src/settings/profile.ts` (+ `tests/unit/settings/profile.test.ts`), `src/ui/SettingsPanel.tsx`, `src/ui/HandDebugView.tsx`, `src/ui/Sidebar.tsx`, `src/ui/Footer.tsx`, `src/App.tsx`, `tests/e2e/gestures.spec.ts` (create)

**Interfaces:**
- Consumes: `GestureEvent`, `Tracker` (`start/stop/onFrame`), `ViewerHandle`.
- Produces:
```ts
// contract.ts: optional, viewers that cannot do it leave them out
interface ViewerHandle { scroll?(dy: number): void; pan?(dx: number, dy: number): void; volume?(delta: number): void; playPause?(): void; }
// profile.ts
Profile.gestures: boolean // default true; missing in old profiles loads as true; non-boolean rejected
// dispatch.ts
export type DispatchDeps = { handle(): ViewerHandle | null; root: HTMLElement; layer(pointer: {x:number;y:number}|null, highlight: DOMRect|null): void; fullscreen(on?: boolean): void; toggleSidebar(): void };
export function createDispatcher(deps: DispatchDeps): (e: GestureEvent) => void;
```
- Behaviour: `pointer` → find `document.elementFromPoint` (view coordinates × window size), the nearest ancestor with `[data-gesture-target]` is highlighted; `choose` → `.click()` on it; `open` → dispatch `dblclick`; `options` → dispatch `contextmenu`; `swipe` left/right → `prev()`/`next()` (left = next); `swipe` up/down → `scroll?.(±1)`; `drag` move → `goTo(clamp(startIndex + round(dx × count)))` while the drag started over the viewer (not a target). Mark each sidebar item and footer button with `data-gesture-target`.
- The tracker is shared with the debug view. The app starts it when `profile.gestures` is on and stops it when off; `HandDebugView` takes `keepRunning` and skips `tracker.stop()` on unmount when set.

- [ ] **Step 1: Write failing tests.** Profile: default `gestures` true, old profile loads true, `gestures: 'yes'` rejected. Dispatcher (jsdom, fake handle): swipe left → `next` once; swipe right → `prev`; swipe down → `scroll(1)`; `choose` over a `[data-gesture-target]` button clicks it; `choose` over nothing does nothing; drag from index 2 of 10 with dx 0.3 → `goTo(5)`. Debug view: unmounting with `keepRunning` does not call `tracker.stop`. E2E (`gestures.spec.ts`, camera project): the app shows no pointer dot with no hands; turning Gestures off in Settings stops the camera.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** the dispatcher, the contract additions, `scroll` for `code` (scroll element), `pdf` and `image` (when zoomed, as pan) and leave paged text/epub/video without it, the profile field with a Settings switch (`aria-label="Gestures"`), `GestureLayer` mounting (inside the viewer host element, so it still shows when the host is full screen) and the tracker→engine→dispatcher wiring in `App.tsx`.
- [ ] **Step 4: Run** `npm run lint`, `npm test`, `npm run e2e`. Expected: all pass.
- [ ] **Step 5: Commit** `feat: wire gestures to the app`.

### Task 6: Two-finger scroll for the file bar

**Files:**
- Create: `src/gestures/scroll.ts`, `tests/unit/gestures/scroll.test.ts`
- Modify: `src/gestures/engine.ts`, `src/gestures/thresholds.ts`, `src/ui/dispatch.ts`, `tests/unit/ui/dispatch.test.ts`, `src/ui/Sidebar.tsx`

**Interfaces:**
- Produces: `twoFingerScrollRecognizer(): Recognizer`: index and middle extended, ring, pinky and thumb curled; emits `scroll` with `dy` = change in the two-fingertip midpoint y since the last event (frame heights). `SCROLL_GAIN = 2`. Dispatcher scrolls the element with `[data-gesture-scroll]` under the pointer position, falling back to the sidebar list.

- [ ] **Step 1: Write tests:** moving the pose down 0.1 emits `dy ≈ +0.1`; an open palm emits nothing; leaving the pose stops events; dispatcher scrolls a `[data-gesture-scroll]` element's `scrollTop`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** both.
- [ ] **Step 4: Run** `npm test` and `npm run lint`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: two-finger scroll`. Then run the review and fix findings.

### Task 7: Zoom: two-finger spread and two-fist

**Files:**
- Create: `src/gestures/spread.ts`, `tests/unit/gestures/spread.test.ts`
- Modify: `src/gestures/engine.ts`, `src/gestures/thresholds.ts`, `src/ui/dispatch.ts`, `tests/unit/ui/dispatch.test.ts`

**Interfaces:**
- Produces: `spreadRecognizer(): Recognizer` (index and middle tips distance relative to palm size; emits `zoom` with factor = ratio since the last event, spread = in) and `twoFistZoomRecognizer(): Recognizer` (both hands fists; uses `frame.twoHandDistance`; same factor rule). Two-fist is placed above all one-hand recognizers. Dispatcher: `zoom` → `handle.zoom(factor)`. `ZOOM_DEADBAND = 0.03` (ignore changes below this ratio).

- [ ] **Step 1: Write tests:** spreading index/middle from 0.5 to 1.0 of palm width gives factors whose product is ≈ 2; closing gives product < 1; a still hand gives no events; a pinch hand does not zoom; two fists moving apart emit zoom > 1 and no single-hand events; one of the two fists vanishing stops zoom events.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** both and the dispatcher case.
- [ ] **Step 4: Run** `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: zoom gestures`.

### Task 8: Fist drag to pan

**Files:**
- Create: `src/gestures/fist.ts`, `tests/unit/gestures/fist.test.ts`
- Modify: `src/gestures/engine.ts`, `src/gestures/thresholds.ts`, `src/ui/dispatch.ts`, `src/viewers/image.ts`, `src/viewers/pdf.ts`, `tests/unit/ui/dispatch.test.ts`, `tests/e2e/viewers.spec.ts`

**Interfaces:**
- Produces: `fistRecognizer(): Recognizer` (this task: moving fist emits `pan` with `dx,dy` = wrist movement since the last event in frame widths; `FIST_MOVE = 0.01` per frame ignores jitter). `pan?(dx, dy)` on image (scroll the zoomed image; clamp so the image cannot leave the view) and pdf (scroll the page canvas holder). Dispatcher: `pan` → `handle.pan?.(dx, dy)`.

- [ ] **Step 1: Write tests:** a fist moving right 0.1 emits pan with `dx ≈ 0.1`; a still fist emits no pan; open palm emits nothing; dispatcher calls `pan` on the handle; e2e: zoom the image with `__handle.zoom(3)`, call `pan(0.2, 0)`, assert the image's left offset changed and stayed inside its bounds.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** all of it.
- [ ] **Step 4: Run** `npm test`, `npm run e2e`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: fist drag pans`.

### Task 9: Fist held still plays or pauses

**Files:**
- Modify: `src/gestures/fist.ts`, `src/gestures/thresholds.ts`, `src/ui/dispatch.ts`, `src/viewers/video.ts`, `src/viewers/video-link.ts`, `tests/unit/gestures/fist.test.ts`, `tests/unit/ui/dispatch.test.ts`, `tests/e2e/viewers.spec.ts`

**Interfaces:**
- Produces: `fistRecognizer` also emits one `playpause` after `FIST_HOLD_S = 2` of the fist being still (movement under `FIST_MOVE`), and not again until the fist opens. The timer does not start until the fist has been still for `FIST_SETTLE_S = 0.4` after a palm-to-fist change. `playPause?()` on video (HTMLMediaElement) and video-link (YouTube/Vimeo/direct players).

- [ ] **Step 1: Write tests:** still fist for 2.1 s → one `playpause`; 1.9 s → none; fist that moves at 1.5 s restarts the count; holding longer than 2 s does not repeat; open→fist then still: the count starts after the settle time; e2e: `playPause()` toggles `video.paused` on sample.mp4.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test`, `npm run e2e`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: fist hold plays or pauses`. Then run the review and fix findings.

### Task 10: Full screen with palm and fist

**Files:**
- Modify: `src/gestures/fist.ts`, `src/gestures/thresholds.ts`, `src/ui/dispatch.ts`, `src/App.tsx`, `src/ui/fullscreen.ts`, `tests/unit/gestures/fist.test.ts`, `tests/unit/ui/dispatch.test.ts`, `tests/e2e/layout.spec.ts`

**Interfaces:**
- Produces: `fistRecognizer` emits `fullscreen {on:true}` when a fist becomes an open palm and `{on:false}` when an open palm becomes a fist; each needs the first pose held for `POSE_HOLD_S = 0.3` and the change to finish within `POSE_CHANGE_S = 0.5`. Dispatcher calls `deps.fullscreen(on)`.
- Fallback (ruling): browsers refuse `requestFullscreen` without a user click, so a gesture cannot start it. `App` tries the API; if it rejects, it enters "app full" (sidebar and footer hidden, viewer edge to edge in the window; `fs` state true). Exiting gestures work for both. Tell the user: F11 in the browser gives true full screen.

- [ ] **Step 1: Write tests:** fist (0.3 s) then open palm within 0.5 s → `fullscreen on`; palm then fist → `fullscreen off`; open palm that stays open → nothing; fist→palm slower than 0.5 s → nothing; App: with the API rejecting, the gesture still hides the sidebar and footer, and `off` shows them again (e2e, `layout.spec.ts`).
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** both pieces; `useKeyboard` Esc and F still work in both modes.
- [ ] **Step 4: Run** `npm test`, `npm run e2e`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: full screen by gesture`.

### Task 11: Thumbs: confirm, volume, file bar

**Files:**
- Create: `src/gestures/thumb.ts`, `tests/unit/gestures/thumb.test.ts`
- Modify: `src/gestures/engine.ts` (thumb above the fist and pinch recognizers), `src/gestures/thresholds.ts`, `src/ui/dispatch.ts`, `src/viewers/video.ts`, `src/viewers/video-link.ts`, `tests/unit/ui/dispatch.test.ts`, `tests/e2e/viewers.spec.ts`

**Interfaces:**
- Produces: `thumbRecognizer(): Recognizer`. Thumb extended and pointing up (tip above landmark 2 by more than `THUMB_UP = 0.8` of palm width), others curled. Quick (under `THUMB_TAP_S = 0.8`) → `confirm`. Held longer → `volume` with `delta` = +0.05 per `VOLUME_STEP_S = 0.25` (thumb down: −0.05) until released. Thumb up moving right by `0.2` within `1 s` → `sidebar` (and no `confirm`). `volume?(delta)` on video and video-link. Dispatcher: `confirm` → click the highlighted target, else the primary footer control; `sidebar` → `deps.toggleSidebar()`.

- [ ] **Step 1: Write tests:** thumb up for 0.4 s then release → one `confirm`; held 1 s → at least 2 `volume` events with positive delta, no `confirm`; thumb down held 1 s → negative deltas; thumb up swiped right 0.25 → one `sidebar`, no `confirm`; fist or open palm → nothing; dispatcher: `sidebar` calls `toggleSidebar`; e2e: `volume(0.1)` raises `video.volume` by 0.1 and clamps at 1.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test`, `npm run e2e`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: thumb gestures`.

### Task 12: Replay fixtures, thresholds, docs

**Files:**
- Create: `tests/fixtures/hands/*.json` (the user's "Copy frame JSON" captures: fist, point, pinch, thumb up, swipe), `tests/unit/gestures/replay.test.ts`
- Modify: `src/gestures/thresholds.ts`, `vault/progress.md`, `vault/memory.md`, `CLAUDE.md`

- [ ] **Step 1: Write `replay.test.ts`:** for each fixture, feed its frames to `createGestureEngine(defaultRecognizers())` and assert the expected event types (point → `pointer`, pinch → `choose` after the double-pinch wait, fist → none, thumb up → `confirm`, swipe → `swipe`). Skip a fixture that is not there yet.
- [ ] **Step 2: Run.** Expected: the cases with a fixture present PASS or show which threshold to change.
- [ ] **Step 3: Check the fist capture:** it must not produce `choose`, `open`, `options` or a drag (a fist may look like a pinch); if it does, tighten `pinchShape` in `pinch.ts`. Then tune `thresholds.ts` against the real captures. Record each changed value and why in `vault/memory.md`.
- [ ] **Step 4: Run** `npm run lint`, `npm test`, `npm run e2e`. Expected: all pass.
- [ ] **Step 5: Update docs** (`vault/progress.md` current step, `CLAUDE.md` architecture and file list) and commit `docs: gesture control done`. Then run the final review and fix findings.
