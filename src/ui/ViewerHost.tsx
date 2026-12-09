import { forwardRef } from 'react';
import type { SessionItem } from '../session/session-store';

// The viewer mounts into this element; it is also the element that goes full screen.
export const ViewerHost = forwardRef<HTMLDivElement, { item: SessionItem }>(({ item }, ref) => (
  <div ref={ref} data-testid="viewer-host" style={{ flex: 1, minWidth: 0, background: 'var(--bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--muted)' }}>
    {item.name}
  </div>
));
