import { shapeOf, type Shape } from '../../../src/hands/shape';
import type { Landmark } from '../../../src/hands/types';

// The user's own hand, recorded with the check page (check.html: one button per shape, "Download recordings") and saved as
// tests/fixtures/hands/hand-recordings*.json. Skipped until a recording is there; then every shape must read right.
type Recording = { shape: string; frames: { t: number; hands: { model: string; score: number; landmarks: Landmark[]; world: Landmark[] }[] }[] };
const files = import.meta.glob<Recording[]>('../../fixtures/hands/hand-recordings*.json', { eager: true, import: 'default' });
const recordings = Object.values(files).flat();

// The check page stores the model's label in its own words; these are the model's names.
const RAW: Record<string, string> = { 'Open palm': 'Open_Palm', Fist: 'Closed_Fist', Point: 'Pointing_Up', V: 'Victory', 'Thumbs up': 'Thumb_Up', 'Thumbs down': 'Thumb_Down', 'I love you (unused)': 'ILoveYou', 'No shape': 'None' };
const EXPECT: Record<string, Shape> = { 'Open palm': 'palm', Point: 'point', 'Two-finger point': 'twoPoint', V: 'v', Fist: 'fist', Pinch: 'pinch', 'Three fingers': 'three', L: 'l', 'Thumbs up': 'thumbUp', 'Thumbs down': 'thumbDown', 'Two palms': 'palm' };
const LOCK_MS = 300; // the first frames are the hand still forming the shape

describe("the user's recorded shapes", () => {
  if (!recordings.length) it.skip('no recordings yet (tests/fixtures/hands/hand-recordings.json)', () => {});
  for (const r of recordings) {
    it(`${r.shape} reads as ${EXPECT[r.shape]} in at least 80% of its frames`, () => {
      const t0 = r.frames[0]?.t ?? 0;
      const hands = r.frames.filter((f) => f.t - t0 >= LOCK_MS).flatMap((f) => f.hands);
      const read = hands.map((h) => shapeOf({ gesture: { name: RAW[h.model] ?? h.model, score: h.score }, world: h.world, landmarks: h.landmarks }));
      expect(hands.length).toBeGreaterThan(0);
      expect(read.filter((s) => s === EXPECT[r.shape]).length / hands.length).toBeGreaterThanOrEqual(0.8);
    });
  }
});
