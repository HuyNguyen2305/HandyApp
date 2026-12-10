import { createGestureEngine } from '../../../src/gestures/engine';
import type { GestureEvent, Recognizer } from '../../../src/gestures/types';
import { fist, openPalm } from '../hands/synthetic';
import { frames } from './frames';

describe('gesture engine', () => {
  it('returns the events a recognizer emits', () => {
    const ev: GestureEvent = { type: 'confirm' };
    const engine = createGestureEngine([{ update: () => ({ events: [ev], owns: [] }) }]);
    expect(engine.update(frames().at(0, []))).toEqual([ev]);
  });

  it('hides hands a recognizer owns from the ones after it', () => {
    const seen: string[][] = [];
    const first: Recognizer = { update: () => ({ events: [], owns: ['left'] }) };
    const second: Recognizer = { update: (f) => { seen.push(f.hands.map((h) => h.side)); seen.push([String(f.twoHandDistance)]); return { events: [], owns: [] }; } };
    const f = frames().at(0, [{ side: 'left', landmarks: fist() }, { side: 'right', landmarks: openPalm({ x: 0.2 }) }]);
    createGestureEngine([first, second]).update(f);
    expect(seen).toEqual([['right'], ['null']]);
  });

  it('drops a pointer-lost when another recognizer pointed with the same hand this frame', () => {
    const lost: Recognizer = { update: () => ({ events: [{ type: 'pointer-lost', hand: 'left' }, { type: 'pointer-lost', hand: 'right' }], owns: [] }) };
    const pointed: Recognizer = { update: () => ({ events: [{ type: 'pointer', hand: 'left', x: 0.1, y: 0.2 }], owns: [] }) };
    expect(createGestureEngine([lost, pointed]).update(frames().at(0, []))).toEqual([
      { type: 'pointer-lost', hand: 'right' },
      { type: 'pointer', hand: 'left', x: 0.1, y: 0.2 },
    ]);
  });

  describe('the pause after a gesture (the user asked for about 1 s, so the end of one gesture is not read as the next)', () => {
    // A recognizer that says whatever the test queues for the next frame.
    const scripted = () => { const queue: GestureEvent[][] = []; return { queue, r: { update: () => ({ events: queue.shift() ?? [], owns: [] }) } as Recognizer }; };
    const at = (ms: number) => frames().at(ms, []);

    it('after a swipe, other finished gestures are ignored for 1 s, then work again', () => {
      const { queue, r } = scripted(), engine = createGestureEngine([r]);
      queue.push([{ type: 'swipe', hand: 'right', dir: 'right' }], [{ type: 'swipe', hand: 'right', dir: 'left' }], [{ type: 'fullscreen', on: true }], [{ type: 'confirm' }]);
      expect(engine.update(at(0))).toEqual([{ type: 'swipe', hand: 'right', dir: 'right' }]);
      expect(engine.update(at(300))).toEqual([]); // the hand coming back
      expect(engine.update(at(900))).toEqual([]);
      expect(engine.update(at(1050))).toEqual([{ type: 'confirm' }]);
    });

    it('the pointer keeps moving during the pause, and an ongoing drag can still end', () => {
      const { queue, r } = scripted(), engine = createGestureEngine([r]);
      queue.push([{ type: 'confirm' }], [{ type: 'pointer', hand: 'left', x: 0.1, y: 0.2 }, { type: 'pointer-lost', hand: 'right' }, { type: 'drag', hand: 'left', phase: 'end', dx: 0, dy: 0 }]);
      engine.update(at(0));
      expect(engine.update(at(100))).toEqual([
        { type: 'pointer', hand: 'left', x: 0.1, y: 0.2 }, { type: 'pointer-lost', hand: 'right' }, { type: 'drag', hand: 'left', phase: 'end', dx: 0, dy: 0 },
      ]);
    });

    // Review 2026-12-10: dropping these froze a pan on the other hand and left a drag with no start.
    it('continuous gestures (drag, pan, zoom, scroll, volume) pass during the pause', () => {
      const { queue, r } = scripted(), engine = createGestureEngine([r]);
      const during: GestureEvent[] = [
        { type: 'drag', hand: 'left', phase: 'start', dx: 0, dy: 0 }, { type: 'drag', hand: 'left', phase: 'move', dx: 0.1, dy: 0 },
        { type: 'pan', dx: 0.1, dy: 0 }, { type: 'zoom', factor: 1.1 }, { type: 'scroll', hand: 'left', dy: 0.1, x: 0, y: 0 }, { type: 'volume', delta: 0.05 },
      ];
      queue.push([{ type: 'choose', hand: 'right', x: 0, y: 0 }], during);
      engine.update(at(0));
      expect(engine.update(at(300))).toEqual(during);
    });

    it('continuous gestures (zoom, pan, scroll, volume) do not start a pause', () => {
      const { queue, r } = scripted(), engine = createGestureEngine([r]);
      queue.push([{ type: 'zoom', factor: 1.1 }], [{ type: 'pan', dx: 0.1, dy: 0 }], [{ type: 'volume', delta: 0.05 }], [{ type: 'scroll', hand: 'left', dy: 0.1, x: 0, y: 0 }]);
      for (const ms of [0, 33, 66, 100]) expect(engine.update(at(ms))).toHaveLength(1);
    });
  });

  it('with no recognizers returns nothing', () => {
    expect(createGestureEngine([]).update(frames().at(0, []))).toEqual([]);
  });
});
