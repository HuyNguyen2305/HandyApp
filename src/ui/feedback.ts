import type { GestureEvent, HandStatus } from '../gestures/types';
import type { Shape } from '../hands/shape';
import type { Pose } from './aim';

// The hand shapes in the words of the gesture list (vault/gestures.md).
export const SHAPE_NAME: Record<Shape, string> = {
  palm: 'Open palm', fist: 'Fist', point: 'Point', twoPoint: 'Two-finger point', v: 'V', thumbUp: 'Thumbs up', thumbDown: 'Thumbs down',
  pinch: 'Pinch', three: 'Three fingers', l: 'L', none: 'No shape',
};

// What the screen says when a gesture is recognised, so the person knows the app saw it.
export function labelFor(e: GestureEvent): string {
  switch (e.type) {
    case 'page': return e.dir > 0 ? 'Next page' : 'Previous page';
    case 'file': return e.dir > 0 ? 'Next file' : 'Previous file';
    case 'fullscreen': return e.on ? 'Full screen' : 'Exit full screen';
    case 'sidebar': return e.open ? 'Open file bar' : 'Close file bar';
    case 'drag': return 'Move';
    case 'zoom': return e.factor > 1 ? 'Zoom in' : 'Zoom out';
    case 'volume': return e.delta > 0 ? 'Volume up' : 'Volume down';
    case 'playpause': return 'Play / pause';
  }
}

// One hand in the readout: its shape, and once a gesture is done, how to go again.
export const poseOf = ({ hand, shape, phase }: HandStatus): Pose =>
  ({ hand, phase, name: phase === 'spent' ? `${SHAPE_NAME[shape]} · open palm to go again` : SHAPE_NAME[shape] });
