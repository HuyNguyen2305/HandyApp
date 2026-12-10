# Progress

Read this first in every session. It says which step we are on, what to do next and what comes after. The full detail of each step (files, interfaces, test cases) is in `docs/superpowers/plans/2026-12-09-hand-remote-app-plan.md` under "Task N". For rules see [[CLAUDE]], and for business logic see [[memory]].

## ▶ Current step: gesture redo built (2026-12-10); waiting for the user's try and recordings

- **Why:** on the user's real hand the V read as pointing and the whole-hand swipe never fired; gestures overlapped. The user: "start from scratch. Hand motions that are not overlap with each other and the delay time between them."
- **Built** on `phase-2-plan` (not merged, not pushed): the set in [[gestures]] under "New set". Design `docs/superpowers/specs/2026-12-10-gesture-redo-design.md`, plan `docs/superpowers/plans/2026-12-10-gesture-redo-plan.md`. MediaPipe's trained gesture model (`gesture_recognizer.task`, committed) plus our rules for pinch, three fingers and the L; one engine (lock 0.3 s, fire, rest). Lint, 137 unit and 44 e2e tests pass; tested with synthetic shapes and events, **not yet with a real hand**.
- **Next:** the user tries it (gestures on in Settings; Ctrl+Shift+R) and records each shape on http://localhost:2305/check.html (throwaway, `check.html` + `scratch/check.ts`, never committed), then saves `hand-recordings.json` as `tests/fixtures/hands/hand-recordings.json`; `replay.test.ts` then checks every shape. Watch: L vs thumbs up, three fingers vs V, pinch vs fist; the frame rate in Settings (the model's classifier runs on the CPU).
- **Change (2026-12-10):** the user found V sideways hard for the file, so the file is now a two-finger point (index and middle out, held together; one hand) moved left / right; V keeps only the file bar (up / down). Our rule tells them apart by the tip gap (`TOGETHER` 1.6 in `hands/shape.ts`, a first guess). Record "Two-finger point" and "V" on the check page to tune it.
- Deferred: `ViewerHandle.targets()` / `SnapTarget` have no caller (none before the redo either).

## Before the redo: Phase 2 step 5 built (gesture control)

- Built on branch `phase-2-plan` (not merged, not pushed). Foundation plan: `docs/superpowers/plans/2026-12-10-hand-tracking-foundation-plan.md`. Gesture plan: `docs/superpowers/plans/2026-12-10-gesture-control-plan.md`; design `docs/superpowers/specs/2026-12-10-gesture-control-design.md`; the user's list is `vault/gestures.md`.
- **What works (tested with synthetic hands and, for the app wiring, with events sent to the dispatcher in a real browser):** pointer and highlight, choose / open / options, drag-to-scrub, swipes (left = previous, right = next, up/down = scroll), two-finger scroll of the file bar, two-finger spread zoom, two-fist zoom, fist drag pans, fist held 2 s plays/pauses, fist<->palm toggles full screen (falls back to a window-filling mode when the browser refuses), thumb up confirm, thumb hold volume, thumb up + swipe right toggles the file bar.
- **Gestures are off by default:** tick "Control with hand gestures" in Settings; that turns the camera on.
- **First real try (2026-12-10):** worked but was hard to trigger and slow. Fixed: hand detection now on the GPU (5 -> 22 frames/s on the user's laptop), smoothing lag 130 ms -> 11 ms, swipes no longer flattened, and a 1 s pause after each finished gesture (the user's idea). Needs a second try.
- **Third try (2026-12-10):** "takes a very long time to respond, I don't know if it is working". Fixed two gestures that never fired (pinch tap, palm to fist), the review findings, added the feedback overlay, and the user's rule that the hand relaxing after an expanding gesture is not read. Needs a fourth try.
- **Fourth try (2026-12-10):** "only works the first time; real time, no delay; smooth zoom". Removed the 1 s pause, made every gesture repeat, click on release, fist-to-palm toggles, smooth two-finger zoom, PDF zoom without blanking. Needs a fifth try.
- **Fifth round (2026-12-10):** thumb + index zoom (the user's natural motion), thumbs up = click + confirm, pinch only drags, gesture 10 dropped. Needs a try; ask for "Copy frame JSON" of an L-hand at rest and the middle of a slow zoom.
- **Review of the fifth round (2026-12-10):** fixed: letting go of a drag halfway zoomed in (spread now uses the drag's PINCH_ON/PINCH_OFF); the thumbs-up click with two hands in view (hover per hand); a second thumbs up after opening a dialog. Ruled: the zoom out while closing onto the index is inherent (capped by a test at 0.6x).
- **Sixth round (2026-12-10):** fist to palm toggles full screen again for a fist raised into view (a regression from the review); zoom is three fingers (thumb, index, middle) opening and closing; thumb and index alone no longer zoom. Needs a try; "Copy frame JSON" of a closed and an open three-finger shape and of a relaxed two-finger pinch would tune BLOOM_TOUCH.
- **Seventh round (2026-12-10):** three fingers opening zoom in, thumb and index closing zoom out (one way each), only a three-finger grip drags; `pinch.ts` is now `grip.ts`. Needs a try; check in the overlay that a real fist says "Fist" and a real grip says "Grip", and send "Copy frame JSON" of both.
- **NOT yet verified with real hands:** every threshold in `src/gestures/thresholds.ts` is a first guess. Next: the user tries each gesture and sends "Copy frame JSON" captures (fist, point, pinch, thumb up, open palm) saved as `tests/fixtures/hands/<name>.json`; `tests/unit/gestures/replay.test.ts` then checks them (it skips what is missing). Check especially that a real fist is not read as a pinch (`pinchShape` in `pinch.ts`).
- **Open questions for the user:** (1) what should "more options" (hold pinch) show? Today it only sends a `contextmenu` event, nothing shows. (2) choose and open both click today; what should open do differently? (3) swipe left/right now changes the previous/next **file**, as your list says; pages of a file are reached only by pinch-hold-move (scrub). Do you also want swipes to turn pages? Flip the direction in `dispatch.ts` if it feels backwards. (4) Camera status for gestures shows only as a notice when it fails.
- Review rule: Phase 2 step 5 is reviewed in groups (tasks 1-3, 4-6, 7-9) and once over the whole branch (`/code-review high`); its findings are fixed.
- Untested without a network: YouTube and Vimeo play/pause and volume. Deferred minors are in the log below.
- Open: connect Cloudflare Pages (optional); merge `phase-2-plan` (the user decides).

## How to work a step

**Review rule:** after every 3 steps, run `ponytail-review` and `/code-review` on the diff since the last review and fix the findings. Steps 2-4 and 5-7 are reviewed. The next review is after the third Phase 2 step.

1. Read that step's "Task N" section in the plan.
2. Write the failing test first and run it to watch it fail.
3. Implement the smallest thing that passes (`ponytail`). For any UI, also use `impeccable` and `ui-ux-pro-max`.
4. Run `npm run lint`, `npm test` and `npx playwright test`. All must pass.
5. Run `ponytail-review` on the diff and `ponytail-audit` for dead code and dead files, and fix what they find.
6. Commit on the current step branch with the step's commit message. Open a pull request into `main` (one branch per push; see the memory note about criss-cross merges).
7. Update this file: tick the step, move **Current step** to the next one, and add a dated log line. Put new rules or decisions in `memory.md`.

## Phase 1: app without gestures (mouse and keyboard). Do the steps in order.

- [x] **Step 1: Skeleton, tokens, start screen, CI.**
  - Files: `src/main.tsx`, `App.tsx`, `styles/tokens.css`, `ui/StartScreen.tsx`, `.github/workflows/ci.yml`.
  - Done-test: `tests/e2e/smoke.spec.ts` passes. It's on `phase-1` at `7e1a9e5`.
- [x] **Step 2: Kind detection and session store.**
  - Files: `src/session/{kinds,session-store,video-link}.ts`.
  - Done-test: the unit tests in `tests/unit/session/` pass. That covers kinds by extension, add-in-order and select-last, re-adding selects the existing entry, removing selects next/prev/none, and folder entries are skipped.
  - Verified 2026-12-09: lint clean, 10/10 unit tests, e2e smoke 1/1.
- [x] **Step 3: App layout, keyboard, true full screen.**
  - Files: `src/ui/{Sidebar,Footer,ViewerHost}.tsx`, `ui/useKeyboard.ts`, `ui/fullscreen.ts`.
  - Done-test: `tests/e2e/layout.spec.ts`. After opening `sample.pdf`, the footer shows `1 / 3`, and ArrowRight changes it to `2 / 3`. The sidebar collapses to 68 px. `F` puts the viewer element in `document.fullscreenElement` and hides the sidebar and footer. Leaving full screen any way (Esc or `document.exitFullscreen()`) restores the layout.
- [x] **Step 4: Viewer contract, registry; PDF, image, video and unsupported viewers.**
  - Files: `src/viewers/{contract,registry,pdf,image,video,unsupported}.ts`.
  - Done-test: in e2e, the PDF reports `1 / 3`, clamps at both ends and renders lazily. `fake.pdf` shows the unsupported card. The video label is `0:00 / 0:02`. `destroy()` revokes object URLs.
- [x] **Step 5: Code, markdown/text and EPUB viewers.**
  - Files: `src/viewers/{code,text,epub}.ts`.
  - Done-test: `sample.rs` is highlighted with Shiki, and `next()` jumps between functions with the label `fn 2 / N`. Nothing is `contenteditable`. Text pages by screen height. The EPUB count equals its spine length.
- [x] **Step 6: Video links.**
  - Files: `src/session/video-link.ts` (`parseVideoLink`), `src/viewers/video-link.ts`, `src/ui/PasteLinkDialog.tsx`.
  - Done-test: these all resolve to the same YouTube id: `youtu.be/ID?t=42` (with `startSeconds: 42`), `watch?v=ID&list=…`, `m.youtube.com` and `/shorts/ID`. A Vimeo URL gives a Vimeo id, a `.mp4` URL is direct, and junk gives `null`. YouTube errors 101/150 show "This video can't be played outside its site" with an "Open on YouTube" link.
- [x] **Step 7: Settings panel and profile.**
  - Files: `src/settings/profile.ts`, `src/ui/SettingsPanel.tsx`.
  - Done-test: the defaults are right. Save→load and export→import round-trip. Importing `{version:2}` or bad JSON throws and leaves the stored profile unchanged. The Desktop/Projector buttons set `aria-pressed`.
- [x] **Phase 1 wrap-up.** Done; merged. Cloudflare Pages is still optional and open.
  - A full `ponytail-audit`.
  - Connect Cloudflare Pages (build `npm run build`, output `dist`).
  - Merge the work into `main` through one pull request from the current step branch. `origin/main` has the merge commit of PR #4, so merge `origin/main` into the branch first. `phase-1` is stale and is not used.

## Learnings (read before Steps 3–4)

- **Step 3 needs Step 4's `ViewerHandle`.** Either build the contract and the PDF viewer alongside Step 3, or use a stub handle until Step 4.
- **Viewer behaviour tests belong in Playwright e2e,** not Vitest, because pdf.js, video and the Fullscreen API need a real browser. Vitest + jsdom is for pure logic only.
- **Create these fixtures in `tests/fixtures/` when Step 3 or 4 needs them:**
  - `sample.pdf` (3 pages)
  - `sample.png`
  - `sample.mp4` (2 s)
  - `sample.rs`
  - `sample.md`
  - `sample.epub`
  - `fake.pdf` (plain text, not a real PDF)
  - `sample.bin` (random bytes)
- **The session store calls `detectKind()` without reading bytes,** so a file with an unknown extension gets kind `unsupported`. The unsupported viewer then sniffs the first bytes and shows the file as text if it is valid UTF-8 with no NUL bytes.
- **`add(files)` returns the number of folder entries it skipped.** The UI shows a notice when that is more than 0.

## Phase 2: hand gestures (not started; only after every Phase 1 function works well)

1. Hand tracking with MediaPipe in a Web Worker
2. TypeScript gesture engine (Rust optional later)
3. Snap targets and two-hand highlights
4. Rules table
5. Gesture Studio and calibration
6. Projector-view tuning

## Open questions

- Should there be a `.pptx` viewer, or should users keep exporting to PDF?

## Log

- **2026-12-10 (two-finger point):** new shape `twoPoint` (index and middle out and together, our own rule before the model's label); moved sideways it changes the file. V sideways now does nothing. The check page shows the tip-gap number and records the new shape.
- **2026-12-10 (gesture redo):** the user asked to start the gestures from scratch. Agreed a new set (no pointer, one thing per gesture, shape then move, rest between gestures) on MediaPipe's trained gesture model; built it as one engine (`hands/shape.ts`, `gestures/engine.ts`) replacing the eight recognizers; dropped the pointer, confirm, scrub, the dot and ring, and the viewer `scroll` method. 137 unit and 44 e2e tests pass.
- **2026-12-10 (Phase 2 foundation):** worker (classic iife, built by `scripts/copy-mediapipe.mjs`), tracker with injectable deps, hand model (mirror fix, two-hand sides by position, single-hand side kept through label flicker, one-euro smoothing), describer (fingers, pinch, velocity, two-hand distance), `reach` per mode, debug view. Review fixed: start-after-stop, unguarded `play()`, label flicker. Deferred minors: worker silent frame drop can freeze `busy`; stale frame stays copyable after errors; playwright `testIgnore` regex matches absolute paths; 5 MB text cap is slow (2-13 s). 73 unit and 34 e2e tests pass.
- **2026-12-10 (`ponytail-audit`):** all 9 findings fixed. PDF and image zoom work (children centre with `margin:auto`; the PDF canvas has no size cap; the image is resized, not transformed); text and code read at most 5 MB; Shiki loads only the grammars `kinds.ts` can send (dist 13 MB to 6 MB, 328 to 54 files); the Content-Security-Policy lives in `vite.config.ts` (served by preview, emitted as `dist/_headers`, e2e runs under it); e2e builds with `--mode e2e`, which exposes `window.__handle`; dropped `@types/vimeo__player` and `--passWithNoTests`; README written; YouTube polling notifies only on change (no test). 38 unit and 30 e2e tests pass.
- **2026-12-10 (`/code-review` of Steps 5-7):** 10 findings, 9 fixed. Text viewer reaches a short last page; `t=1m30s` start times; YouTube players are destroyed on embed errors and other errors fall back to the unsupported card; EPUB only moves when the chapter reads, with guards for `%` names and missing manifest ids; camera ids hidden until permission; export revokes its URL late; a slow profile load no longer overrides an earlier change (no test). Not changed: the `code.ts` fallback chain and regex limits (documented shortcut). 38 unit and 27 e2e tests pass.
- **2026-12-10 (review of Steps 5-7):** `ponytail-review` found 12 issues; all fixed with tests first. EPUB: CSP blocks network, `../` hrefs resolve, stale chapter reads dropped. Code viewer: follows hand scrolling, plain text above 1 MB, top-level arrow functions count. Video links: YouTube start-up timeout (10 s), Vimeo player destroyed on failure. Settings button in the sidebar; keys ignored inside dialogs; the profile DB connection closes after each use. 32 unit and 24 e2e tests pass. `/code-review` not yet run.
- **2026-12-10 (Step 7):** `settings/profile.ts` (idb, validated import) and `SettingsPanel` (view toggle, camera list loaded when the panel opens, export/import). App loads the profile at start and saves `sidebarOpen` and `view` changes. Settings opens only from the start screen. `view` is stored but changes nothing yet. 31 unit and 16 e2e tests pass.
- **2026-12-10 (Step 6):** `parseVideoLink`, video-link viewer (YouTube IFrame API, `@vimeo/player`, direct `<video>`; next/prev = ±10 s), `PasteLinkDialog`, sidebar and start-screen entry points on `step-4-viewers`. The YouTube error e2e uses a faked `iframe_api`; real YouTube and Vimeo playback were not tested. `t=1m30s` style start times are not parsed. 24 unit and 15 e2e tests pass. Review after Step 7.
- **2026-12-10 (Step 5):** code (Shiki, `fn n / N` jumps via keyword scan), text/markdown (paged by screen height, markdown shown as plain text), EPUB (jszip, sandboxed iframe, no book images/CSS) on `step-4-viewers`; fixtures sample.rs, sample.md, sample.epub added; lint, unit and 12 e2e tests pass. ponytail-review not yet run.
- **2026-12-09 (review fixes):** fixed the 11 review findings on `step-4-viewers`: store sniffs unknown files (so `add` is async), PDF refits on resize/full screen, folder notice, per-mount viewer slot (fixes a switch race), lazy pdf.js, self-hosted fonts, keyboard is Left/Right only, untracked tsbuildinfo and obsidian workspace, dropped two unused deps and Welcome.md. 16 unit and 9 e2e tests pass.
- **2026-12-09 (Step 4):** contract, registry, PDF (single-page render, pdfjs-dist), image, video, unsupported on `step-4-viewers`; lint, 13 unit and 6 e2e tests pass. Fixtures added: sample.png, sample.mp4, fake.pdf. Not covered by tests: object-URL revoke on destroy, zoom. The PDF chunk is over 500 kB; consider lazy `import()` of the pdf viewer.
- **2026-12-09 (Step 3):** layout, keyboard, full screen on `step-3-layout`; lint, 10 unit and 2 e2e tests pass. Added `tests/fixtures/sample.pdf` (3 pages).
- **2026-12-09 (later):** Step 2 reviewed and merged with `chore/vault-and-gitignore`; lint, 10 unit tests and e2e smoke pass. Now on Step 3.
- **2026-12-09:**
  - Wrote the plan.
  - Step 1 is on `phase-1`. Step 2 is built on `step-2-session-store` and not merged.
  - Verified local setup: `npm install` is clean, the smoke e2e test passes 1/1, and there are no unit tests on `phase-1` yet.
  - Added `CLAUDE.md`, `memory.md` and `progress.md`.
