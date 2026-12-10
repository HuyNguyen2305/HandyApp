import { shapeOf } from '../../../src/hands/shape';
import type { Landmark } from '../../../src/hands/types';
import { fist, hand, lShape, openPalm, pinch, point, thumbUp, twoFingers } from './synthetic';

// The synthetic points stand in for both the image and the world landmarks: the rules use ratios and directions only.
const read = (lm: Landmark[], name: string, score = 0.9) => shapeOf({ gesture: { name, score }, world: lm, landmarks: lm });
const three = () => hand({ thumb: 'extended', fingers: { index: 'extended', middle: 'extended', ring: 'curled', pinky: 'curled' } });
const v = () => twoFingers(0.4);

describe('shapeOf', () => {
  it("takes the trained model's shape when it is sure enough", () => {
    expect(read(openPalm(), 'Open_Palm')).toBe('palm');
    expect(read(fist(), 'Closed_Fist')).toBe('fist');
    expect(read(point(), 'Pointing_Up')).toBe('point');
    expect(read(v(), 'Victory')).toBe('v');
    expect(read(thumbUp(), 'Thumb_Up')).toBe('thumbUp');
    expect(read(fist(), 'Thumb_Down')).toBe('thumbDown');
  });
  it('a label the set does not use, or one scored under 0.55, is no shape', () => {
    expect(read(openPalm(), 'ILoveYou')).toBe('none');
    expect(read(openPalm(), 'None')).toBe('none');
    expect(read(openPalm(), 'Open_Palm', 0.5)).toBe('none');
  });
  it('thumb and index tips touching is a pinch, whatever the model calls it', () => {
    expect(read(pinch(0), 'Pointing_Up')).toBe('pinch');
    expect(read(pinch(0), 'None', 0)).toBe('pinch');
    expect(read(pinch(1), 'None', 0)).toBe('none'); // apart: no pinch
  });
  it('a fist is not a pinch, though its thumb lies near the curled index', () => {
    expect(read(fist(), 'Closed_Fist')).toBe('fist');
  });
  it('thumb, index and middle out is three fingers, even when the model says V', () => {
    expect(read(three(), 'Victory')).toBe('three');
  });
  it('a V with the thumb tucked stays a V', () => {
    expect(read(v(), 'Victory')).toBe('v');
  });
  it('index and middle out and held together is the two-finger point, whatever the model says', () => {
    expect(read(twoFingers(0), 'Victory')).toBe('twoPoint');
    expect(read(twoFingers(0), 'Pointing_Up')).toBe('twoPoint');
    expect(read(twoFingers(0), 'None', 0)).toBe('twoPoint');
    expect(read(twoFingers(0.05), 'Victory')).toBe('twoPoint'); // a little apart: the tips under 1.6 times the knuckles' gap
  });
  it('thumb up with the index pointing sideways is an L, even when the model says thumbs up', () => {
    expect(read(lShape(), 'Thumb_Up')).toBe('l');
  });
  it('the L reads the same with the back of the hand to the camera (the image mirrored, the index pointing the other way)', () => {
    const back = lShape().map((p) => ({ ...p, x: 1 - p.x, z: -p.z }));
    expect(read(back, 'Thumb_Up')).toBe('l');
    expect(read(back, 'None', 0)).toBe('l');
  });
  it('a thumbs up (index curled) stays a thumbs up', () => {
    expect(read(thumbUp(), 'Thumb_Up')).toBe('thumbUp');
  });
  it('a hand without world points falls back to the model', () => {
    expect(shapeOf({ gesture: { name: 'Victory', score: 0.9 }, world: [], landmarks: three() })).toBe('v');
  });
});
