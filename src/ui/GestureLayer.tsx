import type { Side } from '../gestures/types';
import type { Pose } from './aim';

type Props = { pointer: { x: number; y: number; hand?: Side } | null; highlight: DOMRect | null; poses?: Pose[] | null; label?: string | null };
const pill = { padding: 'var(--gesture-pill-pad)', borderRadius: 'var(--radius)', background: 'var(--surface-2)', border: '1px solid var(--border-strong)', color: 'var(--text)' } as const;
const handColour = (hand?: Side) => (hand === 'right' ? 'var(--hand-right)' : 'var(--hand-left)');

// Never takes clicks. The dot shows where the finger points and the ring which target it is over. Low in the middle, clear of the
// corner buttons and of the notices at the top: the name of the gesture just recognised, and under it the hand shapes the camera sees,
// so the person knows it sees them and what it understood.
export function GestureLayer({ pointer, highlight, poses = null, label = null }: Props) {
  return (
    <>
    <div data-testid="gesture-layer" aria-hidden="true" style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 'var(--z-gesture)' }}>
      {highlight && (
        <div
          data-testid="gesture-ring"
          style={{ position: 'absolute', left: highlight.left, top: highlight.top, width: highlight.width, height: highlight.height, border: 'var(--gesture-ring) solid var(--hand-left)', borderRadius: 'var(--radius)' }}
        />
      )}
      {pointer && (
        <div
          data-testid="gesture-dot"
          style={{ position: 'absolute', left: `${pointer.x * 100}%`, top: `${pointer.y * 100}%`, width: 'var(--gesture-dot)', height: 'var(--gesture-dot)', marginLeft: 'calc(var(--gesture-dot) / -2)', marginTop: 'calc(var(--gesture-dot) / -2)', borderRadius: '50%', background: handColour(pointer.hand), opacity: 0.85 }}
        />
      )}
    </div>
    {poses && (
      <div style={{ position: 'fixed', left: 0, right: 0, bottom: 'calc(var(--footer-h) + var(--gesture-inset))', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 'var(--gesture-gap)', pointerEvents: 'none', zIndex: 'var(--z-gesture)' }}>
        <div role="status">{label && <span style={{ ...pill, display: 'inline-block', fontSize: 'var(--fs-gesture)', fontWeight: 600 }}>{label}</span>}</div>
        <div data-testid="gesture-hands" aria-hidden="true" style={{ ...pill, display: 'flex', gap: 'var(--gesture-gap)', fontSize: 'var(--fs-small)', color: 'var(--text-2)' }}>
          {poses.length ? poses.map((p) => (
            <span key={p.hand} style={{ display: 'flex', alignItems: 'center', gap: 'calc(var(--gesture-gap) / 2)' }}>
              <span style={{ width: 'var(--gesture-swatch)', height: 'var(--gesture-swatch)', borderRadius: '50%', background: handColour(p.hand) }} />{p.name}
            </span>
          )) : 'No hand in view'}
        </div>
      </div>
    )}
    </>
  );
}
