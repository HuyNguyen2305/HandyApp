# Memory: architecture, business logic, decisions

Long-lived knowledge about Hand Remote. Update it when a rule or decision changes. See [[CLAUDE]] for the build rules and [[progress]] for status.

- Design doc: https://claude.ai/artifact/T3FjsHi2WcrxPyWqYamihK
- UI design canvas: https://claude.ai/artifact/8cmTPhGsKLwKPXPz1EzJ4d
- Build plan: `docs/superpowers/plans/2026-12-09-hand-remote-app-plan.md`

## Architecture

React UI over three plain-TypeScript modules with no React inside them:

1. **Session store** (`src/session/`) holds the files and links opened this session, in memory only.
2. **Viewer registry** (`src/viewers/`) has one plug-in per file kind behind one `ViewerHandle` contract. `viewerFor(kind)` falls back to `unsupported`.
3. **Settings** (`src/settings/profile.ts`) is the IndexedDB profile with JSON export/import.

```
input (keyboard | footer buttons | gestures in Phase 2)
        │
        ▼
  ViewerHandle: position() next() prev() goTo(i) zoom(f) targets() onChange(fn) destroy()
        │
        ▼
  viewer for the selected SessionItem (pdf, image, video, video-link, code, text, epub, unsupported)
```

Gestures in Phase 2 call the same `ViewerHandle` methods that the keyboard and footer call now, so no Phase 1 code is throwaway.

Key types:
- `Kind = 'pdf' | 'image' | 'video' | 'video-link' | 'code' | 'markdown' | 'text' | 'epub' | 'unsupported'`
- `SessionItem = { id, name, kind, source: File | VideoLink }`
- `VideoLink = { provider: 'youtube' | 'vimeo' | 'direct'; id?; src?; startSeconds?; original }`
- `Position = { index, count, label }`
- `SnapTarget = { id, rect, role: 'page' | 'link' | 'control' | 'block' }`
- `Profile = { version: 1, view: 'desktop' | 'projector', cameraId: string | null, sidebarOpen: boolean }`

## Business logic

**Kind detection** (`detectKind(name, mime, head?)`)
- The extension decides first and the MIME type second.
- Code extensions: `rs ts tsx js jsx py go java c cpp h cs rb php swift kt sql sh json yaml toml html css`.
- `md` is `markdown`.
- An unknown file is `text` if its bytes decode as UTF-8 with no NUL bytes; otherwise it is `unsupported`.
- `unsupported` shows a details card and never an error. A corrupt or mislabelled file (a `.pdf` that isn't a PDF) also gets the unsupported card, and the session keeps working.

**Session**
- Opening a file adds it and selects it. Several files are added in drop order and the last one is selected.
- The same file again (same name, size and lastModified) selects the existing entry instead of adding a duplicate.
- Folders (`type === ''`, `size === 0`, no extension) are skipped with a notice.
- Removing the selected item selects the next item, else the previous one, else returns to the start screen. Remove revokes the item's object URLs.

**Position and navigation**
- Every viewer reports `{ index, count, label }` and the footer shows the `label`, for example `3 / 12`, `1:12 / 3:24` or `fn 2 / N`.
- `next`/`prev` clamp at the ends and never wrap.
- In video (file or link), `next`/`prev` seek ±10 s.
- An image has `count: 1`, so `next`/`prev` do nothing.
- In code, `next`/`prev` jump between top-level functions. The function boundaries come from Shiki tokens plus a brace-depth scan, with no language server.
- PDF pages render lazily: only the visible page and its neighbours.

**Video links** (`parseVideoLink(input)`)
- `youtu.be/ID?t=42`, `youtube.com/watch?v=ID&list=…`, `m.youtube.com/watch?v=ID` and `youtube.com/shorts/ID` all resolve to the same YouTube id. `t=` becomes `startSeconds`.
- `vimeo.com/NUMBER` gives a Vimeo id, a URL ending in a video file (`.mp4` etc.) is `direct`, and anything else is `null`, which shows an inline message.
- Playback uses the YouTube IFrame Player API, `@vimeo/player` or `<video>`.
- When the provider refuses embedding (YouTube errors 101/150), show "This video can't be played outside its site" with an "Open on YouTube" link.

**Full screen**
- `F` or the footer button enters full screen and Esc exits.
- State comes only from `fullscreenchange`, so leaving full screen through the browser, F11 or alt-tab brings the sidebar and footer back.

**Profile**
- The default is `{version:1, view:'desktop', cameraId:null, sidebarOpen:true}`.
- Import rejects invalid JSON and files whose `version` is missing or newer than the app's, and leaves the stored profile unchanged (`ProfileImportError`).
- The camera list is read only after the user opens the settings panel.

## UI constants

- **Start screen:** only the drop area, "Open a file", "Paste a video link" and settings.
- **With a file open:** a left sidebar (open by default, collapses to a 68 px strip), the file in the centre and a 64 px footer.
- **Colours:** background `#0E1014`; highlight `#5B9BFF` for the left hand and `#F59E42` for the right hand.
- **Fonts:** Inter for the UI, JetBrains Mono for code.

## How to run

- `npm install`
- `npm run dev` starts the dev server at http://localhost:5173.
- `npm test` runs the Vitest unit tests. Use `-- --passWithNoTests` while there are none.
- `npm run e2e` (or `npx playwright test`) builds the app, serves it on :4173 and runs Playwright. Run `npx playwright install chromium` once first.
- `npm run lint` type-checks with `tsc`.
- `npm run build` writes `dist/`, which Cloudflare Pages deploys.
- CI is `.github/workflows/ci.yml`: lint, unit and e2e on every push and PR.

## Decisions and why

- **The web app comes first, without gestures.** All functions must work well with mouse and keyboard before hand gestures are added in Phase 2.
- **Static, free, private.** There is no login, backend or database, and files never leave the computer. This makes hosting free (Cloudflare Pages) and avoids handling anyone's data.
- **One `ViewerHandle` contract.** Each new file kind is one plug-in, and every input method drives the same contract.
- **Gestures snap to items, not a free cursor.** `targets()` exposes pages, links, controls and code blocks so a gesture can jump to them. This is more reliable than aiming a cursor by hand.
- **Both hands get the same gestures with independent highlights:** left hand `#5B9BFF`, right hand `#F59E42`.
- **Familiar gestures come first** (swipe for next/prev, pinch for zoom) before any custom ones in Gesture Studio.
- **Desktop vs Projector view** is a profile setting. Projector view is tuned for standing away from the camera.
- **Clean full screen:** only the file, edge to edge, with nothing drawn over it.
- **Code is read and present only,** because it is a presenting tool, not an editor.
- **PowerPoint** is not rendered in the browser in Phase 1. Users export slides to PDF; a `.pptx` viewer is still an open question.

## Hand tracking worker (checked 2026-12-10)

- MediaPipe `HandLandmarker` runs in a Web Worker in Chrome, but **only as a classic (iife) worker**. As a Vite module worker in dev it fails: Vite appends `?import` to the WASM loader URL and the fetch fails. Plan: bundle the worker into `public/mediapipe/hand-worker.js` as an iife (by `scripts/copy-mediapipe.mjs`) and start it with `new Worker('/mediapipe/hand-worker.js')`, in dev and production alike.
- The model file is `public/mediapipe/gesture_recognizer.task` (8.4 MB, committed; since the gesture redo, 2026-12-10, it replaces `hand_landmarker.task`: MediaPipe's `GestureRecognizer` gives the same landmarks plus a shape name per hand). The WASM files are copied from `node_modules` into `public/mediapipe/wasm/` (git-ignored) by `predev`, `prebuild` and the e2e server command.
- With a real webcam it returned 21 landmarks per hand and `Left`/`Right` labels. **With two hands in view it sometimes labelled both `Left`.** The label of each hand is independent, so with two hands the side must be decided from their positions (the hand further left in the mirrored view is the left hand), and the label is only trusted for a single hand.

## Hand tracking foundation (built 2026-12-10)

- **Pipeline:** camera frame (480 px wide `ImageBitmap`, one in flight) -> classic worker running MediaPipe `HandLandmarker` (2 hands) -> `hand-model` (flip x to the user's mirrored view, drop hands whose palm width is under `reachToMinSize(reach)`, side by label for one hand or by position for two, one-euro smoothing minCutoff 1.0 / beta 0.05) -> `describe` (finger extended/curled with a two-frame debounce, pinch = thumb-index distance / (1.5 x palm width), wrist velocity in frame widths per second, wrist distance for two hands) -> `HandFrame`.
- **Reach:** `Profile.reach` is 0..1 per mode, `minSize = 0.25 - 0.23 x reach`. Defaults desktop 0.75 (about 0.078), projector 0.9 (about 0.043). Old profiles without it load with the defaults.
- **Camera lifecycle:** opening Settings starts the camera, closing it stops every track. `start()` after `stop()` begins a fresh run; the hidden tab sends no frames.
- **Test hook:** e2e builds use `--mode e2e` and expose `window.__handle`. Hand tests need Chrome's fake camera flags (see `playwright.config.ts`); clip tests run only when the `.mjpeg` files exist.
- Thresholds are plain geometry and untuned on real hands; retune on recorded frames.

## Gesture control (built 2026-12-10)

- **Flow:** tracker frames -> `createGestureEngine()` (recognizers in priority order; a recognizer that owns a hand hides it from the ones after it) -> `GestureEvent`s -> `createDispatcher()` (`src/ui/dispatch.ts`) -> `ViewerHandle` / UI. Order: two-fist zoom, thumb, pinch, fist, two-finger spread, two-finger scroll, swipe, pointer. All numbers are in `src/gestures/thresholds.ts` (times in seconds; `frame.time` is milliseconds).
- **Shared pose, shared rules:** two-finger zoom and scroll use the same pose (index + middle out); zoom owns the hand only while the gap changes by more than 0.1 palm widths. A fist that just closed from a palm (0.5 s) or was let go of by a pair is "disarmed": it neither pans nor plays/pauses until it has moved 0.03.
- **ViewerHandle additions (all optional):** `scroll(dy)`, `pan(dx, dy)` (content follows the hand), `volume(delta)`, `playPause()`. A viewer without one ignores the gesture.
- **Full screen:** a hand gesture is not a click, so the browser may refuse `requestFullscreen`. The app then fills the window itself (`appFull`: sidebar and footer hidden, Esc leaves). F11 gives true full screen.
- **Camera:** `Profile.gestures` (default false). On = the camera runs for the whole session; the Settings preview does not stop it. Turning it off with Settings open keeps the preview until Settings closes.
- **Dialogs:** a modal dialog covers everything outside it, so `AimLayer` draws inside the open `dialog`; a confirm presses the dialog's `[data-gesture-default]` button (Done, Open).
- **Full screen by hand:** fist held still 0.3 s then open palm = on; open palm held 0.3 s then a fist that stays still 0.3 s = off. Moving fists pan instead.
- **Swipes** left/right select the previous/next file (the user's list); pages are reached by the pinch-hold-move scrub.
- **Test hooks (e2e build only):** `window.__handle` (viewer) and `window.__dispatch(event)` (the dispatcher).
- **Rulings made while building** (see git log and the ledger notes in `vault/gestures.md`): pointer ignores the thumb; pinch needs thumb or index extended; choose = click, open = click + dblclick, options = `contextmenu` event; confirm presses what was pointed at in the last 3 s, else the open dialog's main button.

## Speed fixes after the first real try (2026-12-10)

- **Measured on the user's laptop (Chrome, localhost):** camera 640x480 at 30 fps. MediaPipe on the CPU: 125 ms a frame (the worker managed 5.2 frames/s, 170 ms round trip). On the GPU: 24 ms (worker: 18 ms round trip, 22 frames/s). The worker now asks for the GPU and falls back to the CPU.
- **Smoothing:** the one-euro BETA was 0.05, far too small for coordinates in frame fractions: ~130 ms lag, 0.4-0.5 s to catch up after a fast move, and a real swipe never reached the swipe speed. BETA = 10 now: ~11 ms lag, full swipe speed, tremble kept to about a third. `tests/unit/gestures/pipeline.test.ts` runs the whole chain (hand model + describer + engine) so the filter can no longer hide from the gesture tests.
- **Pause after a gesture:** the user asked for about 1 s. After a finished gesture (swipe, choose, open, options, full screen, play/pause, confirm, file bar) the engine ignores other finished gestures for `GESTURE_PAUSE_S` = 1 s. Continuous gestures (pointer, drag, pan, zoom, scroll, volume) always pass: holding them back froze a pan, and dropped a drag's start (review, 2026-12-10).
- **Second try (2026-12-10), "slow on detection":** detection was on the GPU (18 ms a frame), but the webcam (USB2.0 HD UVC WebCam) was sending only 7.5 frames a second with a nearly black picture (average brightness 18 of 255). In low light it slows itself to gather light; it ignored a minimum frame rate and refused manual exposure. The fix is light on the hands. Settings now shows "Camera N frames/s · detection on the GPU/CPU, N frames/s, N ms each" and warns below 15 camera frames a second.
- **Dev server gotcha:** editing a file in several quick writes can make Vite's live reload serve a half-written module that the browser keeps (once `dispatch.ts` came through empty, once `tracker.stats` was missing). Write each file once; if the app acts strangely after edits, restart the dev server and hard-reload (Ctrl+Shift+R).

## Third try (2026-12-10): "takes a very long time to respond, I don't know if it is working"

- **Two gestures never fired** through the real chain (the unit tests skipped the smoothing and the finger debounce): a quick pinch tap became a drag (the thumb closing moved the pinch point; drags now follow the wrist), and an open hand closing into a fist was taken by the pinch recognizer for good (a press now lets go when the hand reads as a fist). `tests/unit/gestures/pipeline.test.ts` runs the whole chain for these.
- **Measured response, from the motion to the action, 30 frames/s:** swipe 0.17 s, zoom 0.13 s, pan 0.23 s, full screen on 0.03 s / off 0.37 s, choose 0.57 s (0.35 s of it waits for a double pinch), confirm on lowering the thumb, play/pause 2 s by design.
- **Feedback overlay:** the hand shapes seen and, below them, the last gesture's name (1.2 s), at the top centre (top right covered the Settings button). Built in `ui/feedback.ts` (`labelFor`, `poseOf`) and the aim store (`seen`, `say`).
- **The hand relaxing is not a gesture (the user's rule):** after a zoom or full-screen change, the opposite motion is ignored until the hand changes shape or leaves the camera. A timer cannot tell "spread, look, relax" from "spread, look, zoom out on purpose"; only a change of shape can. Recognizers keep a direction per engagement (`dir`/`way` in spread.ts) or a `spent` flag on a pose run (fist.ts).
- **Review fixes:** play/pause no longer also turns full screen on when the fist opens; detection falls back to the CPU if the GPU fails mid-session (`hands/detector.ts`); the camera frame count re-arms its callback before grabbing and ignores gaps over 1 s.
- **Not reproduced:** the reviewer's worry that the lighter smoothing makes a half-closed pinch flicker; a test with a trembling half-pinch passes.

## Fourth try (2026-12-10): "it only works the first time; real time, no delay; zoom one smooth expand and contract"

- **Why repeats failed:** the 1 s pause (the user's earlier idea) blocked a second swipe, click or confirm within 1 s; a fist made from an open hand never played/paused; full screen could only be left by lowering the hand. Repeat tests in `pipeline.test.ts` ("every gesture works again and again") pin all of it.
- **Now:** no pause; swipe cooldown only for the other direction; click on release (0 ms; a double pinch is click then open); fist to palm toggles full screen; any still fist plays/pauses after 2 s.
- **Smooth zoom:** slop ZOOM_STEP 0.1 to start, then ZOOM_FOLLOW 0.03 palm widths per step, at most ZOOM_MAX_STEP 1.15x per frame with the rest carried over. The PDF viewer stretches the canvas at once and draws it sharp 150 ms after the last step into a new canvas (the old one stays until the new is done); before, each step blanked the page. Image zoom is CSS, fine; code, text, epub and video ignore zoom.

## Fifth round (2026-12-10): thumbs up clicks, thumb + index zooms, gesture 10 dropped

- **User decisions (AskUserQuestion):** click and confirm are one thumbs up ("pointer to thumbs up becomes the mouse"); open and "more options" removed; pinch + move still drags; the V shape only scrolls; the click fires when the thumb comes down; gesture 10 (palm to fist leaves full screen) dropped, 9 toggles.
- **Thumb + index zoom** (`spread.ts`): distance in palm lengths (wrist to middle knuckle), because the palm width shrinks when the hand turns (an L-hand turning changed it 0.14). The thumb's finger state is not checked: moving toward the index it reads as curled (describer rule: tip farther from the pinky knuckle than its IP joint). Starts after 0.06 s of one-way motion and 0.25 palm lengths; yields at a touch; ignores the opening after a touch until the fingers pause (else every drag release zoomed in up to 2.8x).
- **Click memory** 1.5 s (was 3 s); resting on nothing forgets the last target.

## Sixth round (2026-12-10): three-finger zoom; fist to palm works again

- **The user's report:** full screen by fist to palm "not working"; zoom in "does not effectively work" and the hand relaxing zooms out.
- **Found (measured through the whole chain):** thumb and index tips closer than PINCH_ON (0.525 palm widths) were a pinch, so a spread that began there was "letting go" and zoomed 1.00x; a relaxing L zoomed out 0.43-0.62x. Full screen: the review of the real-time changes marked every fist that panned as letting go, and a fist raised into view pans on its way up, so it never toggled.
- **User decisions:** zoom with three fingers, a "bloom" (chosen over two fists only, pinch-and-slide and quick steps, knowing a relaxing hand still zooms out); keep fist to palm ("it works smoothly before") instead of two palms held up.
- **Three tips vs a pinch** (`threeTips` in `spread.ts`, shared with `pinch.ts`): thumb and index close and the middle tip at most BLOOM_TOUCH (0.25 palm widths) farther from the thumb than the index tip. A fixed "middle touching" distance failed: opening, the tips part together, so the hand turned into a two-finger pinch being let go. A pinch with the middle resting 0.33 palm widths behind the index still drags (test).
- **Zoom mapping:** e^(ZOOM_GAIN 0.7 x distance change in palm lengths); a ratio of distances jumped about 10x from touching tips. While index and middle are both curled (a fist, a thumbs up forming, bunched tips) it follows silently. A new zoom counts from the last turning point; before, wobble after a zoom could keep it going.
- **Fist:** `rested` (held still POSE_HOLD_S); only a fist that rested and then moved past FIST_STILL_RADIUS (0.03) is letting go when it opens. Counting every 0.01 pan as letting go lost the toggle to a real fist's drift (test).
- **Browser limit:** real full screen needs a click or key press, so a gesture makes the app fill the window; F11 makes the window the whole screen.

## Seventh round (2026-12-10): zoom one way per shape; the three-finger grip drags

- **User decisions (AskUserQuestion):** three fingers opening zoom in, closing them does nothing; thumb and index closing zoom out; only a three-finger grip drags (the two-finger pinch no longer does). The V keeps scrolling the file bar.
- **Shapes** (`grip.ts`, shared by the zoom, the drag and the overlay): three tips = thumb and index under PINCH_ON with the middle tip at most BLOOM_TOUCH farther from the thumb; grip = three tips with the index and middle tips out past their knuckles (a fist folds them into the palm). Unproven on a real hand.
- **One way per shape** (`spread.ts`): the other way quietly moves the reference, so each stroke zooms from its own start; switching shape resets. A grip counts as dragged by the drag's own rule (wrist moved DRAG_START from where it closed, until thumb and index part past PINCH_OFF); opening it after is letting go until the fingers pause.
- **Curling is not a zoom out:** pointing turning into a thumbs up over 0.2-0.3 s, or into a fist, closed thumb and index by about 1 palm length while the index still read as extended. Now the index tip pulling in toward the wrist by more than CURL_SHARE (0.4) of the closing is curling; a zoom out with the index bending 0.3 palm lengths still zooms (test, and it fails at 0.1).

## Gesture redo (2026-12-10): one engine over trained shapes

- **Why:** after seven rounds of hand-made rules tuned on simulated hands, the user's real V read as pointing, the swipe never fired and gestures overlapped. The user: "start from scratch. Hand motions that are not overlap with each other and the delay time between them." Design: `docs/superpowers/specs/2026-12-10-gesture-redo-design.md`; the set: [[gestures]] "New set".
- **Decisions (the user):** no pointer ("all of the features are embedded in our hand gestures"); each gesture does one thing (full screen and the file bar have separate on and off gestures); MediaPipe's trained gesture model (approach A) over our own rules; one hand, shape first, then move; pinch zooms out and three fingers zoom in slowly while held; two palms zoom; L plays / pauses; a fist drags and moves through a video.
- **Timing (the delay the user asked for, replacing the old "no delay" rule):** a shape held 0.3 s locks; after any gesture the hand must rest (one open palm locked, or out of view 0.3 s) before the next. "No shape" is never rest. A locked shape survives 0.3 s without its label, because the model loses the label while a hand moves (blur).
- **Code:** `hands/shape.ts` (`shapeOf`: our pinch / three / L rules first, then the model's label at score >= 0.55), `gestures/engine.ts` (one state machine; `status()` feeds the overlay: seen dimmed, locked in the hand colour, spent "open palm to go again"). The worker attaches each hand's label and world points itself, so they stay with their hand when the hand model sorts two hands.
- **Tuning:** `tests/unit/gestures/replay.test.ts` checks the user's recordings from the check page (`check.html`, not committed) once saved as `tests/fixtures/hands/hand-recordings.json`: each shape must read right in 80% of its frames.
