type Props = { pointer: { x: number; y: number } | null; highlight: DOMRect | null };

// Decoration only: shows where the finger points and which target it is over. It never takes clicks.
export function GestureLayer({ pointer, highlight }: Props) {
  return (
    <div data-testid="gesture-layer" aria-hidden="true" style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 20 }}>
      {highlight && (
        <div
          data-testid="gesture-ring"
          style={{ position: 'absolute', left: highlight.left, top: highlight.top, width: highlight.width, height: highlight.height, border: '2px solid var(--hand-left)', borderRadius: 'var(--radius)' }}
        />
      )}
      {pointer && (
        <div
          data-testid="gesture-dot"
          style={{ position: 'absolute', left: `${pointer.x * 100}%`, top: `${pointer.y * 100}%`, width: 20, height: 20, marginLeft: -10, marginTop: -10, borderRadius: '50%', background: 'var(--hand-left)', opacity: 0.85 }}
        />
      )}
    </div>
  );
}
