// Every tunable number of the gesture engine lives here. Times are in seconds, distances in frame widths unless said otherwise.

// Pinch: HandState.pinch is 0 touching .. 1 open. Two limits so it does not flicker at the edge.
export const PINCH_ON = 0.35;
export const PINCH_OFF = 0.55;
export const DOUBLE_PINCH_S = 0.35; // a second pinch within this after the release makes "open"
export const HOLD_OPTIONS_S = 3; // held still this long makes "options"
export const DRAG_START = 0.03; // moving this far while pinched makes a drag
export const LOSS_GRACE_S = 0.15; // a hand may vanish this long without ending a gesture
