import { forwardRef, useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import type { SessionItem } from '../session/session-store';
import type { ViewerHandle } from '../viewers/contract';
import { viewerFor } from '../viewers/registry';
import { unsupported } from '../viewers/unsupported';

type Props = { item: SessionItem; onHandle: (h: ViewerHandle | null) => void; overlay?: ReactNode };

// The outer element goes full screen; the viewer mounts into the inner one.
export const ViewerHost = forwardRef<HTMLDivElement, Props>(({ item, onHandle, overlay }, ref) => {
  const inner = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Each mount gets its own slot, so a late-finishing viewer can only clear its own.
    const slot = document.createElement('div');
    slot.dataset.slot = '';
    slot.style.cssText = 'width:100%;height:100%;display:flex;overflow:auto';
    inner.current!.appendChild(slot);
    const el = slot;
    let handle: ViewerHandle | null = null;
    let stale = false;
    (async () => {
      let h: ViewerHandle;
      try { h = await viewerFor(item.kind).mount(el, item); }
      catch { h = await unsupported.mount(el, item); } // corrupt or mislabelled file: keep the session alive
      if (stale) { h.destroy(); return; }
      handle = h;
      onHandle(h);
    })();
    return () => { stale = true; handle?.destroy(); slot.remove(); onHandle(null); };
  }, [item, onHandle]);
  return (
    <div ref={ref} data-testid="viewer-host" style={{ flex: 1, minWidth: 0, background: 'var(--bg)' }}>
      <div ref={inner} style={{ width: '100%', height: '100%' }} />
      {overlay}
    </div>
  );
});
