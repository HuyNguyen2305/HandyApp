import type { Shape } from '../hands/shape';

export type Side = 'left' | 'right';

// What the hands asked for. drag dx, dy: the hand's movement since the last drag event, as a fraction of the view the user sees
// (mirrored: +x is the user's right, +y is down).
export type GestureEvent =
  | { type: 'page'; dir: -1 | 1 }
  | { type: 'file'; dir: -1 | 1 }
  | { type: 'fullscreen'; on: boolean }
  | { type: 'sidebar'; open: boolean }
  | { type: 'drag'; dx: number; dy: number }
  | { type: 'zoom'; factor: number }
  | { type: 'volume'; delta: number }
  | { type: 'playpause' };

// For the overlay: seen (not yet held long enough), locked (go ahead: move, or keep holding), spent (open your palm to go again).
export type HandStatus = { hand: Side; shape: Shape; phase: 'seen' | 'locked' | 'spent' };
