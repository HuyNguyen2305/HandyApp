// Every tunable number of the gesture engine lives here. Times are in seconds, distances in frame widths unless said otherwise.

// Pinch: HandState.pinch is 0 touching .. 1 open. Two limits so it does not flicker at the edge.
export const PINCH_ON = 0.35;
export const PINCH_OFF = 0.55;
export const DOUBLE_PINCH_S = 0.35; // a second pinch within this after the release makes "open"
export const DOUBLE_PINCH_RADIUS = 0.08; // ...and within this distance of the first, or it is a new press
export const HOLD_OPTIONS_S = 3; // held still this long makes "options"
export const DRAG_START = 0.03; // moving this far while pinched makes a drag
export const LOSS_GRACE_S = 0.15; // a hand may vanish this long without ending a gesture

// Swipe: a fast stroke of an open palm (index to pinky extended).
export const SWIPE_SPEED = 1.2; // wrist speed, frame widths per second
export const SWIPE_DISTANCE = 0.2; // travel at that speed before it counts
export const SETTLE_S = 0.3; // a hand must have been in view this long first, so a hand entering fast is not a swipe
export const SWIPE_COOLDOWN_S = 0.6; // after a swipe, the return stroke is ignored

// Two-finger scroll (index and middle out, the rest curled): vertical travel of the fingertips.
export const SCROLL_GAIN = 2; // list distance per fingertip distance, in screen heights
export const SCROLL_DEADBAND = 0.002; // distance from the last scroll before a new one, ignores jitter

// Zoom: index and middle spreading (one hand), or both fists moving apart.
export const ZOOM_DEADBAND = 0.03; // two fists: change of the wrist distance, as a ratio of the last zoom, before a new zoom
export const ZOOM_STEP = 0.1; // two fingers: change of the fingertip gap in palm widths before a zoom; finger wobble is smaller than this
export const ZOOM_MAX_STEP = 2; // one zoom event never scales by more than this (or less than its inverse)
export const ZOOM_HOLD_S = 0.4; // after a zoom the hand stays claimed this long, so a pause does not turn into a scroll

// Fist (all four fingers curled).
export const FIST_MOVE = 0.01; // distance from the last pan before a new one, ignores a trembling hand
export const PAN_GAIN = 2; // content distance per hand distance, in view widths
export const FIST_HOLD_S = 2; // a fist held still this long plays or pauses
export const FIST_STILL_RADIUS = 0.03; // "still" = staying within this distance of where it stopped
export const POSE_HOLD_S = 0.3; // fist-to-palm or palm-to-fist: the first pose must have been held this long...
export const POSE_CHANGE_S = 0.5; // ...and the other pose must follow within this (also: a fist this soon after a palm counts as just closed)
export const POSE_RUN_GAP_S = 0.15; // a flicker to another pose shorter than this does not end a held pose

// Thumb: thumb out and pointing up or down, the other four fingers curled.
export const THUMB_UP = 0.8; // tip above (below) its knuckle by this many palm widths
export const THUMB_TAP_S = 0.8; // shorter than this: a tap (up = confirm); longer: a hold (volume)
export const THUMB_MOVE = 0.1; // a thumb that travels more than this is not a confirm
export const THUMB_SWIPE = 0.2; // thumb up moving right this far...
export const THUMB_SWIPE_S = 1; // ...within this long toggles the file bar
export const VOLUME_STEP = 0.05; // volume change per step while the thumb is held
export const VOLUME_STEP_S = 0.25; // time between steps

// After a finished gesture (swipe, choose, open, options, full screen, play/pause, confirm, file bar), everything but the pointer
// is ignored this long, so the end of one gesture (the hand coming back, opening, dropping) is not read as the next. The user asked for about 1 s.
export const GESTURE_PAUSE_S = 1;
