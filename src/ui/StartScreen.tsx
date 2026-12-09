import { useRef } from 'react';

type Props = {
  onOpenFiles: (files: File[]) => void;
  onPasteLink: () => void;
  onOpenSettings: () => void;
};

export function StartScreen({ onOpenFiles, onPasteLink, onOpenSettings }: Props) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', padding: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontWeight: 600, fontSize: 15 }}>Hand Remote</span>
        <button className="icon-btn" aria-label="Settings" onClick={onOpenSettings}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1" /></svg>
        </button>
      </div>
      <div
        data-testid="drop-area"
        style={{ flex: 1, margin: '24px 48px 48px', border: '1.5px dashed var(--dashed)', borderRadius: 20, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16 }}
      >
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="var(--muted)" strokeWidth="1.6" aria-hidden="true"><path d="M12 15V4M7 9l5-5 5 5" /><path d="M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4" /></svg>
        <h1 style={{ margin: 0, fontSize: 28, fontWeight: 600 }}>Drop a file to present</h1>
        <p style={{ margin: 0, fontSize: 15, color: 'var(--muted)' }}>PDFs, slides, books, code, images and video. Files stay on this computer.</p>
        <div style={{ display: 'flex', gap: 12, marginTop: 8 }}>
          <button className="btn btn-primary" onClick={() => input.current?.click()}>Open a file</button>
          <button className="btn btn-secondary" onClick={onPasteLink}>Paste a video link</button>
        </div>
        <input
          ref={input}
          type="file"
          multiple
          hidden
          data-testid="file-input"
          onChange={(e) => { onOpenFiles(Array.from(e.target.files ?? [])); e.target.value = ''; }}
        />
      </div>
    </div>
  );
}
