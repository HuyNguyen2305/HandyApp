# Hand Remote (HandyApp)

A free, static, minimal web app for presenting local files (PDF, images, video, code, text, EPUB) and video links (YouTube, Vimeo, direct). It works with mouse and keyboard in Phase 1, and hand gestures come in Phase 2.
Read first: `memory.md` (architecture, business logic, decisions), `progress.md` (what is done and what is next), `docs/superpowers/plans/2026-12-09-hand-remote-app-plan.md` (task-by-task plan).

## Stack
- TypeScript, React 19, Vite, Vitest + Testing Library (jsdom), Playwright. Hosting is Cloudflare Pages, deploying the static `dist/`.
- Viewers use pdf.js (`pdfjs-dist`), epub.js, Shiki, the YouTube IFrame Player API and `@vimeo/player`. The profile uses `idb`.
- Phase 2 adds MediaPipe hand tracking in a Web Worker and a Rust→WASM gesture engine. Do not add any of it before Phase 1 ships.
- Never add a backend, a login, a database, a server runtime or a desktop wrapper.

## Hard rules
- Never upload or persist files. They live in memory for the session; object URLs are revoked on remove and everything is gone on reload.
- Only the profile persists, in IndexedDB, with JSON export/import.
- Minimal UI. The start screen has only a drop area, "Open a file", "Paste a video link" and a settings button. With a file open: a left sidebar (collapses to a 68 px strip), the file in the centre and a 64 px footer.
- Full screen uses the Fullscreen API on the viewer element: the file fills the screen edge to edge with no buttons or badges, and Esc exits. App state follows `fullscreenchange` only.
- Code is read-only. No `contenteditable` and no editing anywhere.
- Look: dark `#0E1014`, Inter for the UI, JetBrains Mono for code, left hand `#5B9BFF`, right hand `#F59E42`. Use `src/styles/tokens.css` and never hard-code colours.
- Touch targets are at least 44 px. Every control is a real `<button>` or `<input>` with a label.
- TDD: write a failing test first (unit in `tests/unit/` mirroring `src/`, e2e in `tests/e2e/`), then the code. Keep CI green.

## Module layout
- `src/session/`: `detectKind()`, `createSessionStore()`, `parseVideoLink()`. Plain TS with no React.
- `src/viewers/`: `contract.ts` (`Viewer`, `ViewerHandle`, `Position`, `SnapTarget`), `registry.ts` (`viewerFor(kind)`), and one file per kind.
- `src/settings/profile.ts`: load, save, export and import the profile. Plain TS.
- `src/ui/`: React screens and components, `useKeyboard.ts`, `fullscreen.ts`.
- The keyboard, the footer and (later) gestures all call the same `ViewerHandle` methods. Never bypass it.

## Commands
- `npm run dev` starts the dev server at http://localhost:5173.
- `npm test` runs Vitest.
- `npm run e2e` runs Playwright against the build on :4173.
- `npm run lint` runs `tsc`.
- `npm run build` outputs `dist/`.

## Skills to use
- For design and UI work (screens, components, layout, motion, polish), use `impeccable` first, then `ui-ux-pro-max`, and `emil-design-eng` for interaction detail. Use `stageshow` for faux product UI or demo mockups. `design-taste-frontend` is only for marketing or landing pages.
- For code, use `ponytail` for every coding task (smallest complete change).
- Use `ponytail-review` before each commit or PR, `ponytail-audit` for dead code and dead files and a whole-repo audit at the end of each task, and `ponytail-debt` to list `shortcut:` comments.
- For process: `superpowers:test-driven-development`, `superpowers:executing-plans` or `superpowers:subagent-driven-development` for plan tasks, and `superpowers:verification-before-completion` before saying something is done.
- For knowledge: `/graphify` for questions about the codebase (query `graphify-out/` when it exists). The Obsidian vault is `vault/`, for notes; link with `[[wikilinks]]`.

## After each task
Tick it in `progress.md` and add a dated log line. Record new decisions or rules in `memory.md`. Commit with a conventional message (`feat:`, `fix:`, `docs:`).
