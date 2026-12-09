# Hand Remote (HandyApp)
A free, static web app for presenting local files and video links. Phase 1 uses mouse and keyboard; Phase 2 adds hand gestures. There is no backend, login or database. Files live in memory only, and only the settings profile persists, in IndexedDB.

## Architecture
React UI (`src/ui/`) over three plain-TS modules with no React inside: **session** (what is open, in memory), **viewers** (one plug-in per file kind behind one contract, with an `unsupported` fallback) and **settings** (the IndexedDB profile).

```
keyboard ─┐
footer   ─┼─► ViewerHandle ─► viewer of the selected SessionItem
gestures ─┘   position() next() prev() goTo() zoom() targets() onChange() destroy()
(Phase 2: MediaPipe worker → Rust→WASM gesture engine → rules → snap targets, Gesture Studio)
```
Every input goes through `ViewerHandle`, and nothing talks to a viewer's DOM directly. `targets()` exposes snap targets (pages, links, controls, code blocks) for gestures.

## Files (✓ = exists today, the rest is planned)
```
src/
✓ main.tsx, App.tsx          entry; switches between the start screen and the app layout
✓ styles/tokens.css          every colour, font and size; never hard-code them
  session/kinds.ts           Kind type, detectKind()
  session/session-store.ts   SessionItem, createSessionStore()
  session/video-link.ts      VideoLink type, parseVideoLink()
  viewers/contract.ts        Viewer, ViewerHandle, Position, SnapTarget
  viewers/registry.ts        viewerFor()
  viewers/<kind>.ts          pdf, image, video, video-link, code, text, epub, unsupported
  settings/profile.ts        Profile, load/save/export/import
  ui/                        StartScreen ✓, Sidebar, Footer, ViewerHost, SettingsPanel, PasteLinkDialog
  ui/useKeyboard.ts          arrows, F, Esc → ViewerHandle / full screen
  ui/fullscreen.ts           Fullscreen API wrapper; state follows `fullscreenchange`
tests/ ✓                     unit/ ✓, e2e/ ✓, fixtures/ (see Tests)
docs/superpowers/plans/ ✓    task-by-task build plan
memory.md, progress.md ✓     business rules, decisions, commands / status and log
vault/ ✓                     Obsidian notes ([[wikilinks]])
graphify-out/                Graphify knowledge graph (when built)
```
## Where code goes and the rules
- **A new file kind** is one `viewers/<kind>.ts` plus an entry in `registry.ts`. Never touch the session store or the gesture engine for it.
- **UI** goes in `ui/`. **Logic** goes in `session/` or `settings/`, which stay free of React, never in components.
- **Rules:** never upload or persist files (only the profile persists); full screen is the Fullscreen API with the file edge to edge; code is read-only; the UI is minimal, dark and built from tokens, with 44 px labelled controls.

## Tests
- `tests/unit/` uses Vitest + jsdom and mirrors `src/`. It covers pure logic: kinds, the session store, video-link parsing and the profile.
- `tests/e2e/` uses Playwright in a real browser. It covers viewers, layout, full screen and video links, because pdf.js, video and the Fullscreen API need a real browser.
- `tests/fixtures/` holds sample.pdf (3 pages), sample.png, sample.mp4 (2 s), sample.rs, sample.md, sample.epub, sample.bin, and fake.pdf (not a real PDF).
- **Rules:** write the test first and watch it fail; every new viewer gets an e2e test; every bug fix starts with a failing test; CI runs lint, unit and e2e on every push.

## Skills
- **Design or UI:** `impeccable`, then `ui-ux-pro-max`; `emil-design-eng` for interaction polish; `stageshow` for mockups.
- **Code:** `ponytail`. Before a commit, `ponytail-review`. For dead code and dead files, `ponytail-audit`; for `shortcut:` debt, `ponytail-debt`.
- **Process:** `superpowers:test-driven-development`, `superpowers:executing-plans` and `superpowers:verification-before-completion`. For codebase questions, `/graphify`.
