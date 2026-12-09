# Progress

Status of the build. Details for each task are in `docs/superpowers/plans/2026-12-09-hand-remote-app-plan.md`. For rules see [[CLAUDE]], and for business logic see [[memory]].

## Phase 1: app without gestures

- [x] **Task 1:** Project skeleton, tokens, start screen, CI. On `phase-1` at `7e1a9e5`. Cloudflare Pages is not connected yet.
- [x] **Task 2:** Kind detection and session store. On branch `step-2-session-store` at `7bd8511`, **not merged into `phase-1` yet**.
- [ ] **Task 3:** App layout (sidebar, footer, viewer host), keyboard, true full screen.
- [ ] **Task 4:** Viewer contract, registry, PDF, image, video file and unsupported viewers.
- [ ] **Task 5:** Code, markdown/text and EPUB viewers.
- [ ] **Task 6:** Video links (YouTube, Vimeo, direct) and the paste-link dialog.
- [ ] **Task 7:** Settings panel and profile export/import.

## Phase 2: hand gestures (not started, separate plan after Phase 1 ships)

- [ ] Hand tracking with MediaPipe in a Web Worker
- [ ] Rust→WASM gesture engine
- [ ] Snap targets and two-hand highlights
- [ ] Rules table
- [ ] Gesture Studio and calibration
- [ ] Projector-view tuning

## Open questions

- Should there be a `.pptx` viewer, or should users keep exporting to PDF?
- Connect the repo to Cloudflare Pages (build `npm run build`, output `dist`).

## Log

- **2026-12-09:** Wrote the plan. Task 1 merged into `phase-1`. Task 2 built on `step-2-session-store`. Local setup is verified: `npm install` is clean, the Playwright smoke test passes 1/1, and there are no unit tests on `phase-1` yet. Added `CLAUDE.md`, `memory.md` and `progress.md`.
