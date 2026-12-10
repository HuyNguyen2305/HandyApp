# Gesture redo: design

Date: 2026-12-10. Status: waiting for the user's approval. Replaces the gesture part of `2026-12-10-gesture-control-design.md`; hand tracking (camera, worker, hand model) stays.

## Why

On the user's real hand the old set failed: a V read as pointing, the whole-hand swipe never fired, and gestures overlapped (a pinch closing, a grip, a pointing thumb relaxing). Every threshold was tuned on simulated hands. The user: "start from scratch. Hand motions that are not overlap with each other and the delay time between them."

## Goals, non-goals, anti-goals

- Goals: every gesture is a shape no other gesture shares; a clear wait between gestures; repeats still work; the screen shows what the app sees.
- Non-goals: an on-screen pointer, clicking buttons by hand (dialogs are opened and closed with the mouse), custom-trained models.
- Anti-goal: a gesture that fires while the hand relaxes or changes shape. The old set did this.

## Approaches

- **A. MediaPipe's trained gesture model (chosen by the user).** `GestureRecognizer` names open palm, fist, point (index up), V, thumbs up, thumbs down and "I love you", trained on many hands. Our own rules add pinch, three fingers and the L.
- B. Our own rules for every shape, tuned on recordings. Not chosen: it is the approach that failed on the user's hand, and it needs many recordings.
- Training our own model: not considered further; it needs Python and many recordings.

## The set (agreed with the user)

| Shape | Kind | What it does |
|---|---|---|
| One open palm, or no hand in view | rest | Re-arms the hand |
| Point (index up), move left / right | move | Previous / next page |
| Point, move up / down | move | Full screen on / off |
| Two-finger point (index and middle together), move left / right | move | Previous / next file (changed by the user the same day: V sideways was hard to use) |
| V, move up / down | move | Open / close the file bar (sideways: nothing) |
| Fist, move | drag | The file follows the hand (scrolls a long document); on a video, sideways moves through it |
| Pinch (thumb and index tips touching), held | hold | Zoom out at a steady pace |
| Three fingers out (thumb, index, middle apart), held | hold | Zoom in at a steady pace |
| Two open palms, apart / together | pair | Zoom in / out with the distance |
| Thumbs up / down, held | hold | Volume up / down, a step every 0.5 s |
| L (thumb up, index sideways), held | once | Play / pause |

"I love you" is not used.

## Timing: lock, fire, rest (the delay)

Per hand; either hand works, and each hand has its own state.

1. **Lock.** A shape seen without a break for `LOCK_S` 0.3 s locks. Until then nothing happens.
2. **Fire.**
   - A move gesture fires once, when the wrist has travelled `MOVE_DIST` 0.08 of the frame from where it locked, along one axis at least 1.5 times the other.
   - A hold gesture runs while the shape stays locked.
   - The L fires once on lock.
   - Drag runs while the fist stays locked.
3. **Spent.** After any gesture the hand is spent. Nothing fires until it rests.
4. **Rest.** One open palm locked (0.3 s), or the hand out of view for 0.3 s, re-arms the hand. This rest is the wait between gestures. Repeating a page turn means point, move, open the palm, then point and move again.
5. **Blur.** While a hand moves, the model's label can drop to "None" or flicker. A locked shape stays locked through up to `LOSS_GRACE_S` 0.3 s without its label. It ends at rest, or when a different shape locks.
6. **Confidence.** A model label scoring below 0.55 counts as "None". "None" is never rest.
7. **Two palms.** When both hands are locked open palms, the zoom follows the distance between the wrists. Below a deadband of 2% of that distance, nothing zooms.

Starting values:
- `LOCK_S` 0.3 s, `LOSS_GRACE_S` 0.3 s, `MOVE_DIST` 0.08, model score 0.55.
- Zoom pace 1.25× per second, as `exp(ln 1.25 · dt)` from frame times, so speed does not depend on the frame rate.
- Volume step 0.05.
- Video drag: the full frame width is the whole video, the same as the old scrub.

All of these get tuned on the user's recordings.

## Feedback

The hand readout under the viewer shows, per hand, three states:
- **seen:** the shape name, dimmed;
- **locked:** the name in the hand's colour, which tells the user they can move now;
- **spent:** "open palm to go again".

The gesture name ("Next page") shows for 1.2 s as today. No dot or ring.

## How it is built

- **Worker:** `GestureRecognizer` replaces `HandLandmarker`. It calls `recognizeForVideo`, through a thin adapter for `createDetector`. Each `RawHand` carries its own model label, score and world landmarks, attached in the worker so they stay with their hand through the hand model's filtering and sorting. `gesture_recognizer.task` is committed; `hand_landmarker.task` goes.
- **Classifier** (`src/hands/shape.ts`): a pure function. It takes the model label and score, the world landmarks and the image landmarks, and returns a `Shape`. Pinch, three fingers and L are checked first; the rules are the check page's, `scratch/check.ts`. The describer becomes this classifier plus `twoHandDistance`. `fingers`, `pinch` and `velocity` go.
- **Engine** (`src/gestures/engine.ts`): one state machine over per-hand `{ shape, wrist, time }`. It replaces all eight recognizers and is unit-tested with shape sequences.
- **Events:**
  - `page ±1`, `file ±1`, `fullscreen on/off`, `sidebar open/close`;
  - `drag dx dy`, `zoom factor`, `volume delta`, `playpause`.
- **Dispatcher:**
  - Loses the pointer, confirm, scroll and scrub paths.
  - Full screen uses `setFullscreen(true/false)`.
  - The file bar gets `setSidebar(open)`.
  - Drag calls the viewer's `pan`. `video.ts` and `video-link.ts` get a `pan` that seeks by dx, so the dispatcher never needs to know the kind.
- **UI:**
  - The dot and ring leave `GestureLayer` and `aim`.
  - `HandDebugView` shows the shape name.
  - `data-gesture-*` attributes that nothing reads any more are removed.
- **Tests:**
  - Unit tests for the classifier (synthetic landmarks for pinch, three fingers and L) and the engine (shape sequences).
  - `replay.test.ts` reads the check page's `hand-recordings.json` from `tests/fixtures/hands/` and skips when it is missing.
  - The old recognizer tests go.
  - The e2e gesture specs move to the new events.
  - `check.html` and `scratch/` are never committed.

## Known limits

- Two raised palms always zoom; resting is one palm or lowered hands.
- A gesture cannot make the browser itself full screen, only fill the window; F11 is still needed for the whole screen.
- Point means index up; a sideways index is not a point.
- Text and EPUB files have no drag (no `pan` today).
- The pinch, three-finger and L rules are first guesses until the user's recordings tune them.
- The classifier part of the model runs on the CPU, so the frame rate is measured again on the user's laptop after the swap.

## Left to the builder

File layout inside `src/gestures/` and `src/hands/`, and test names. Exact overlay styling uses the existing tokens.
