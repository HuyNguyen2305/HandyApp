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

  it('with no recognizers returns nothing', () => {
    expect(createGestureEngine([]).update(frames().at(0, []))).toEqual([]);
  });
});
