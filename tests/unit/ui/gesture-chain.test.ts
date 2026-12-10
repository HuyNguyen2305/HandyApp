import { createGestureEngine } from '../../../src/gestures/engine';
import { createDispatcher } from '../../../src/ui/dispatch';
import type { ViewerHandle } from '../../../src/viewers/contract';
import { bloom, point } from '../hands/synthetic';
import { frames, run } from '../gestures/frames';

// Real engine and real dispatcher together: point, grip three fingers (the user, 2026-12-10), then move the gripped hand.
function drag(over: 'button' | 'plain') {
  const goTo = vi.fn();
  const handle = { position: () => ({ index: 2, count: 10, label: '' }), next() {}, prev() {}, goTo, zoom() {}, targets: () => [], onChange: () => () => {}, destroy() {} } satisfies ViewerHandle;
  const button = document.createElement('button'), plain = document.createElement('div');
  document.body.append(button, plain);
  document.elementFromPoint = vi.fn(() => (over === 'button' ? button : plain));
  const engine = createGestureEngine(), dispatch = createDispatcher({ handle: () => handle, layer: () => {}, fullscreen: () => {}, toggleSidebar: () => {}, selectFile: () => {} }), f = frames();
  const feed = (fr: Parameters<typeof engine.update>[0]) => { const ev = engine.update(fr); ev.forEach(dispatch); return ev; };
  run(f, 0, 300, () => [{ side: 'right', landmarks: point({ x: 0.4, y: 0.6 }) }], feed);
  run(f, 333, 600, () => [{ side: 'right', landmarks: bloom(0, { x: 0.4, y: 0.6 }) }], feed);
  run(f, 633, 1100, (t) => [{ side: 'right', landmarks: bloom(0, { x: 0.4 + Math.min(0.15, (t - 600) / 2000), y: 0.6 }) }], feed);
  return goTo;
}

it('pointing, gripping on a button and moving does not scrub the document', () => {
  expect(drag('button')).not.toHaveBeenCalled();
});

it('pointing, gripping on plain content and moving scrubs the document', () => {
  expect(drag('plain')).toHaveBeenCalled();
});
