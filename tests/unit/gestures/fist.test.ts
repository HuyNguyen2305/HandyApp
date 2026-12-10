import { fistRecognizer } from '../../../src/gestures/fist';
import type { GestureEvent } from '../../../src/gestures/types';
import { fist, openPalm, point } from '../hands/synthetic';
import { frames, run } from './frames';

const setup = () => { const r = fistRecognizer(), f = frames(); return { r, f, feed: (fr: Parameters<typeof r.update>[0]) => r.update(fr).events }; };
const pans = (ev: GestureEvent[]) => ev.filter((e) => e.type === 'pan') as Extract<GestureEvent, { type: 'pan' }>[];
const sum = (ev: GestureEvent[]) => pans(ev).reduce((a, e) => ({ dx: a.dx + e.dx, dy: a.dy + e.dy }), { dx: 0, dy: 0 });

describe('fist recognizer: drag', () => {
  it('a fist moving right by 0.1 pans by about +0.1 in x, and down by 0.1 in y', () => {
    const a = setup();
    const right = sum(run(a.f, 0, 600, (t) => [{ side: 'right', landmarks: fist({ x: 0.3 + 0.1 * Math.min(1, t / 500), y: 0.6 }) }], a.feed));
    expect(right.dx).toBeGreaterThan(0.08);
    expect(right.dx).toBeLessThan(0.12);
    const b = setup();
    const down = sum(run(b.f, 0, 600, (t) => [{ side: 'right', landmarks: fist({ x: 0.5, y: 0.5 + 0.1 * Math.min(1, t / 500) }) }], b.feed));
    expect(down.dy).toBeGreaterThan(0.08);
    expect(Math.abs(down.dx)).toBeLessThan(0.005);
  });

  it('a still fist, or one that only trembles, does not pan', () => {
    const a = setup();
    const ev = run(a.f, 0, 1000, (t) => [{ side: 'right', landmarks: fist({ x: 0.5 + 0.002 * Math.sin(t / 50), y: 0.6 }) }], a.feed);
    expect(pans(ev)).toEqual([]);
  });

  it('slow movement still pans: it adds up instead of being lost to the deadband', () => {
    const a = setup();
    const ev = run(a.f, 0, 1000, (t) => [{ side: 'right', landmarks: fist({ x: 0.3 + 0.0015 * (t / (1000 / 30)), y: 0.6 }) }], a.feed);
    expect(sum(ev).dx).toBeGreaterThan(0.03);
  });

  it('owns a fist, and owns nothing for a palm or a pointing hand', () => {
    const { r, f } = setup();
    expect(r.update(f.at(0, [{ side: 'right', landmarks: fist() }])).owns).toEqual(['right']);
    for (const make of [openPalm, point]) expect(setup().r.update(frames().at(0, [{ side: 'right', landmarks: make() }]))).toEqual({ events: [], owns: [] });
  });

  it('the hand opening and closing elsewhere does not pan by the distance it travelled meanwhile', () => {
    const { r, f } = setup();
    r.update(f.at(0, [{ side: 'right', landmarks: fist({ x: 0.2 }) }]));
    r.update(f.at(33, [{ side: 'right', landmarks: openPalm({ x: 0.2 }) }]));
    r.update(f.at(66, [{ side: 'right', landmarks: openPalm({ x: 0.8 }) }]));
    r.update(f.at(100, [{ side: 'right', landmarks: fist({ x: 0.8 }) }]));
    expect(pans(r.update(f.at(133, [{ side: 'right', landmarks: fist({ x: 0.8 }) }])).events)).toEqual([]);
  });
});

describe('fist recognizer: closing from a palm', () => {
  it('drift while the hand closes does not pan, a real move afterwards does', () => {
    const a = setup();
    run(a.f, 0, 300, () => [{ side: 'right', landmarks: openPalm({ x: 0.5, y: 0.6 }) }], a.feed);
    const closing = run(a.f, 333, 800, (t) => [{ side: 'right', landmarks: fist({ x: 0.5 + 0.02 * ((t - 333) / 467), y: 0.6 }) }], a.feed);
    expect(pans(closing)).toEqual([]);
    const moving = run(a.f, 833, 1500, (t) => [{ side: 'right', landmarks: fist({ x: 0.52 + 0.2 * Math.min(1, (t - 833) / 500), y: 0.6 }) }], a.feed);
    expect(sum(moving).dx).toBeGreaterThan(0.1);
  });
});

describe('fist recognizer: hold still to play or pause', () => {
  const still = (x = 0.5) => () => [{ side: 'right' as const, landmarks: fist({ x, y: 0.6 }) }];
  const count = (ev: GestureEvent[]) => ev.filter((e) => e.type === 'playpause').length;

  it('a fist held still 2.1 s plays/pauses once; 1.9 s does nothing', () => {
    const a = setup();
    expect(count(run(a.f, 0, 1900, still(), a.feed))).toBe(0);
    const b = setup();
    expect(count(run(b.f, 0, 2100, still(), b.feed))).toBe(1);
  });

  it('moving the fist restarts the count', () => {
    const a = setup();
    run(a.f, 0, 1500, still(0.3), a.feed);
    expect(count(run(a.f, 1533, 3000, still(0.5), a.feed))).toBe(0);
    expect(count(run(a.f, 3033, 3700, still(0.5), a.feed))).toBe(1);
  });

  it('holding longer does not repeat', () => {
    const a = setup();
    expect(count(run(a.f, 0, 6000, still(), a.feed))).toBe(1);
  });

  it('one lost frame does not make a held fist toggle a second time', () => {
    const a = setup();
    const ev = [
      ...run(a.f, 0, 2100, still(), a.feed),
      ...a.feed(a.f.at(2133, [])),
      ...run(a.f, 2167, 5000, still(), a.feed),
    ];
    expect(count(ev)).toBe(1);
  });

  // Changed 2026-12-10: a fist is nearly always made from an open hand, so it must pause too, or play/pause only works the first time.
  it('a fist that just closed from an open palm pauses after 2 s, once', () => {
    const a = setup();
    const palm = () => [{ side: 'right' as const, landmarks: openPalm({ x: 0.5, y: 0.6 }) }];
    run(a.f, 0, 300, palm, a.feed);
    expect(count(run(a.f, 333, 4000, still(), a.feed))).toBe(1);
  });
});

describe('fist recognizer: full screen by changing hand', () => {
  const pose = (make: typeof fist | typeof openPalm | typeof point) => () => [{ side: 'right' as const, landmarks: make({ x: 0.5, y: 0.6 }) }];
  const fs = (ev: GestureEvent[]) => ev.filter((e) => e.type === 'fullscreen').map((e) => (e as { on: boolean | 'toggle' }).on);

  it('a fist held 0.4 s, then an open palm within 0.5 s, toggles full screen (gesture 9), once', () => {
    const a = setup();
    const ev = [...run(a.f, 0, 400, pose(fist), a.feed), ...run(a.f, 433, 3000, pose(openPalm), a.feed)];
    expect(fs(ev)).toEqual(['toggle']);
  });

  it('an open palm held 0.4 s, then a fist within 0.5 s, turns full screen off, once', () => {
    const a = setup();
    const ev = [...run(a.f, 0, 400, pose(openPalm), a.feed), ...run(a.f, 433, 3000, pose(fist), a.feed)];
    expect(fs(ev)).toEqual([false]);
  });

  it('a palm that was never a fist, or a fist that was never a palm, does nothing', () => {
    const a = setup(), b = setup();
    expect(fs(run(a.f, 0, 2000, pose(openPalm), a.feed))).toEqual([]);
    expect(fs(run(b.f, 0, 2000, pose(fist), b.feed))).toEqual([]);
  });

  it('a change that takes longer than 0.5 s, or that follows a pose held under 0.3 s, does nothing', () => {
    const slow = setup();
    const ev = [...run(slow.f, 0, 500, pose(fist), slow.feed), ...run(slow.f, 533, 1300, pose(point), slow.feed), ...run(slow.f, 1333, 2000, pose(openPalm), slow.feed)];
    expect(fs(ev)).toEqual([]);
    const brief = setup();
    const ev2 = [...run(brief.f, 0, 150, pose(fist), brief.feed), ...run(brief.f, 183, 1500, pose(openPalm), brief.feed)];
    expect(fs(ev2)).toEqual([]);
  });

  it('a fist that is panning, then opened, is not full screen; nor is a grab right after a palm', () => {
    const a = setup();
    const moving = (t: number) => [{ side: 'right' as const, landmarks: fist({ x: 0.3 + 0.3 * (t / 500), y: 0.6 }) }];
    const ev = [...run(a.f, 0, 500, moving, a.feed), ...run(a.f, 533, 1500, pose(openPalm), a.feed)];
    expect(fs(ev)).toEqual([]);
    const b = setup();
    const grab = [...run(b.f, 0, 400, pose(openPalm), b.feed), ...run(b.f, 433, 1500, (t) => [{ side: 'right' as const, landmarks: fist({ x: 0.5 + 0.2 * Math.min(1, (t - 433) / 300), y: 0.6 }) }], b.feed)];
    expect(fs(grab)).toEqual([]);
    const c = setup();
    const brief = [...run(c.f, 0, 400, pose(openPalm), c.feed), ...run(c.f, 433, 600, pose(fist), c.feed), ...run(c.f, 633, 1500, pose(openPalm), c.feed)];
    expect(fs(brief)).toEqual([]);
  });

  // Changed 2026-12-10: closing straight after opening is the hand relaxing (the user's rule), so the hand leaves the camera in between.
  it('toggling on and then off again works once the hand has left the camera in between', () => {
    const a = setup();
    const ev = [...run(a.f, 0, 400, pose(fist), a.feed), ...run(a.f, 433, 1000, pose(openPalm), a.feed), ...run(a.f, 1033, 1400, () => [], a.feed),
      ...run(a.f, 1433, 2000, pose(openPalm), a.feed), ...run(a.f, 2033, 3000, pose(fist), a.feed)];
    expect(fs(ev)).toEqual(['toggle', false]);
  });
  it('closing the hand straight after it opened into full screen does not leave full screen', () => {
    const a = setup();
    const ev = [...run(a.f, 0, 400, pose(fist), a.feed), ...run(a.f, 433, 1000, pose(openPalm), a.feed), ...run(a.f, 1033, 2000, pose(fist), a.feed)];
    expect(fs(ev)).toEqual(['toggle']);
  });
});
