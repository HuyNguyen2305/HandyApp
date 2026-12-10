# Hand Remote

A free, minimal web app for presenting your own files and video links, built to be controlled by hand gestures. Files stay in the browser's memory; only the settings profile is saved (IndexedDB). There is no backend.

Phase 1 (mouse and keyboard) is built; Phase 2 adds hand gestures. The build plan is in `docs/superpowers/plans`, and the current status is in `vault/progress.md`.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run lint` | Type check |
| `npm test` | Unit tests (Vitest) |
| `npm run e2e` | Browser tests (Playwright); builds and serves the app first |
| `npm run build` | Production build into `dist/` |

## Deploy (Cloudflare Pages)

Build command `npm run build`, output directory `dist`. The build emits `dist/_headers` with the Content-Security-Policy, which is defined in `vite.config.ts`.
