import type { Position } from '../viewers/contract';

type Props = { position: Position | null; onPrev: () => void; onNext: () => void; onFullscreen: () => void };

export function Footer({ position, onPrev, onNext, onFullscreen }: Props) {
  return (
    <footer
      data-testid="footer"
      style={{ height: 'var(--footer-h)', background: 'var(--surface)', borderTop: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 16, flexShrink: 0 }}
    >
      <button className="btn btn-secondary" onClick={onPrev}>Previous</button>
      <span style={{ minWidth: 80, textAlign: 'center', color: 'var(--text-2)', fontSize: 15 }}>{position?.label ?? ''}</span>
      <button className="btn btn-secondary" onClick={onNext}>Next</button>
      <button className="btn btn-primary" onClick={onFullscreen}>Full screen</button>
    </footer>
  );
}
