import { pointerRecognizer } from '../../../src/gestures/pointer';
import { fist, openPalm, point } from '../hands/synthetic';
import { frames, run } from './frames';

const feed = (r: ReturnType<typeof pointerRecognizer>) => (f: Parameters<ReturnType<typeof pointerRecognizer>['update']>[0]) => r.update(f).events;

describe('pointer recognizer', () => {
  it('follows the index fingertip while pointing, and owns the hand', () => {
    const r = pointerRecognizer(), f = frames();
    const lm = point({ x: 0.4, y: 0.7 });
    const out = r.update(f.at(0, [{ side: 'right', landmarks: lm }]));
    expect(out.owns).toEqual(['right']);
    expect(out.events).toEqual([{ type: 'pointer', hand: 'right', x: lm[8].x, y: lm[8].y }]);
  });

  it('points even with the thumb out (real hands do)', () => {
    const lm = point({ x: 0.5, y: 0.6 });
    const r = pointerRecognizer();
    const hand = openPalm({ x: 0.5, y: 0.6 }).map((p, i) => ([9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20].includes(i) ? lm[i] : p));
    const out = r.update(frames().at(0, [{ side: 'left', landmarks: hand }]));
    expect(out.events[0]?.type).toBe('pointer');
  });

  it('emits nothing for an open palm or a fist', () => {
    for (const lm of [openPalm(), fist()]) {
      const out = pointerRecognizer().update(frames().at(0, [{ side: 'right', landmarks: lm }]));
      expect(out).toEqual({ events: [], owns: [] });
    }
  });

  it('says pointer-lost once when the pose ends, then nothing', () => {
    const r = pointerRecognizer(), f = frames();
    run(f, 0, 100, () => [{ side: 'right', landmarks: point() }], feed(r));
    const after = run(f, 150, 400, () => [{ side: 'right', landmarks: fist() }], feed(r));
    expect(after.filter((e) => e.type === 'pointer-lost')).toEqual([{ type: 'pointer-lost', hand: 'right' }]);
  });

  it('says pointer-lost when the hand disappears', () => {
    const r = pointerRecognizer(), f = frames();
    r.update(f.at(0, [{ side: 'right', landmarks: point() }]));
    expect(r.update(f.at(33, [])).events).toEqual([{ type: 'pointer-lost', hand: 'right' }]);
    expect(r.update(f.at(66, [])).events).toEqual([]);
  });

  it('clamps to 0..1', () => {
    const lm = point({ x: 0.97, y: 0.05, scale: 0.2 });
    const e = pointerRecognizer().update(frames().at(0, [{ side: 'right', landmarks: lm }])).events[0] as { x: number; y: number };
    expect(e.x).toBeLessThanOrEqual(1);
    expect(e.y).toBeGreaterThanOrEqual(0);
  });
});
