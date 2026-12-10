import { grip, threeTips } from '../gestures/grip';
import { PINCH_ON } from '../gestures/thresholds';
import type { GestureEvent } from '../gestures/types';
import type { HandState } from '../hands/types';

// What the screen says when a gesture is recognised, so the person knows the app saw it. Pointer moves say nothing: the dot shows them.
export function labelFor(e: GestureEvent): string | null {
  switch (e.type) {
    case 'drag': return e.phase === 'start' ? 'Drag' : null;
    case 'swipe': return { left: 'Previous file', right: 'Next file', up: 'Scroll up', down: 'Scroll down' }[e.dir];
    case 'scroll': return 'Scroll';
    case 'zoom': return e.factor > 1 ? 'Zoom in' : 'Zoom out';
    case 'pan': return 'Move';
    case 'fullscreen': return e.on === 'toggle' ? 'Full screen on / off' : e.on ? 'Full screen' : 'Exit full screen';
    case 'playpause': return 'Play / pause';
    case 'confirm': return 'Click';
    case 'volume': return e.delta > 0 ? 'Volume up' : 'Volume down';
    case 'sidebar': return 'File bar';
    default: return null;
  }
}

// The hand shape the camera sees, in the words of the gesture list.
export function poseOf(h: HandState): string {
  const f = h.fingers, up = (n: keyof typeof f) => f[n] === 'extended';
  const fourUp = up('index') && up('middle') && up('ring') && up('pinky');
  const fourDown = !up('index') && !up('middle') && !up('ring') && !up('pinky');
  if (grip(h)) return 'Grip'; // before the fist: bunched fingers read as curled
  if ((up('thumb') || up('index')) && h.pinch < PINCH_ON) return threeTips(h) ? 'Three fingers' : 'Pinch';
  if (fourUp) return 'Open hand';
  if (fourDown) return up('thumb') ? 'Thumb' : 'Fist';
  if (up('index') && up('middle') && !up('ring') && !up('pinky')) return up('thumb') ? 'Three fingers' : 'Two fingers'; // three: the zoom shape, open
  if (up('index') && !up('middle') && !up('ring') && !up('pinky')) return 'Pointing';
  return 'Hand';
}
