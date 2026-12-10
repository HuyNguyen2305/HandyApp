import { useRef } from 'react';
import type { SessionItem } from '../session/session-store';

type Props = {
  items: SessionItem[];
  selectedId: string | null;
  collapsed: boolean;
  onToggle: () => void;
  onSelect: (id: string) => void;
  onRemove: (id: string) => void;
  onAddFiles: (files: File[]) => void;
  onPasteLink: () => void;
  onOpenSettings: () => void;
};

export function Sidebar({ items, selectedId, collapsed, onToggle, onSelect, onRemove, onAddFiles, onPasteLink, onOpenSettings }: Props) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <aside
      data-testid="sidebar"
      style={{ width: collapsed ? 'var(--sidebar-closed)' : 'var(--sidebar-open)', background: 'var(--surface)', borderRight: '1px solid var(--border)', display: 'flex', flexDirection: 'column', padding: 12, gap: 8, flexShrink: 0 }}
    >
      <div style={{ display: 'flex', justifyContent: collapsed ? 'center' : 'space-between', alignItems: 'center' }}>
        {!collapsed && <span style={{ fontWeight: 600, fontSize: 15, paddingLeft: 8 }}>Hand Remote</span>}
        <button className="icon-btn" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} onClick={onToggle}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M9 4v16" /></svg>
        </button>
      </div>
      <ul data-gesture-scroll style={{ listStyle: 'none', margin: 0, padding: 0, flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 4 }}>
        {items.map((it) => (
          <li key={it.id} style={{ display: 'flex' }}>
            <button
              onClick={() => onSelect(it.id)}
              aria-current={it.id === selectedId}
              title={it.name}
              style={{ flex: 1, minWidth: 0, height: 'var(--touch)', border: 0, borderRadius: 'var(--radius)', background: it.id === selectedId ? 'var(--selected)' : 'transparent', textAlign: collapsed ? 'center' : 'left', padding: '0 12px', fontSize: 14, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
            >
              {collapsed ? it.name.slice(0, 1).toUpperCase() : it.name}
            </button>
            {!collapsed && (
              <button className="icon-btn" aria-label={`Remove ${it.name}`} onClick={() => onRemove(it.id)}>×</button>
            )}
          </li>
        ))}
      </ul>
      <button className="btn btn-secondary" aria-label="Open another file" onClick={() => input.current?.click()} style={{ padding: 0 }}>
        {collapsed ? '+' : 'Open another file'}
      </button>
      <button className="btn btn-secondary" aria-label="Paste a video link" onClick={onPasteLink} style={{ padding: 0 }}>
        {collapsed ? '▶' : 'Paste a video link'}
      </button>
      <button className="btn btn-secondary" aria-label="Settings" onClick={onOpenSettings} style={{ padding: 0 }}>
        {collapsed ? '⚙' : 'Settings'}
      </button>
      <input ref={input} type="file" multiple hidden data-testid="file-input" onChange={(e) => { onAddFiles(Array.from(e.target.files ?? [])); e.target.value = ''; }} />
    </aside>
  );
}
