import type { HandFrame } from '../hands/types';

export type Side = 'left' | 'right';

// x, y are 0..1 of the view the user sees (mirrored). Drag dx, dy are the total since the drag started.
export type GestureEvent =
  | { type: 'pointer'; hand: Side; x: number; y: number }
  | { type: 'pointer-lost'; hand: Side }
  | { type: 'choose' | 'open' | 'options'; hand: Side; x: number; y: number }
  | { type: 'drag'; hand: Side; phase: 'start' | 'move' | 'end'; dx: number; dy: number }
  | { type: 'swipe'; hand: Side; dir: 'left' | 'right' | 'up' | 'down' }
  | { type: 'scroll'; hand: Side; dy: number; x: number; y: number } // x, y: between the two fingertips
  | { type: 'zoom'; factor: number }
  | { type: 'pan'; dx: number; dy: number }
  | { type: 'fullscreen'; on: boolean | 'toggle' } // toggle: fist to palm (gesture 9); off: palm to fist (gesture 10)
  | { type: 'playpause' }
  | { type: 'confirm' }
  | { type: 'volume'; delta: number }
  | { type: 'sidebar' };

// A recognizer sees every frame (even with no hands, so it can end a gesture). Hands it owns are hidden from the recognizers after it.
// frame.time is in milliseconds, like the describer's.
export type Recognizer = { update(frame: HandFrame): { events: GestureEvent[]; owns: Side[] } };
