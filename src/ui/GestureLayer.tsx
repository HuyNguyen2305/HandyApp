import type { Side } from '../gestures/types';

type Props = { pointer: { x: number; y: number; hand?: Side } | null; highlight: DOMRect | null };

// Decoration only: shows where the finger points and which target it is over. It never takes clicks.
export function GestureLayer({ pointer, highlight }: Props) {
  return (
    <div data-testid="gesture-layer" aria-hidden="true" style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 'var(--z-gesture)' as unknown as number }}>
      {highlight && (
        <div
          data-testid="gesture-ring"
          style={{ position: 'absolute', left: highlight.left, top: highlight.top, width: highlight.width, height: highlight.height, border: 'var(--gesture-ring) solid var(--hand-left)', borderRadius: 'var(--radius)' }}
        />
      )}
      {pointer && (
        <div
          data-testid="gesture-dot"
          style={{ position: 'absolute', left: `${pointer.x * 100}%`, top: `${pointer.y * 100}%`, width: 'var(--gesture-dot)', height: 'var(--gesture-dot)', marginLeft: 'calc(var(--gesture-dot) / -2)', marginTop: 'calc(var(--gesture-dot) / -2)', borderRadius: '50%', background: pointer.hand === 'right' ? 'var(--hand-right)' : 'var(--hand-left)', opacity: 0.85 }}
        />
      )}
    </div>
  );
}
