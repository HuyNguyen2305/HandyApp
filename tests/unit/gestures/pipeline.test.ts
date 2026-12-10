import { createDescriber } from '../../../src/hands/describe';
import { createHandModel } from '../../../src/hands/hand-model';
import { createGestureEngine } from '../../../src/gestures/engine';
import type { GestureEvent } from '../../../src/gestures/types';
import type { Landmark } from '../../../src/hands/types';
import { bloom, fist, hand, openPalm, pinch, point, thumbUp } from '../hands/synthetic';

// The whole chain the app runs: MediaPipe-shaped hands -> hand model (mirror, smoothing) -> describer (finger debounce) -> engine.
// The recognizer tests skip the smoothing and the debounce; these do not, so timing problems between them fail here.
// pose: one hand, or null when the hand is out of view; or a list of hands for two.
function chain(fps: number, pose: (t: number) => Landmark[] | Landmark[][] | null, until: number): GestureEvent[] {
  const model = createHandModel(), describer = createDescriber(), engine = createGestureEngine(), out: GestureEvent[] = [];
  for (let t = 0; t <= until; t += 1000 / fps) {
    const p = pose(t), hands = !p ? [] : Array.isArray(p[0]) ? (p as Landmark[][]) : [p as Landmark[]];
    const raw = hands.map((lm, i) => ({ label: (i ? 'Right' : 'Left') as 'Left' | 'Right', score: 0.9, world: [], gesture: { name: 'None', score: 0 }, landmarks: lm.map((q) => ({ ...q, x: 1 - q.x })) })); // unmirrored, as the camera sees it
    out.push(...engine.update(describer.describe(model.update(raw, t, 0), t)));
  }
  return out.filter((e) => e.type !== 'pointer' && e.type !== 'pointer-lost');
}
// When (ms) the first event of a type comes out of the chain, or null.
function firstAt(fps: number, pose: (t: number) => Landmark[], type: GestureEvent['type'], until: number): number | null {
  const model = createHandModel(), describer = createDescriber(), engine = createGestureEngine();
  for (let t = 0; t <= until; t += 1000 / fps) {
    const raw = [{ label: 'Left' as const, score: 0.9, world: [], gesture: { name: 'None', score: 0 }, landmarks: pose(t).map((q) => ({ ...q, x: 1 - q.x })) }];
    if (engine.update(describer.describe(model.update(raw, t, 0), t)).some((e) => e.type === type)) return t;
  }
  return null;
}
// Moves from a to b between from and to (ms), and stays.
const ramp = (t: number, from: number, to: number, a: number, b: number) => a + (b - a) * Math.min(1, Math.max(0, (t - from) / (to - from)));
// Index and middle out; `gap` 0.4 is relaxed, 0.9 spread.
const twoFingers = (gap: number): Landmark[] => {
  const lm = hand({ thumb: 'curled', fingers: { index: 'extended', middle: 'extended', ring: 'curled', pinky: 'curled' } });
  for (const i of [6, 7, 8]) lm[i] = { ...lm[i], x: lm[i].x + (0.33 - gap) * 0.2 };
  return lm;
};
// Thumb and index tips `d` palm lengths apart: the zoom shape (the user, 2026-12-10).
const thumbIndex = (d: number, at?: { x?: number; y?: number }): Landmark[] => pinch(d / Math.hypot(1, 1.1), at);
const zooms = (ev: GestureEvent[]) => ev.flatMap((e) => (e.type === 'zoom' ? [e.factor > 1 ? 'in' : 'out'] : []));
const screens = (ev: GestureEvent[]) => ev.flatMap((e) => (e.type === 'fullscreen' ? [e.on === 'toggle' ? 'toggle' : e.on ? 'on' : 'off'] : []));
const types = (ev: GestureEvent[]) => ev.map((e) => e.type);

it.each([30, 20])('a normal swipe at %i frames per second is recognised through the whole chain', (fps) => {
  const ev = chain(fps, (t) => openPalm({ x: 0.3 + 0.4 * Math.min(1, Math.max(0, (t - 600) / 250)), y: 0.7 }), 1500);
  expect(ev).toEqual([{ type: 'swipe', hand: 'right', dir: 'right' }]);
});

// The user, 2026-12-10: a three-finger grip drags only when it moves; opened in place it is the start of a zoom in.
it.each([30, 15])('a grip that does not move, then opens, zooms in and never drags (%i frames per second)', (fps) => {
  const ev = chain(fps, (t) => (t < 1000 ? bloom(0) : bloom(ramp(t, 1000, 1300, 0, 1))), 2200);
  expect(zooms(ev)).toContain('in');
  expect(zooms(ev)).not.toContain('out');
  expect(types(ev)).not.toContain('drag');
});

// The user, 2026-12-10: "pointer to thumbs up becomes the mouse and chooses the item". The fingers change shape in about 0.1 s.
const lerp = (a: Landmark[], b: Landmark[], k: number) => a.map((p, i) => ({ x: p.x + (b[i].x - p.x) * k, y: p.y + (b[i].y - p.y) * k, z: 0 }));
// Thumb and index closing zoom out (the user, 2026-12-10); the thumb rising past the index on its way to a thumbs up must not.
it.each([100, 200, 300])('pointing, then turning the hand into a thumbs up over %i ms and lowering it, clicks once and does not zoom', (ms) => {
  const ev = chain(30, (t) => (t < 1000 ? point() : t < 1000 + ms ? lerp(point(), thumbUp(), (t - 1000) / ms) : t < 1400 + ms ? thumbUp() : fist()), 2500);
  expect(types(ev)).toEqual(['confirm']);
});
// Real hands often point with the thumb out, which is the zoom-out shape.
it.each([100, 200, 300])('pointing with the thumb out, then turning into a thumbs up over %i ms, clicks once and does not zoom', (ms) => {
  const ev = chain(30, (t) => (t < 1000 ? thumbIndex(1.4) : t < 1000 + ms ? lerp(thumbIndex(1.4), thumbUp(), (t - 1000) / ms) : t < 1400 + ms ? thumbUp() : fist()), 2500);
  expect(types(ev)).toEqual(['confirm']);
});
// A held grip is never quite still: a little drift is still a zoom in when it opens; moving it past the drag start is a drag.
it.each([[0.02, 'zooms in'], [0.04, 'drags']] as const)('a grip drifting %s while held 1 s, then opened, %s', (drift, result) => {
  const ev = chain(30, (t) => (t < 1300 ? bloom(0, { x: ramp(t, 300, 1300, 0.5, 0.5 + drift) }) : bloom(ramp(t, 1300, 1600, 0, 1), { x: 0.5 + drift })), 2300);
  if (result === 'zooms in') { expect(zooms(ev)).toContain('in'); expect(types(ev)).not.toContain('drag'); }
  else { expect(types(ev)).toContain('drag'); expect(zooms(ev)).toEqual([]); }
});
it.each([['a fist', fist], ['an open hand', openPalm]] as const)('pointing, then closing or opening the hand into %s, does not zoom', (_, make) => {
  expect(zooms(chain(30, (t) => (t < 1000 ? point() : t < 1150 ? lerp(point(), make(), (t - 1000) / 150) : make()), 2000))).toEqual([]);
});

// Found 2026-12-10: while an open hand closed, the fingers still read as open, the pinch recognizer took the hand and kept it,
// so the fist could not pan, pause or leave full screen, and its "drag" scrubbed the file.
it('closing an open hand into a fist is a fist: never a drag, and nothing to full screen (gesture 10 is dropped)', () => {
  const ev = chain(30, (t) => (t < 1000 ? openPalm() : fist()), 2000);
  expect(types(ev)).not.toContain('drag');
  expect(screens(ev)).toEqual([]);
});

it('grabbing (an open hand closing and moving straight away) pans, is never a drag and does not leave full screen', () => {
  const ev = chain(30, (t) => (t < 1000 ? openPalm() : fist({ x: 0.5 + 0.2 * Math.min(1, Math.max(0, (t - 1100) / 400)) })), 2500);
  expect(types(ev)).not.toContain('drag');
  expect(types(ev)).not.toContain('fullscreen');
  expect(types(ev)).toContain('pan');
});

// Review 2026-12-10: the 1 s pause after a gesture dropped the pans of a fist that then moved.
it('a fist that closes, holds still and then moves pans straight away', () => {
  const ev = chain(30, (t) => (t < 1000 ? openPalm() : fist({ x: 0.5 + 0.2 * Math.min(1, Math.max(0, (t - 1500) / 400)) })), 2500);
  expect(types(ev)).not.toContain('drag');
  expect(types(ev)).toContain('pan');
});

// Review 2026-12-10: after play/pause the fist still counted as "held still", so opening the hand also turned full screen on.
it('opening the hand after a play/pause does not also turn full screen on', () => {
  const ev = chain(30, (t) => (t < 4000 ? fist() : openPalm()), 5000);
  expect(types(ev)).toEqual(['playpause']);
});

// Review 2026-12-10: the lighter smoothing lets more tremble through to the pinch distance; a half-closed hand must not click.
it('a trembling hand held half-closed neither clicks nor drags, with two fingers or three', () => {
  const shake = (lm: Landmark[], t: number) => lm.map((p, i) => ({ ...p, x: p.x + 0.004 * Math.sin(t * 0.07 + i), y: p.y + 0.004 * Math.cos(t * 0.05 + i * 2) }));
  const notZoom = (ev: GestureEvent[]) => types(ev).filter((x) => x !== 'zoom'); // thumb and index closing is a zoom out
  expect(notZoom(chain(30, (t) => shake(t < 1000 ? point() : t < 1200 ? pinch(0) : pinch(0.45), t), 2900))).toEqual([]); // pressed, then eased half open
  expect(notZoom(chain(30, (t) => shake(t < 1000 ? point() : pinch(0.45), t), 4000))).toEqual([]);
  const grip = types(chain(30, (t) => shake(bloom(0.15), t), 3000));
  expect(grip).not.toContain('drag');
  expect(grip).not.toContain('confirm');
});

// The user, 2026-12-10: an expanding motion gives the hand a chance to contract afterwards, and that must not be read.
// For full screen, the other change is ignored until the hand changes shape or leaves the camera (zoom is one smooth adjustment instead).
describe('the hand relaxing after a gesture is not read as the opposite gesture', () => {
  it('fist to palm turns full screen on; closing the hand again later does not turn it off', () => {
    const ev = chain(30, (t) => (t < 500 ? fist() : t < 2000 ? openPalm() : fist()), 3200);
    expect(screens(ev)).toEqual(['toggle']);
  });
});

// The user, 2026-12-10: "it only works the first time; I want it in real time with no delay". A person repeats a gesture at
// their own pace; every repeat must work, as soon as it is made.
describe('every gesture works again and again, at a normal pace', () => {
  const count = (ev: GestureEvent[], type: GestureEvent['type']) => ev.filter((e) => e.type === type).length;
  const cycle = (t: number, ms: number) => t % ms;
  it('three quick swipes to the right (one every 0.7 s, the hand going back slower) turn three pages', () => {
    const x = (t: number) => { const c = cycle(t, 700); return c < 200 ? ramp(c, 0, 200, 0.3, 0.7) : ramp(c, 250, 650, 0.7, 0.3); };
    const ev = chain(30, (t) => openPalm({ x: t < 600 ? 0.3 : x(t - 600) }), 600 + 2100 - 1);
    expect(ev.filter((e) => e.type === 'swipe').map((e) => (e as { dir: string }).dir)).toEqual(['right', 'right', 'right']);
  });
  it('three quick thumbs up, 0.8 s apart, are three confirms', () => {
    const ev = chain(30, (t) => (t < 600 ? fist() : cycle(t - 600, 800) < 300 ? thumbUp() : fist()), 600 + 2400);
    expect(count(ev, 'confirm')).toBe(3);
    expect(count(ev, 'zoom')).toBe(0);
  });
  it('swipes every 0.5 s, with a quick hand coming back, are all "next" and never "previous"', () => {
    const x = (t: number) => { const c = cycle(t, 500); return c < 150 ? ramp(c, 0, 150, 0.3, 0.7) : ramp(c, 200, 450, 0.7, 0.3); };
    const ev = chain(30, (t) => openPalm({ x: t < 600 ? 0.3 : x(t - 600) }), 600 + 1500 - 1);
    expect(ev.filter((e) => e.type === 'swipe').map((e) => (e as { dir: string }).dir)).toEqual(['right', 'right', 'right']);
  });
  it('a fast hand coming straight back after a swipe is not a swipe the other way', () => {
    const ev = chain(30, (t) => openPalm({ x: t < 600 ? 0.3 : t < 1000 ? ramp(t, 600, 800, 0.3, 0.7) : ramp(t, 1000, 1200, 0.7, 0.3) }), 2000);
    expect(ev.filter((e) => e.type === 'swipe').map((e) => (e as { dir: string }).dir)).toEqual(['right']);
  });
  it('full screen can be turned on and off again without lowering the hand (gesture 9 toggles)', () => {
    // fist, open (on), relax to a fist, open again (off), relax, open again (on)
    const ev = chain(30, (t) => (t < 500 ? fist() : t < 1500 ? openPalm() : t < 2500 ? fist() : t < 3500 ? openPalm() : t < 4500 ? fist() : openPalm()), 5000);
    expect(screens(ev)).toEqual(['toggle', 'toggle', 'toggle']);
  });
  it('play/pause works again: fist held 2 s, open the hand, fist held 2 s', () => {
    const ev = chain(30, (t) => (t < 2300 ? fist() : t < 2800 ? openPalm() : fist()), 5200);
    expect(count(ev, 'playpause')).toBe(2);
  });
});


// The user, 2026-12-10: "the two-finger expand and contract motions become one smooth expand and contract to adjust the zoom".
const product = (ev: GestureEvent[]) => ev.reduce((p, e) => (e.type === 'zoom' ? p * e.factor : p), 1);
// The user, 2026-12-10: three fingers opening zoom in, thumb and index closing zoom out; the other way is the hand relaxing, not a zoom.
describe('zoom follows the hand smoothly, one way per shape', () => {
  const biggest = (ev: GestureEvent[]) => Math.max(...ev.flatMap((e) => (e.type === 'zoom' ? [Math.max(e.factor, 1 / e.factor)] : [])));
  it('opening thumb, index and middle zooms in, in small steps; closing them afterwards does nothing', () => {
    const ev = chain(30, (t) => bloom(t < 1600 ? ramp(t, 1000, 1300, 0.2, 1) : ramp(t, 1600, 1900, 1, 0.2)), 2600);
    expect(zooms(ev).length).toBeGreaterThanOrEqual(4); // many small steps, not one jump
    expect(zooms(ev)).not.toContain('out');
    expect(biggest(ev)).toBeLessThan(1.35);
    expect(product(ev)).toBeGreaterThan(1.8);
  });
  it('closing thumb and index zooms out, in small steps; opening them afterwards does nothing', () => {
    const ev = chain(30, (t) => thumbIndex(t < 1600 ? ramp(t, 1000, 1300, 1.4, 0.05) : ramp(t, 1600, 1900, 0.05, 1.4)), 2600);
    expect(zooms(ev).length).toBeGreaterThanOrEqual(4);
    expect(zooms(ev)).not.toContain('in');
    expect(biggest(ev)).toBeLessThan(1.35);
    expect(product(ev)).toBeLessThan(0.55);
  });
  // Closing to a pinch, the index often bends toward the thumb too (here its tip pulls in 0.3 palm lengths); curling up is far more.
  it('closing thumb and index while the index bends a little still zooms out', () => {
    const bending = (d: number) => { const k = ((1.4 - d) / 1.35) * 0.3 * 0.2, lm = thumbIndex(d); return lm.map((p, i) => (i === 4 || i === 7 || i === 8 ? { ...p, y: p.y + k } : p)); };
    expect(product(chain(30, (t) => bending(ramp(t, 1000, 1300, 1.4, 0.05)), 2000))).toBeLessThan(0.55);
  });
  it('a still, trembling hand does not keep zooming after a zoom', () => {
    const shake = (lm: Landmark[], t: number) => lm.map((p, i) => ({ ...p, x: p.x + 0.004 * Math.sin(t * 0.07 + i), y: p.y + 0.004 * Math.cos(t * 0.05 + i * 2) }));
    const ev = chain(30, (t) => shake(bloom(ramp(t, 1000, 1300, 0.2, 1)), t), 3000);
    const late = ev.slice(ev.findIndex((e) => e.type === 'zoom')).filter((e) => e.type === 'zoom').length;
    const lateAfter = chain(30, (t) => shake(bloom(ramp(t, 1000, 1300, 0.2, 1)), t), 1800).filter((e) => e.type === 'zoom').length;
    expect(late - lateAfter).toBeLessThanOrEqual(1); // nothing (or one step) between 1.8 s and 3 s
  });
  // The user, 2026-12-10: "zoom in does not effectively work". With thumb and index, tips this close were a pinch, so opening from
  // there was letting go of it. Three tips touching are not a pinch.
  it('a zoom in can start with the three fingertips touching', () => {
    const ev = chain(30, (t) => bloom(ramp(t, 1000, 1400, 0, 1)), 2200);
    expect(product(ev)).toBeGreaterThan(2);
    expect(types(ev)).not.toContain('drag');
  });
  it('two fists moving apart and back together zoom in and back out', () => {
    const ev = chain(30, (t) => { const half = t < 1600 ? ramp(t, 1000, 1300, 0.1, 0.25) : ramp(t, 1600, 1900, 0.25, 0.1); return [fist({ x: 0.5 - half }), fist({ x: 0.5 + half })]; }, 2600);
    expect(zooms(ev)).toContain('in');
    expect(zooms(ev).indexOf('out')).toBeGreaterThan(zooms(ev).lastIndexOf('in'));
  });
});

// Review 2026-12-10 of the real-time changes.
describe('review: real-time gestures do not misfire', () => {
  it('a fist that pans, rests and then opens (letting go of the page) does not toggle full screen', () => {
    const ev = chain(30, (t) => (t < 2200 ? fist({ x: ramp(t, 1000, 1500, 0.5, 0.7) }) : openPalm({ x: 0.7 })), 3000);
    expect(types(ev)).toContain('pan');
    expect(screens(ev)).toEqual([]);
  });
  // The user, 2026-12-10: opening a fist "works smoothly before". The review above made every fist that panned "letting go", and a fist
  // raised into view pans on its way up, so the gesture stopped working. Only a fist that rested and then panned is letting go.
  it.each([30, 15])('a fist raised into view, held still and opened toggles full screen (%i frames per second)', (fps) => {
    const ev = chain(fps, (t) => (t < 900 ? fist({ y: ramp(t, 0, 300, 0.95, 0.6) }) : openPalm({ y: 0.6 })), 1800);
    expect(screens(ev)).toEqual(['toggle']);
  });
  // A real fist is never quite still: it settles a little after the raise, and the wrist shifts while the hand opens.
  it('a raised fist that drifts a little while held, then opens with the wrist shifting, still toggles full screen', () => {
    const drift = chain(30, (t) => (t < 1300 ? fist({ x: ramp(t, 400, 1300, 0.5, 0.518), y: ramp(t, 0, 300, 0.95, 0.6) }) : openPalm({ x: 0.518, y: 0.6 })), 2200);
    expect(screens(drift)).toEqual(['toggle']);
    const shift = chain(30, (t) => (t < 900 ? fist({ y: ramp(t, 0, 300, 0.95, 0.6) }) : t < 1050 ? lerp(fist({ y: 0.6 }), openPalm({ x: 0.512, y: 0.6 }), (t - 900) / 150) : openPalm({ x: 0.512, y: 0.6 })), 1800);
    expect(screens(shift)).toEqual(['toggle']);
  });
  it('a grip drag survives a few frames where the fingers read as a fist', () => {
    const shape = (t: number) => (t > 1500 && t < 1600 ? fist({ x: ramp(t, 1200, 2000, 0.5, 0.7) }) : bloom(0, { x: ramp(t, 1200, 2000, 0.5, 0.7) }));
    const ev = chain(30, (t) => (t < 1000 ? bloom(0) : shape(t)), 2400);
    const drags = ev.filter((e) => e.type === 'drag').map((e) => (e as { phase: string }).phase);
    expect(drags.filter((p) => p === 'start')).toHaveLength(1);
    expect(drags.filter((p) => p === 'end')).toHaveLength(0); // still held at the end
  });
  it('after a swipe, the arm dropping with the palm open is not a swipe down', () => {
    const ev = chain(30, (t) => openPalm(t < 1000 ? { x: ramp(t, 600, 800, 0.3, 0.7) } : { x: 0.7, y: ramp(t, 1000, 1200, 0.7, 1.1) }), 2000);
    expect(ev.filter((e) => e.type === 'swipe').map((e) => (e as { dir: string }).dir)).toEqual(['right']);
  });
  it('three fingers held in the zoom shape with some wobble stop zooming', () => {
    const open = (t: number) => (t < 1300 ? ramp(t, 1000, 1300, 0.2, 0.9) : 0.9 + 0.06 * Math.sin(t / 40));
    const zoomTimes = chain(30, (t) => bloom(open(t)), 2500).filter((e) => e.type === 'zoom').length;
    const zoomTimesShort = chain(30, (t) => bloom(open(t)), 1900).filter((e) => e.type === 'zoom').length;
    expect(zoomTimes - zoomTimesShort).toBe(0); // no zoom from the wobble between 1.9 s and 2.5 s
  });
});

// The user, 2026-12-10: three fingers opening zoom in, thumb and index closing zoom out, a three-finger grip moved drags; the V shape
// only scrolls.
describe('zoom and the grip next to pointing, scrolling and the fist', () => {
  it('an L-shaped hand (thumb out) pointing around while it moves and turns keeps pointing and does not zoom', () => {
    const model = createHandModel(), describer = createDescriber(), engine = createGestureEngine();
    let pointers = 0, zooms = 0;
    for (let t = 0; t <= 2000; t += 1000 / 30) {
      const k = 1 - 0.3 * Math.min(1, Math.max(0, (t - 1000) / 300)); // turns sideways from 1 s
      const lm = thumbIndex(1.2, { x: ramp(t, 200, 1800, 0.3, 0.7), y: 0.7 }).map((p, _, all) => ({ ...p, x: all[0].x + (p.x - all[0].x) * k }));
      const ev = engine.update(describer.describe(model.update([{ label: 'Left', score: 0.9, world: [], gesture: { name: 'None', score: 0 }, landmarks: lm.map((q) => ({ ...q, x: 1 - q.x })) }], t, 0), t));
      pointers += ev.filter((e) => e.type === 'pointer').length; zooms += ev.filter((e) => e.type === 'zoom').length;
    }
    expect(zooms).toBe(0);
    expect(pointers).toBeGreaterThan(40);
  });
  it('closing thumb onto index zooms out, and moving the touching fingers then does not drag', () => {
    const ev = chain(30, (t) => (t < 1300 ? thumbIndex(ramp(t, 1000, 1200, 1.2, 0.05)) : thumbIndex(0.05, { x: ramp(t, 1300, 1700, 0.5, 0.7) })), 2000);
    expect(zooms(ev)).toContain('out');
    expect(types(ev)).not.toContain('drag');
  });
  // A real pinch often has the middle finger resting just behind the index: still two fingers, not a grip.
  it('a two-finger pinch moved, even with the middle finger resting near the index, does not drag', () => {
    const near = (at: { x?: number }) => { const lm = thumbIndex(0.05, at), s = 0.2, w = lm[0]; return lm.map((p, i) => (i === 10 ? { ...p, x: w.x - 0.25 * s, y: w.y - 1.4 * s } : i === 11 ? { ...p, x: w.x - 0.32 * s, y: w.y - 1.65 * s } : i === 12 ? { ...p, x: w.x - 0.36 * s, y: w.y - 1.8 * s } : p)); };
    expect(types(chain(30, (t) => near({ x: ramp(t, 1300, 1700, 0.5, 0.7) }), 2000))).not.toContain('drag');
  });
  it('a grip moved just past the drag start, then opened, drags and does not zoom in', () => {
    const ev = chain(30, (t) => (t < 1300 ? bloom(0, { x: ramp(t, 1000, 1200, 0.5, 0.54) }) : bloom(ramp(t, 1300, 1600, 0, 1), { x: 0.54 })), 2400);
    expect(types(ev)).toContain('drag');
    expect(zooms(ev)).toEqual([]);
  });
  // A hand closing passes through "tips together past the knuckles" on its way to a fist.
  it('an open hand closing gradually into a fist and then moving pans and never drags', () => {
    const ev = chain(30, (t) => (t < 1000 ? openPalm() : t < 1200 ? lerp(openPalm(), fist(), (t - 1000) / 200) : fist({ x: ramp(t, 1300, 1700, 0.5, 0.7) })), 2200);
    expect(types(ev)).toContain('pan');
    expect(types(ev)).not.toContain('drag');
  });
  // A fist reads like three fingertips together (the thumb lies on the index and middle): changing to and from it must not zoom.
  it.each([
    ['an open hand closing into a fist (a grab)', (t: number) => (t < 1000 ? openPalm() : t < 1150 ? lerp(openPalm(), fist(), (t - 1000) / 150) : fist())],
    ['a fist opening into an open hand', (t: number) => (t < 1000 ? fist() : t < 1150 ? lerp(fist(), openPalm(), (t - 1000) / 150) : openPalm())],
    ['a fist turning into a thumbs up and back', (t: number) => (t < 1000 ? fist() : t < 1100 ? lerp(fist(), thumbUp(), (t - 1000) / 100) : t < 1400 ? thumbUp() : t < 1500 ? lerp(thumbUp(), fist(), (t - 1400) / 100) : fist())],
    ['a fist drifting slowly (panning)', (t: number) => fist({ x: ramp(t, 500, 2000, 0.4, 0.6), y: ramp(t, 500, 2000, 0.6, 0.65) })],
  ])('%s does not zoom', (_, pose) => {
    expect(zooms(chain(30, pose, 2500))).toEqual([]);
  });
  it.each([0.3, 0.4, 0.5])('letting go of a grip drag in two moves (open to %s, stop, open fully) is not a zoom in', (mid) => {
    const ev = chain(30, (t) => (t < 1000 ? bloom(0, { x: ramp(t, 400, 900, 0.5, 0.7) })
      : t < 1400 ? bloom(ramp(t, 1000, 1100, 0, mid), { x: 0.7 }) : bloom(ramp(t, 1400, 1600, mid, 1), { x: 0.7 })), 2600);
    expect(types(ev)).toContain('drag');
    expect(zooms(ev)).toEqual([]);
  });
  it('letting go after a grip drag (the fingers opening) is not a zoom in', () => {
    const ev = chain(30, (t) => (t < 1000 ? bloom(0, { x: ramp(t, 400, 900, 0.5, 0.7) }) : bloom(ramp(t, 1000, 1200, 0, 1), { x: 0.7 })), 2200);
    expect(types(ev)).toContain('drag');
    expect(zooms(ev)).toEqual([]);
  });
  it('the V shape spreading and closing does not zoom', () => {
    const ev = chain(30, (t) => twoFingers(t < 1600 ? ramp(t, 1000, 1300, 0.4, 0.9) : ramp(t, 1600, 1900, 0.9, 0.4)), 2600);
    expect(zooms(ev)).toEqual([]);
  });
});
