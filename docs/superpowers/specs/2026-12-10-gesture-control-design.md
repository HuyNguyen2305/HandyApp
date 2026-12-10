# Gesture control (Phase 2, step 5): design

Status: draft, waiting for the user's approval. Gesture list: `vault/gestures.md`. Foundation: `2026-12-10-hand-tracking-foundation-design.md`.

## Goal
Turn the `HandFrame` stream (hands, sides, fingers, pinch, velocity, two-hand distance) into app actions: pointer, choose/open/menu, drag/scrub, scroll, swipe files, zoom, pan, full screen, play/pause, volume, file bar. Every action goes through `ViewerHandle` or a UI command. Gestures never touch a viewer's DOM.

## Non-goals
No "engage" gesture or accidental-trigger guard (the user's decision). No custom gesture editor (Gesture Studio is later). No Rust.

## Approaches
- **A. One recognizer per gesture group, plus an arbiter (recommended).** Small modules (pointer, pinch, swipe, grip, spread, thumb), each a pure function of frames that emits events. An arbiter lets one group own a hand at a time, by priority. Easy to test with recorded frames.
- **B. One big state machine per hand.** Fewer files, but 17 gestures in one switch is hard to test and tune.
- **C. Generic rule table (data-driven).** Flexible, but the timing rules (hold, double, drag-vs-hold) do not fit a table well.

Chosen: A.

## Design
**Engine** (`src/gestures/`, plain TS, no React): `createGestureEngine()` takes `HandFrame`s and emits `GestureEvent`s (`{type, hand, ...}`). Constants (thresholds, times) live in one `thresholds.ts`, tuned on real captured frames.

**Decisions the user approved (2026-12-10):**
1. Zoom (11, 12) is **index + middle spreading/closing**. Pinch stays thumb + index. Scroll (6) is index + middle moving up/down.
2. "Palm grip" is a **closed fist**. Drag/move (13) = fist **moving**. Play/pause (14) = fist held **still** 2 s.
3. The 2 s fist timer starts only after the hand has been still. A palm-to-fist change (10) does not start it.
4. "Choose" (2) waits ~0.35 s for a second pinch (double pinch = open, 3). Hand moves before 3 s = drag/scrub (5). Still for 3 s = more options (4).
5. Thumb up, quick = confirm (15). Hold up/down = volume (16). Thumb up + swipe right = toggle the file bar (17); the same swipe toggles it back.

**Arbitration (priority, highest first):** two-hand zoom, thumb gestures, fist (grip/drag/hold/palm-fist), pinch family, two-finger (scroll/zoom), whole-hand swipe, point. A hand owned by a higher group does not feed lower ones. Swipe needs an open palm moving fast; drag needs a fist; so the two do not clash.

**Pointer:** index fingertip, mirrored, one-euro smoothed (already in hand-model), mapped to the screen. An overlay dot shows it. The element under it gets a highlight (`elementFromPoint`, only items marked as targets). Choose = click on that element; open = double click; options = context menu.

**ViewerHandle additions** (each viewer implements what makes sense; others ignore): `pan(dx, dy)`, `scroll(dy)`, `volume(delta)`, `playPause()`. Zoom, next/prev, goTo and position already exist. Scrubbing uses `goTo`/`position`.

**UI commands:** full screen (exists), file bar toggle, "more options" menu, confirm.

**Settings:** a gestures on/off switch next to Range; thresholds are not user-facing yet.

## Build order (review after every 3 steps)
5a pointer + pinch family (1-5) and the engine skeleton + arbiter.
5b swipes (7, 8) + two-finger scroll (6) + `scroll()` on viewers.
5c zoom (11, 12, two-hand) + fist drag (13) + `pan()` on viewers.
5d full screen (9, 10), play/pause (14), thumbs (15-17), `volume()`/`playPause()`.
Each group: recorded frame fixtures first (the user saves "Copy frame JSON" for fist, point, pinch, thumb up, swipe), failing test, then code.

## What is left to the builder
Exact thresholds and timings (tuned on fixtures); overlay styling (use tokens); which viewers support pan/scroll (image, pdf, epub zoom+pan; text/code scroll; video/video-link volume + play/pause).

## Risks
Thresholds tuned on one person's hands and one laptop webcam. Reduce this with fixtures from the user and a later Settings page for sensitivity.
