import { labelFor, poseOf } from '../../../src/ui/feedback';

it('names each gesture the way the gesture list does', () => {
  expect(labelFor({ type: 'page', dir: 1 })).toBe('Next page');
  expect(labelFor({ type: 'page', dir: -1 })).toBe('Previous page');
  expect(labelFor({ type: 'file', dir: 1 })).toBe('Next file');
  expect(labelFor({ type: 'file', dir: -1 })).toBe('Previous file');
  expect(labelFor({ type: 'fullscreen', on: true })).toBe('Full screen');
  expect(labelFor({ type: 'fullscreen', on: false })).toBe('Exit full screen');
  expect(labelFor({ type: 'sidebar', open: true })).toBe('Open file bar');
  expect(labelFor({ type: 'sidebar', open: false })).toBe('Close file bar');
  expect(labelFor({ type: 'drag', dx: 0.1, dy: 0 })).toBe('Move');
  expect(labelFor({ type: 'zoom', factor: 1.01 })).toBe('Zoom in');
  expect(labelFor({ type: 'zoom', factor: 0.99 })).toBe('Zoom out');
  expect(labelFor({ type: 'volume', delta: 0.05 })).toBe('Volume up');
  expect(labelFor({ type: 'volume', delta: -0.05 })).toBe('Volume down');
  expect(labelFor({ type: 'playpause' })).toBe('Play / pause');
});

it('the hand readout names the shape, and once a gesture is done says how to go again', () => {
  expect(poseOf({ hand: 'left', shape: 'point', phase: 'seen' })).toEqual({ hand: 'left', name: 'Point', phase: 'seen' });
  expect(poseOf({ hand: 'right', shape: 'three', phase: 'locked' })).toEqual({ hand: 'right', name: 'Three fingers', phase: 'locked' });
  expect(poseOf({ hand: 'right', shape: 'v', phase: 'spent' })).toEqual({ hand: 'right', name: 'V · open palm to go again', phase: 'spent' });
  expect(poseOf({ hand: 'left', shape: 'none', phase: 'seen' }).name).toBe('No shape');
});
