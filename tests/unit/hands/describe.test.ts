import { describe as describeHands } from '../../../src/hands/describe';
import type { Hand, Landmark } from '../../../src/hands/types';
import { openPalm, pinch } from './synthetic';

const hand = (landmarks: Landmark[], side: 'left' | 'right' = 'right', name = 'Open_Palm'): Hand => ({
  side, score: 0.9, world: landmarks, gesture: { name, score: 0.9 }, landmarks, size: Math.hypot(landmarks[5].x - landmarks[17].x, landmarks[5].y - landmarks[17].y),
});

describe('describer', () => {
  it('gives each hand its own shape', () => {
    const f = describeHands([hand(openPalm({ x: 0.3 }), 'left'), hand(pinch(0, { x: 0.7 }), 'right', 'Pointing_Up')], 0);
    expect(f.hands.map((h) => [h.side, h.shape])).toEqual([['left', 'palm'], ['right', 'pinch']]);
  });
  it('twoHandDistance grows when two hands move apart and is null with one hand', () => {
    const near = describeHands([hand(openPalm({ x: 0.4 }), 'left'), hand(openPalm({ x: 0.6 }))], 0).twoHandDistance!;
    const far = describeHands([hand(openPalm({ x: 0.2 }), 'left'), hand(openPalm({ x: 0.8 }))], 33).twoHandDistance!;
    expect(far).toBeGreaterThan(near);
    expect(describeHands([hand(openPalm())], 66).twoHandDistance).toBeNull();
  });
});
