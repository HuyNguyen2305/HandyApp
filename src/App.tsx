import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { StartScreen } from './ui/StartScreen';
import { Sidebar } from './ui/Sidebar';
import { Footer } from './ui/Footer';
import { ViewerHost } from './ui/ViewerHost';
import { useKeyboard } from './ui/useKeyboard';
import { enterFullscreen, exitFullscreen, onFullscreenChange } from './ui/fullscreen';
import { createSessionStore } from './session/session-store';
import type { ViewerHandle } from './viewers/contract';

const store = createSessionStore();
const subscribe = store.subscribe;
const snapshot = () => store.items();

export function App() {
  const items = useSyncExternalStore(subscribe, snapshot);
  const selected = useSyncExternalStore(subscribe, () => store.selected());
  const [collapsed, setCollapsed] = useState(false);
  const [fs, setFs] = useState(false);
  const [, tick] = useState(0);
  const host = useRef<HTMLDivElement>(null);

  const [handle, setHandle] = useState<ViewerHandle | null>(null);
  useEffect(() => handle?.onChange(() => tick((n) => n + 1)), [handle]);
  useEffect(() => onFullscreenChange(setFs), []);

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) void exitFullscreen();
    else if (host.current) void enterFullscreen(host.current);
  }, []);
  useKeyboard(handle, toggleFullscreen);

  if (!selected) {
    return <StartScreen onOpenFiles={(f) => store.add(f)} onPasteLink={() => {}} onOpenSettings={() => {}} />;
  }
  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <div style={{ flex: 1, minHeight: 0, display: 'flex' }}>
        {!fs && (
          <Sidebar
            items={items}
            selectedId={selected.id}
            collapsed={collapsed}
            onToggle={() => setCollapsed((c) => !c)}
            onSelect={store.select}
            onRemove={store.remove}
            onAddFiles={(f) => store.add(f)}
          />
        )}
        <ViewerHost ref={host} item={selected} onHandle={setHandle} />
      </div>
      {!fs && <Footer position={handle?.position() ?? null} onPrev={() => handle?.prev()} onNext={() => handle?.next()} onFullscreen={toggleFullscreen} />}
    </div>
  );
}
