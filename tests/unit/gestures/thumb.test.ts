import { thumbRecognizer } from '../../../src/gestures/thumb';
import type { GestureEvent } from '../../../src/gestures/types';
import { fist, openPalm, thumbDown, thumbUp } from '../hands/synthetic';
import { frames, run } from './frames';

const setup = () => { const r = thumbRecognizer(), f = frames(); return { r, f, feed: (fr: Parameters<typeof r.update>[0]) => r.update(fr).events }; };
const hold = (make: typeof thumbUp, x = 0.5) => () => [{ side: 'right' as const, landmarks: make({ x, y: 0.7 }) }];
const types = (ev: GestureEvent[], t: string) => ev.filter((e) => e.type === t);
const volumes = (ev: GestureEvent[]) => types(ev, 'volume').map((e) => (e as { delta: number }).delta);

describe('thumb recognizer', () => {
  it('a quick thumb up is one confirm, sent when it ends', () => {
    const { f, feed } = setup();
    const during = run(f, 0, 400, hold(thumbUp), feed);
    expect(types(during, 'confirm')).toHaveLength(0);
    const after = run(f, 433, 900, () => [{ side: 'right', landmarks: fist({ y: 0.7 }) }], feed);
    expect(types([...during, ...after], 'confirm')).toHaveLength(1);
  });

  it('a thumb up held for 1 s raises the volume in steps and does not confirm', () => {
    const { f, feed } = setup();
    const ev = [...run(f, 0, 1500, hold(thumbUp), feed), ...run(f, 1533, 2000, () => [], feed)];
    expect(volumes(ev).length).toBeGreaterThanOrEqual(2);
    expect(volumes(ev).every((d) => d > 0)).toBe(true);
    expect(types(ev, 'confirm')).toHaveLength(0);
  });

  it('a thumb down held for 1 s lowers the volume; a quick thumb down does nothing', () => {
    const a = setup();
    const down = run(a.f, 0, 1500, hold(thumbDown), a.feed);
    expect(volumes(down).length).toBeGreaterThanOrEqual(2);
    expect(volumes(down).every((d) => d < 0)).toBe(true);
    const b = setup();
    const quick = [...run(b.f, 0, 400, hold(thumbDown), b.feed), ...run(b.f, 433, 900, () => [], b.feed)];
    expect(quick.filter((e) => e.type !== 'pointer-lost')).toEqual([]);
  });

  it('a thumb up swiped right by 0.25 within a second toggles the file bar and does not confirm', () => {
    const { f, feed } = setup();
    const ev = [
      ...run(f, 0, 300, hold(thumbUp, 0.4), feed),
      ...run(f, 333, 700, (t) => hold(thumbUp, 0.4 + 0.25 * Math.min(1, (t - 333) / 300))(), feed),
      ...run(f, 733, 1500, () => [], feed),
    ];
    expect(types(ev, 'sidebar')).toHaveLength(1);
    expect(types(ev, 'confirm')).toHaveLength(0);
  });

  it('a thumb up swiped left does not toggle the file bar or confirm', () => {
    const { f, feed } = setup();
    const ev = [
      ...run(f, 0, 300, hold(thumbUp, 0.6), feed),
      ...run(f, 333, 700, (t) => hold(thumbUp, 0.6 - 0.25 * Math.min(1, (t - 333) / 300))(), feed),
      ...run(f, 733, 1500, () => [], feed),
    ];
    expect(types(ev, 'sidebar')).toHaveLength(0);
    expect(types(ev, 'confirm')).toHaveLength(0);
  });

  it('a fist or an open palm does nothing and owns nothing', () => {
    for (const make of [fist, openPalm]) {
      const { r, f } = setup();
      expect(r.update(f.at(0, [{ side: 'right', landmarks: make() }]))).toEqual({ events: [], owns: [] });
    }
  });

  it('owns the hand while the thumb is up', () => {
    const { r, f } = setup();
    expect(r.update(f.at(0, [{ side: 'right', landmarks: thumbUp() }])).owns).toEqual(['right']);
  });

  it('one lost frame does not end the hold or confirm early', () => {
    const { f, feed } = setup();
    const ev = [...run(f, 0, 300, hold(thumbUp), feed), ...feed(f.at(333, [])), ...run(f, 366, 500, hold(thumbUp), feed)];
    expect(types(ev, 'confirm')).toHaveLength(0);
  });
});
