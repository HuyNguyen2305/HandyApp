import type { Side } from '../gestures/types';
import type { Pose } from './aim';

type Props = { pointer: { x: number; y: number; hand?: Side } | null; highlight: DOMRect | null; poses?: Pose[] | null; label?: string | null };
const pill = { position: 'absolute', padding: '6px 12px', borderRadius: 'var(--radius)', background: 'var(--surface-2)', border: '1px solid var(--border-strong)', color: 'var(--text)' } as const;
const handColour = (hand?: Side) => (hand === 'right' ? 'var(--hand-right)' : 'var(--hand-left)');

// Never takes clicks. The dot shows where the finger points and the ring which target it is over; the hand shapes seen
// and the name of the gesture just recognised (just below it), both at the top centre, clear of the corner buttons, let the person know the camera sees them and what it understood.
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
      {poses && (
        <div data-testid="gesture-hands" style={{ ...pill, top: 16, left: '50%', transform: 'translateX(-50%)', display: 'flex', gap: 12, fontSize: 'var(--fs-small)', color: 'var(--text-2)' }}>
          {poses.length ? poses.map((p) => (
            <span key={p.hand} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: handColour(p.hand) }} />{p.name}
            </span>
          )) : 'No hand in view'}
        </div>
      )}
    </div>
    {poses && <div role="status" style={{ position: 'fixed', top: 60, left: 0, right: 0, display: 'flex', justifyContent: 'center', pointerEvents: 'none', zIndex: 'var(--z-gesture)' }}>
      {label && <span style={{ ...pill, position: 'static', fontSize: 'var(--fs-gesture)', fontWeight: 600 }}>{label}</span>}
    </div>}
    </>
  );
}
