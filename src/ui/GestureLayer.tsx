import type { Side } from '../gestures/types';
import type { Pose } from './aim';

type Props = { poses?: Pose[] | null; label?: string | null };
const pill = { padding: 'var(--gesture-pill-pad)', borderRadius: 'var(--radius)', background: 'var(--surface-2)', border: '1px solid var(--border-strong)', color: 'var(--text)' } as const;
const handColour = (hand?: Side) => (hand === 'right' ? 'var(--hand-right)' : 'var(--hand-left)');
// Seen: dimmed. Locked: the hand's colour, so the person knows to move (or keep holding) now. Spent: plain, with how to go again.
const nameStyle = (p: Pose) => (p.phase === 'locked' ? { color: handColour(p.hand), fontWeight: 600 } : { color: p.phase === 'seen' ? 'var(--muted)' : 'var(--text-2)' });

// Never takes clicks. Low in the middle, clear of the corner buttons and of the notices at the top: the name of the gesture just
// recognised, and under it the hand shapes the camera sees, so the person knows it sees them and what it understood.
export function GestureLayer({ poses = null, label = null }: Props) {
  if (!poses) return null;
  return (
    <div style={{ position: 'fixed', left: 0, right: 0, bottom: 'calc(var(--footer-h) + var(--gesture-inset))', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 'var(--gesture-gap)', pointerEvents: 'none', zIndex: 'var(--z-gesture)' }}>
      <div role="status">{label && <span style={{ ...pill, display: 'inline-block', fontSize: 'var(--fs-gesture)', fontWeight: 600 }}>{label}</span>}</div>
      <div data-testid="gesture-hands" aria-hidden="true" style={{ ...pill, display: 'flex', gap: 'var(--gesture-gap)', fontSize: 'var(--fs-small)', color: 'var(--text-2)' }}>
        {poses.length ? poses.map((p) => (
          <span key={p.hand} style={{ display: 'flex', alignItems: 'center', gap: 'calc(var(--gesture-gap) / 2)' }}>
            <span style={{ width: 'var(--gesture-swatch)', height: 'var(--gesture-swatch)', borderRadius: '50%', background: handColour(p.hand) }} />
            <span data-phase={p.phase} style={nameStyle(p)}>{p.name}</span>
          </span>
        )) : 'No hand in view'}
      </div>
    </div>
  );
}
