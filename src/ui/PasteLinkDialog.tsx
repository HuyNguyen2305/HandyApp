import { useEffect, useRef, useState } from 'react';
import { parseVideoLink, type VideoLink } from '../session/video-link';

type Props = { onAdd: (link: VideoLink) => void; onClose: () => void };

export function PasteLinkDialog({ onAdd, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState(false);
  useEffect(() => { ref.current?.showModal(); }, []);
  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const link = parseVideoLink(String(new FormData(e.currentTarget).get('url')));
    if (link) onAdd(link); else setError(true);
  };
  return (
    <dialog ref={ref} onClose={onClose} aria-label="Paste a video link" style={{ background: 'var(--surface)', color: 'var(--text)', border: '1px solid var(--border-strong)', borderRadius: 'var(--radius)', padding: 24, width: 440 }}>
      <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <label htmlFor="video-url" style={{ fontWeight: 600 }}>Video link</label>
        <input id="video-url" name="url" autoFocus placeholder="YouTube, Vimeo or .mp4 link" onChange={() => setError(false)}
          style={{ height: 'var(--touch)', padding: '0 12px', borderRadius: 'var(--radius)', border: '1px solid var(--border-strong)', background: 'var(--bg)', color: 'var(--text)', fontSize: 15 }} />
        {error && <span role="alert" style={{ color: 'var(--muted)', fontSize: 14 }}>That isn't a YouTube, Vimeo or .mp4 link.</span>}
        <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary" data-gesture-default>Open</button>
        </div>
      </form>
    </dialog>
  );
}
