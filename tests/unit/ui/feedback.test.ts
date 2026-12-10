import { labelFor, poseOf } from '../../../src/ui/feedback';
import type { Landmark } from '../../../src/hands/types';
import { bloom, fist, hand, openPalm, pinch, point, thumbUp } from '../hands/synthetic';
import { frames } from '../gestures/frames';

it('names each recognised gesture the way the gesture list does, and says nothing for pointer moves', () => {
  expect(labelFor({ type: 'swipe', hand: 'right', dir: 'right' })).toBe('Next file');
  expect(labelFor({ type: 'swipe', hand: 'right', dir: 'left' })).toBe('Previous file');
  expect(labelFor({ type: 'fullscreen', on: true })).toBe('Full screen');
  expect(labelFor({ type: 'fullscreen', on: false })).toBe('Exit full screen');
  expect(labelFor({ type: 'fullscreen', on: 'toggle' })).toBe('Full screen on / off');
  expect(labelFor({ type: 'playpause' })).toBe('Play / pause');
  expect(labelFor({ type: 'confirm', hand: 'right' })).toBe('Click');
  expect(labelFor({ type: 'zoom', factor: 1.2 })).toBe('Zoom in');
  expect(labelFor({ type: 'volume', delta: -0.05 })).toBe('Volume down');
  expect(labelFor({ type: 'drag', hand: 'left', phase: 'start', dx: 0, dy: 0 })).toBe('Drag');
  expect(labelFor({ type: 'drag', hand: 'left', phase: 'move', dx: 0.1, dy: 0 })).toBeNull();
  expect(labelFor({ type: 'pointer', hand: 'left', x: 0, y: 0 })).toBeNull();
  expect(labelFor({ type: 'pointer-lost', hand: 'left' })).toBeNull();
});

it('names the hand shape the camera sees', () => {
  const shape = (lm: Landmark[]) => { const f = frames(); let fr = f.at(0, [{ side: 'left', landmarks: lm }]); for (const t of [33, 66, 100]) fr = f.at(t, [{ side: 'left', landmarks: lm }]); return poseOf(fr.hands[0]); };
  expect(shape(openPalm())).toBe('Open hand');
  expect(shape(fist())).toBe('Fist');
  expect(shape(point())).toBe('Pointing');
  expect(shape(pinch(0))).toBe('Pinch');
  expect(shape(pinch(1))).toBe('Pointing'); // an L-shaped point: thumb and index alone no longer zoom
  expect(shape(bloom(1))).toBe('Three fingers'); // the zoom shape, open
  expect(shape(bloom(0.3))).toBe('Three fingers'); // opening: thumb and index still close, but the middle goes with them, so not a pinch
  expect(shape(thumbUp())).toBe('Thumb');
  expect(shape(hand({ thumb: 'curled', fingers: { index: 'extended', middle: 'extended', ring: 'curled', pinky: 'curled' } }))).toBe('Two fingers');
});
