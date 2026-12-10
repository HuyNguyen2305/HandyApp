# Hand Remote Web App: Build Plan (Phase 1, app without gestures)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A free, static, minimal web app that opens local files and video links in a left-sidebar / centre / footer layout and presents them in true full screen, driven by mouse and keyboard, with a viewer contract ready for hand gestures in Phase 2.

**Architecture:** React UI over three plain-TypeScript modules with no React inside them: a session store (files opened this session), a viewer registry (one plug-in per file type behind one `ViewerHandle` contract), and a settings store (IndexedDB profile with export/import). Gestures (Phase 2) will call the same `ViewerHandle` methods the keyboard and footer call now, so nothing in Phase 1 is throwaway.

**Tech Stack:** TypeScript, React 19, Vite, Vitest + Testing Library, Playwright, pdf.js (`pdfjs-dist`), epub.js, Shiki (code highlighting), YouTube IFrame Player API, Vimeo Player SDK (`@vimeo/player`), `idb` for IndexedDB. Hosting: Cloudflare Pages.

**Spec:** [Hand Remote web app: design](https://claude.ai/artifact/T3FjsHi2WcrxPyWqYamihK) and [UI design canvas](https://claude.ai/artifact/8cmTPhGsKLwKPXPz1EzJ4d).

## Global Constraints

- No login, no backend, no database. The build output is static files only.
- Files are never uploaded or persisted: they live in memory for the session and are gone on reload.
- Only settings, rules and custom gestures persist, in IndexedDB, with JSON export/import.
- Minimal UI: start screen = drop area + "Open a file" + "Paste a video link" + settings button, nothing else.
- Layout once a file is open: left sidebar (open by default, collapsible to a 68 px icon strip), file in the centre, 64 px footer.
- Full screen = the browser Fullscreen API on the viewer element; the file fills the display edge to edge; no buttons, badges or status dot. Esc exits.
- Code is read and present only. No editing anywhere.
- Look: dark, `#0E1014` background, Inter for UI, JetBrains Mono for code; left-hand highlight `#5B9BFF`, right-hand `#F59E42`.
- Touch targets at least 44 px; every control a real `<button>`/`<input>` with a label.

## Business logic (what the modules decide)

- **Kind detection:** a file's kind comes from its extension first, MIME second. Unknown → `text` if it decodes as UTF-8 without NUL bytes, else `unsupported` (shown as a details card, never an error).
- **Session:** opening a file adds it and selects it. Opening the same file again (same name + size + lastModified) selects the existing entry instead of duplicating. Removing the selected file selects the next one, else the previous, else returns to the start screen. Object URLs are revoked on remove.
- **Position:** every viewer reports `{ index, count, label }`; the footer shows `label` (e.g. `3 / 12`, `1:12 / 3:24`). `next`/`prev` clamp at the ends, never wrap.
- **Video links:** a pasted string becomes a YouTube, Vimeo or direct-video source, or is rejected with an inline message. Embedding refused by the provider shows "This video can't be played outside its site" with a link to open it there.
- **Profile:** `{ version: 1, view: 'desktop' | 'projector', cameraId: string | null, sidebarOpen: boolean }`. Import rejects a file whose `version` is missing or newer than the app's, and leaves the current profile untouched.

## File structure

```
src/
  main.tsx, App.tsx                 app entry, screen switch (start | app)
  styles/tokens.css                 colours, fonts, sizes from Global Constraints
  session/kinds.ts                  detectKind()
  session/session-store.ts          createSessionStore()
  session/video-link.ts             parseVideoLink()
  viewers/contract.ts               Viewer, ViewerHandle, Position, SnapTarget
  viewers/registry.ts               viewerFor()
  viewers/{pdf,image,video,video-link,code,text,epub,unsupported}.ts
  settings/profile.ts               loadProfile(), saveProfile(), exportProfile(), importProfile()
  ui/StartScreen.tsx, Sidebar.tsx, Footer.tsx, ViewerHost.tsx, SettingsPanel.tsx, PasteLinkDialog.tsx
  ui/useKeyboard.ts                 arrows, F, Esc
  ui/fullscreen.ts                  enterFullscreen(), exitFullscreen(), isFullscreen()
tests/unit/...                      Vitest, mirrors src/
tests/e2e/...                       Playwright
tests/fixtures/                     sample.pdf (3 pages), sample.png, sample.mp4 (2 s), sample.rs, sample.epub, sample.bin
```

## Review Focus

1. **Huge files** (a 300-page PDF, a 2 GB video): opening must not freeze the UI; PDF pages render lazily, video streams from the object URL. Test in Task 4.
2. **Leaving full screen without Esc** (browser's own exit, F11, alt-tab): app state must follow the real fullscreen state via `fullscreenchange`. Test in Task 3.
3. **Pasted links with extra parameters** (`youtu.be/ID?t=42`, `youtube.com/watch?v=ID&list=...`, `/shorts/ID`, `m.youtube.com`): all must resolve to the same video id. Test in Task 6.
4. **Dropping several files at once, or a folder:** every file is added in drop order, folders are skipped with a notice. Test in Task 2.
5. **A corrupt or mislabelled file** (`.pdf` that isn't a PDF): the viewer shows the unsupported card, the session keeps working. Test in Task 4.

---

### Task 1: Project skeleton, tokens and deploy

**Files:** Create `package.json`, `vite.config.ts`, `tsconfig.json`, `src/main.tsx`, `src/App.tsx`, `src/styles/tokens.css`, `tests/e2e/smoke.spec.ts`, `.github/workflows/ci.yml`

**Interfaces:** Produces `App` rendering `<StartScreen/>` when the session is empty.

- [ ] Step 1: Write failing e2e test `smoke.spec.ts`: page title is `Hand Remote`; heading "Drop a file to present" visible; buttons "Open a file" and "Paste a video link" visible.
- [ ] Step 2: `npx playwright test smoke` → FAIL (no app).
- [ ] Step 3: Scaffold Vite React TS; write `tokens.css` with the Global Constraints colours and fonts; minimal `StartScreen`.
- [ ] Step 4: `npx playwright test smoke` → PASS. CI runs `npm run lint && npm test && npx playwright test`.
- [ ] Step 5: Commit `feat: app skeleton and start screen`. Connect the repo to Cloudflare Pages (build `npm run build`, output `dist`).

### Task 2: Kind detection and session store

**Files:** Create `src/session/kinds.ts`, `src/session/session-store.ts`, `src/session/video-link.ts` (type only; Task 6 adds the parser); tests `tests/unit/session/*.test.ts`

**Interfaces:**
- Produces `type Kind = 'pdf' | 'image' | 'video' | 'video-link' | 'code' | 'markdown' | 'text' | 'epub' | 'unsupported'`
- Produces `detectKind(name: string, mime: string, head?: Uint8Array): Kind`
- Produces `type VideoLink = { provider: 'youtube' | 'vimeo' | 'direct'; id?: string; src?: string; startSeconds?: number; original: string }` in `video-link.ts`
- Produces `type SessionItem = { id: string; name: string; kind: Kind; source: File | VideoLink }`
- Produces `createSessionStore(): { items(): SessionItem[]; selected(): SessionItem | null; add(files: File[]): void; addLink(link: VideoLink): void; select(id: string): void; remove(id: string): void; subscribe(fn: () => void): () => void }`

- [ ] Step 1: Failing tests: `detectKind('deck.pdf','')==='pdf'`; `('a.rs','')==='code'`; `('a.md','')==='markdown'`; `('x.bin','', bytesWithNul)==='unsupported'`; `('notes','', utf8Bytes)==='text'`. Store: `add([a,b])` keeps order and selects `b`; adding `a` again selects existing `a`, length unchanged; removing selected middle item selects the next; removing the last item leaves `selected()===null`; a zero-byte "folder" entry (`type===''`, `size===0`, no extension) is skipped.
- [ ] Step 2: `npx vitest run tests/unit/session` → FAIL.
- [ ] Step 3: Implement. Code extensions: `rs ts tsx js jsx py go java c cpp h cs rb php swift kt sql sh json yaml toml html css`.
- [ ] Step 4: Re-run → PASS.
- [ ] Step 5: Commit `feat: session store and kind detection`.

### Task 3: App layout, keyboard and true full screen

**Files:** Create `src/ui/Sidebar.tsx`, `Footer.tsx`, `ViewerHost.tsx`, `useKeyboard.ts`, `fullscreen.ts`; e2e `tests/e2e/layout.spec.ts`

**Interfaces:**
- Consumes session store (Task 2), `ViewerHandle` (Task 4; use a stub handle until then).
- Produces `enterFullscreen(el: HTMLElement): Promise<void>`, `exitFullscreen(): Promise<void>`, `onFullscreenChange(fn: (on: boolean) => void): () => void`

- [ ] Step 1: Failing e2e: after opening `sample.pdf` the sidebar lists it and the footer shows `1 / 3`; ArrowRight → `2 / 3`; collapse button narrows sidebar to 68 px; `F` puts the viewer element in `document.fullscreenElement` and hides sidebar and footer; calling `document.exitFullscreen()` directly (not Esc) brings sidebar and footer back.
- [ ] Step 2: Run → FAIL.
- [ ] Step 3: Implement; full-screen state derives only from `fullscreenchange`, never from the key press.
- [ ] Step 4: Run → PASS.
- [ ] Step 5: Commit `feat: layout, keyboard and full screen`.

### Task 4: Viewer contract, registry, PDF, image, video file, unsupported

**Files:** Create `src/viewers/contract.ts`, `registry.ts`, `pdf.ts`, `image.ts`, `video.ts`, `unsupported.ts`; tests `tests/unit/viewers/*.test.ts`, `tests/e2e/viewers.spec.ts`

**Interfaces:**
- Produces `type Position = { index: number; count: number; label: string }`
- Produces `type SnapTarget = { id: string; rect: DOMRect; role: 'page' | 'link' | 'control' | 'block' }`
- Produces `interface ViewerHandle { position(): Position; next(): void; prev(): void; goTo(index: number): void; zoom(factor: number): void; targets(): SnapTarget[]; onChange(fn: () => void): () => void; destroy(): void }`
- Produces `interface Viewer { kinds: Kind[]; mount(el: HTMLElement, item: SessionItem): Promise<ViewerHandle> }`
- Produces `viewerFor(kind: Kind): Viewer` (falls back to `unsupported`)

- [ ] Step 1: Failing tests: PDF handle on `sample.pdf` reports `{index:0,count:3,label:'1 / 3'}`; `next()` thrice ends at index 2; `prev()` at 0 stays 0; only the visible page and its neighbours are rendered (spy on `page.render`); a `.pdf` file containing text mounts the unsupported viewer; video handle label after load is `0:00 / 0:02`; `destroy()` revokes object URLs.
- [ ] Step 2: Run → FAIL.
- [ ] Step 3: Implement. pdf.js worker loaded from the bundle; image `next/prev` are no-ops with `count:1`; video `next/prev` seek ±10 s.
- [ ] Step 4: Run → PASS.
- [ ] Step 5: Commit `feat: viewer contract and core viewers`.

### Task 5: Code, markdown/text and EPUB viewers

**Files:** Create `src/viewers/code.ts`, `text.ts`, `epub.ts`; tests alongside.

**Interfaces:** Consumes Task 4 contract.

- [ ] Step 1: Failing tests: code viewer on `sample.rs` highlights with Shiki, `targets()` returns one `block` per top-level `fn`, `next()` scrolls to the next `fn` and label reads `fn 2 / N`; no element is `contenteditable`; text viewer pages by screen height; EPUB `count` equals spine length.
- [ ] Step 2: Run → FAIL.
- [ ] Step 3: Implement; function boundaries from Shiki tokens plus a brace-depth scan (no language server).
- [ ] Step 4: Run → PASS.
- [ ] Step 5: Commit `feat: code, text and epub viewers`.

### Task 6: Video links

**Files:** Modify `src/session/video-link.ts`; create `src/viewers/video-link.ts`, `src/ui/PasteLinkDialog.tsx`; tests alongside.

**Interfaces:**
- Consumes `VideoLink` (Task 2)
- Produces `parseVideoLink(input: string): VideoLink | null`

- [ ] Step 1: Failing tests: `youtu.be/abc123XYZ_-?t=42`, `youtube.com/watch?v=abc123XYZ_-&list=PL1`, `m.youtube.com/watch?v=abc123XYZ_-`, `youtube.com/shorts/abc123XYZ_-` all give `{provider:'youtube',id:'abc123XYZ_-'}` (first with `startSeconds:42`); `vimeo.com/76979871` → vimeo id; `https://x.com/a.mp4` → direct; `hello` → `null`; e2e: provider error 101/150 shows "This video can't be played outside its site" with an "Open on YouTube" link.
- [ ] Step 2: Run → FAIL.
- [ ] Step 3: Implement; YouTube via IFrame Player API, Vimeo via `@vimeo/player`, direct via `<video>`; all expose the same `ViewerHandle` (next/prev = ±10 s).
- [ ] Step 4: Run → PASS.
- [ ] Step 5: Commit `feat: play video links`.

### Task 7: Settings panel and profile

**Files:** Create `src/settings/profile.ts`, `src/ui/SettingsPanel.tsx`; tests alongside.

**Interfaces:**
- Produces `type Profile = { version: 1; view: 'desktop' | 'projector'; cameraId: string | null; sidebarOpen: boolean }`
- Produces `loadProfile(): Promise<Profile>`, `saveProfile(p: Profile): Promise<void>`, `exportProfile(): Promise<Blob>`, `importProfile(file: File): Promise<Profile>` (throws `ProfileImportError`)

- [ ] Step 1: Failing tests: defaults are `{version:1, view:'desktop', cameraId:null, sidebarOpen:true}`; save then load round-trips; export → import round-trips; importing `{version:2}` or invalid JSON throws and the stored profile is unchanged; panel's Desktop/Projector buttons set `aria-pressed`.
- [ ] Step 2: Run → FAIL.
- [ ] Step 3: Implement with `idb`; camera list from `navigator.mediaDevices.enumerateDevices()` only after the user opens the panel.
- [ ] Step 4: Run → PASS.
- [ ] Step 5: Commit `feat: settings and profile export/import`.

---

## Phase 2 (separate plan, after Phase 1 ships)

Hand tracking (MediaPipe in a Web Worker), TypeScript gesture engine (Rust optional later), snap targets and highlights, rules table, Gesture Studio and calibration, Projector-view tuning. Each drives the `ViewerHandle` from Task 4.

## Open questions

- PowerPoint (.pptx) files: in-browser rendering is weak; Phase 1 asks users to export slides as PDF. Decide later whether to add a .pptx viewer.
- Repository: needs a GitHub repo before Task 1.
