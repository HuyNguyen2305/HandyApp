import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { StartScreen } from './ui/StartScreen';
import { Sidebar } from './ui/Sidebar';
import { Footer } from './ui/Footer';
import { SettingsPanel } from './ui/SettingsPanel';
import { createTracker, type TrackerStatus } from './hands/tracker';
import { createGestureEngine } from './gestures/engine';
import { createAim } from './ui/aim';
import { AimLayer } from './ui/AimLayer';
import { labelFor, poseOf } from './ui/feedback';
import { createDispatcher } from './ui/dispatch';
import { defaultProfile, loadProfile, saveProfile, type Profile } from './settings/profile';
import { PasteLinkDialog } from './ui/PasteLinkDialog';
import { ViewerHost } from './ui/ViewerHost';
import { useKeyboard } from './ui/useKeyboard';
import { enterFullscreen, exitFullscreen, onFullscreenChange } from './ui/fullscreen';
import { createSessionStore } from './session/session-store';
import type { ViewerHandle } from './viewers/contract';

const CAMERA_NOTICE: Partial<Record<TrackerStatus, string>> = {
  denied: "Gestures can't start: camera access was blocked. Allow it in the browser.",
  'no-camera': "Gestures can't start: no camera found.",
  error: 'Gestures stopped: the camera or hand tracking failed.',
};

const store = createSessionStore();
const subscribe = store.subscribe;
const snapshot = () => store.items();

export function App() {
  const items = useSyncExternalStore(subscribe, snapshot);
  const selected = useSyncExternalStore(subscribe, () => store.selected());
  const [profile, setProfile] = useState<Profile>(defaultProfile);
  const [settings, setSettings] = useState(false);
  const tracker = useMemo(() => createTracker(), []);
  const aim = useMemo(() => createAim(), []);
  const collapsed = !profile.sidebarOpen;
  const touched = useRef(false);
  const update = useCallback((p: Profile) => { touched.current = true; setProfile(p); void saveProfile(p).catch(() => {}); }, []);
  // A slow read must not undo a change the user already made.
  useEffect(() => { void loadProfile().then((p) => { if (!touched.current) setProfile(p); }).catch(() => {}); }, []);
  const [fs, setFs] = useState(false);
  const [appFull, setAppFull] = useState(false); // the window-filling fallback, for when the browser refuses real full screen
  const [, tick] = useState(0);
  const host = useRef<HTMLDivElement>(null);
  const [pasting, setPasting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const openFiles = useCallback(async (files: File[]) => {
    setNotice(null);
    const skipped = await store.add(files);
    if (skipped) setNotice(`Folders can't be opened (${skipped} skipped)`);
  }, []);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(t);
  }, [notice]);

  const [handle, setHandle] = useState<ViewerHandle | null>(null);
  if (import.meta.env.MODE === 'e2e') (window as unknown as { __handle: ViewerHandle | null }).__handle = handle; // test hook; absent from production builds
  useEffect(() => handle?.onChange(() => tick((n) => n + 1)), [handle]);
  useEffect(() => onFullscreenChange(setFs), []);

  // A hand gesture is not a click, so the browser may refuse real full screen; then the app fills the window itself.
  const appFullRef = useRef(false);
  appFullRef.current = appFull;
  const setFullscreen = useCallback((on: boolean) => {
    if (!on) { setAppFull(false); void exitFullscreen().catch(() => {}); return; }
    if (host.current) void enterFullscreen(host.current).catch(() => setAppFull(true));
  }, []);
  const toggleFullscreen = useCallback(() => setFullscreen(!(document.fullscreenElement || appFullRef.current)), [setFullscreen]);
  useEffect(() => { if (!selected) setAppFull(false); }, [selected]); // with nothing open there are no controls to hide
  useEffect(() => {
    if (!appFull) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setAppFull(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [appFull]);
  useKeyboard(handle, toggleFullscreen);

  // Gestures: camera frames -> engine -> dispatcher. Off by default; turning it off ends the camera.
  const handleRef = useRef(handle);
  handleRef.current = handle;
  const settingsOpen = useRef(settings);
  settingsOpen.current = settings;
  const gesturesNow = useRef(profile.gestures);
  gesturesNow.current = profile.gestures;
  const selectFile = useCallback((delta: -1 | 1) => {
    const list = store.items(), at = list.findIndex((i) => i.id === store.selected()?.id), next = list[at + delta];
    if (at >= 0 && next) store.select(next.id); // at either end it stays
  }, []);
  const profileRef = useRef(profile);
  profileRef.current = profile;
  const toggleSidebar = useCallback(() => update({ ...profileRef.current, sidebarOpen: !profileRef.current.sidebarOpen }), [update]);
  const dispatch = useMemo(() => createDispatcher({ handle: () => handleRef.current, layer: aim.set, fullscreen: (on) => (on === 'toggle' ? toggleFullscreen() : setFullscreen(on)), toggleSidebar, selectFile }), [aim, setFullscreen, toggleFullscreen, toggleSidebar, selectFile]);
  if (import.meta.env.MODE === 'e2e') (window as unknown as { __dispatch: typeof dispatch }).__dispatch = dispatch; // test hook; absent from production builds
  const reach = profile.reach[profile.view];
  useEffect(() => tracker.setReach(reach), [tracker, reach]);
  useEffect(() => {
    if (!profile.gestures) return;
    const engine = createGestureEngine();
    // The hand readout shows only while the camera runs: "No hand in view" would hide why when it never started.
    const readout = (s: TrackerStatus) => aim.seen(s === 'running' ? (aim.get().poses ?? []) : null);
    const offStatus = tracker.onStatus((s) => { const m = CAMERA_NOTICE[s]; if (m) setNotice(m); readout(s); });
    void tracker.start({ deviceId: profile.cameraId, reach });
    const off = tracker.onFrame((f) => {
      aim.seen(f.hands.map((h) => ({ hand: h.side, name: poseOf(h) })));
      for (const e of engine.update(f)) { dispatch(e); const label = labelFor(e); if (label) aim.say(label); }
    });
    readout(tracker.status());
    return () => { off(); offStatus(); if (!(settingsOpen.current && !gesturesNow.current)) tracker.stop(); aim.set(null, null); aim.seen(null); }; // switched off with Settings open: its camera preview stops it when it closes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tracker, aim, dispatch, profile.gestures, profile.cameraId]);

  const dialog = pasting && <PasteLinkDialog onAdd={(l) => { store.addLink(l); setPasting(false); }} onClose={() => setPasting(false)} />;
  const panel = settings && <SettingsPanel profile={profile} tracker={tracker} onChange={update} onClose={() => setSettings(false)} />;
  const toast = notice && (
    <div role="status" style={{ position: 'fixed', top: 16, left: '50%', transform: 'translateX(-50%)', background: 'var(--surface-2)', border: '1px solid var(--border-strong)', borderRadius: 'var(--radius)', padding: '12px 16px', fontSize: 14, zIndex: 10 }}>{notice}</div>
  );
  if (!selected) {
    return <>{toast}{dialog}{panel}<AimLayer aim={aim} /><StartScreen onOpenFiles={openFiles} onPasteLink={() => setPasting(true)} onOpenSettings={() => setSettings(true)} /></>;
  }
  return (
    <>{toast}{dialog}{panel}
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <div style={{ flex: 1, minHeight: 0, display: 'flex' }}>
        {!(fs || appFull) && (
          <Sidebar
            items={items}
            selectedId={selected.id}
            collapsed={collapsed}
            onToggle={() => update({ ...profile, sidebarOpen: collapsed })}
            onSelect={store.select}
            onRemove={store.remove}
            onAddFiles={openFiles}
            onPasteLink={() => setPasting(true)}
            onOpenSettings={() => setSettings(true)}
          />
        )}
        <ViewerHost ref={host} item={selected} onHandle={setHandle} overlay={<AimLayer aim={aim} />} />
      </div>
      {!(fs || appFull) && <Footer position={handle?.position() ?? null} onPrev={() => handle?.prev()} onNext={() => handle?.next()} onFullscreen={toggleFullscreen} />}
    </div>
    </>
  );
}
