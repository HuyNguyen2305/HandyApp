import { createGestureEngine } from '../../../src/gestures/engine';
import type { GestureEvent, Side } from '../../../src/gestures/types';
import type { Landmark } from '../../../src/hands/types';
import { frames } from './frames';

// Real poses captured with "Copy frame JSON" in Settings (one frame each) and saved as tests/fixtures/hands/<name>.json.
// A fixture that is not there yet is skipped, so these start working the day the capture is saved.
type Captured = { side: Side; size: number; landmarks: Landmark[] }[];
const all = import.meta.glob<Captured>('../../fixtures/hands/*.json', { eager: true, import: 'default' });
const load = (name: string): Captured => all[`../../fixtures/hands/${name}.json`];
const has = (name: string) => `../../fixtures/hands/${name}.json` in all;

// Holds the captured pose for `ms`, then shows nothing for `after` ms, and returns everything the engine said.
function replay(name: string, ms: number, after = 1000): GestureEvent[] {
  const engine = createGestureEngine(), f = frames(), pose = load(name), out: GestureEvent[] = [];
  for (let t = 0; t <= ms + after; t += 1000 / 30) out.push(...engine.update(f.at(t, t <= ms ? pose : [])));
  return out;
}
const types = (ev: GestureEvent[]) => new Set(ev.map((e) => e.type));
const NOISE = ['choose', 'open', 'options', 'drag', 'swipe', 'zoom', 'pan', 'playpause', 'fullscreen', 'confirm', 'volume', 'sidebar'] as const;
const noneOf = (ev: GestureEvent[], ...bad: readonly string[]) => bad.filter((b) => types(ev).has(b as GestureEvent['type']));

describe('captured real poses', () => {
  it.skipIf(!has('point'))('pointing: the pointer follows and nothing else happens', () => {
    const ev = replay('point', 1500);
    expect(types(ev).has('pointer')).toBe(true);
    expect(noneOf(ev, ...NOISE)).toEqual([]);
  });

  it.skipIf(!has('fist'))('a fist held 1.5 s: nothing happens (not a pinch, not a point, not a thumb)', () => {
    expect(noneOf(replay('fist', 1500), 'pointer', ...NOISE.filter((n) => n !== 'pan'))).toEqual([]);
  });

  it.skipIf(!has('open-palm'))('an open palm held 1.5 s: nothing happens', () => {
    const ev = replay('open-palm', 1500);
    expect(noneOf(ev, 'pointer', ...NOISE)).toEqual([]);
  });

  it.skipIf(!has('pinch'))('a pinch held 0.5 s then let go becomes one choose', () => {
    const ev = replay('pinch', 500);
    expect(ev.filter((e) => e.type === 'choose')).toHaveLength(1);
    expect(noneOf(ev, 'open', 'zoom', 'playpause', 'fullscreen')).toEqual([]);
  });

  it.skipIf(!has('thumb-up'))('a thumb up held 0.4 s then lowered becomes one confirm', () => {
    const ev = replay('thumb-up', 400);
    expect(ev.filter((e) => e.type === 'confirm')).toHaveLength(1);
    expect(noneOf(ev, 'choose', 'volume', 'sidebar', 'fullscreen')).toEqual([]);
  });
});
