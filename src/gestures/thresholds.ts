// Every tunable number of the gesture engine lives here. Times are in seconds, distances in frame widths unless said otherwise.

// Thumb and index tips: HandState.pinch is 0 touching .. 1 open. The grip's two limits, so it does not flicker at the edge.
export const PINCH_ON = 0.35;
export const PINCH_OFF = 0.55;
export const DRAG_START = 0.03; // moving this far while gripped (three fingers) makes a drag
export const LOSS_GRACE_S = 0.15; // a hand may vanish this long without ending a gesture

// Swipe: a fast stroke of an open palm (index to pinky extended).
export const SWIPE_SPEED = 1.2; // wrist speed, frame widths per second
export const SWIPE_DISTANCE = 0.2; // travel at that speed before it counts
export const SETTLE_S = 0.3; // a hand must have been in view this long first, so a hand entering fast is not a swipe
export const SWIPE_COOLDOWN_S = 0.6; // after a swipe, a swipe any other way this soon is the hand coming back or the arm dropping; the same way repeats at once

// Two-finger scroll (index and middle out, the rest curled): vertical travel of the fingertips.
export const SCROLL_GAIN = 2; // list distance per fingertip distance, in screen heights
export const SCROLL_DEADBAND = 0.002; // distance from the last scroll before a new one, ignores jitter

// Zoom: three fingers opening (in) or thumb and index closing (out), one hand; or both fists moving apart.
export const ZOOM_DEADBAND = 0.03; // two fists: change of the wrist distance, as a ratio of the last zoom, before a new zoom
export const ZOOM_STEP = 0.25; // change of the zoom distance (three fingers or thumb + index), in palm lengths, that starts or keeps a zoom; wobble is smaller
export const ZOOM_FOLLOW = 0.03; // once zooming, the zoom follows every change of this much (palm lengths): small, smooth steps above tremble
export const ZOOM_GAIN = 0.7; // zoom ratio e^(gain x distance change): touching to a wide "3" (about 1.5 palm lengths) is about 3x
export const ZOOM_START_S = 0.06; // a zoom starts only after the distance has moved one way this long (3 frames): a hand changing shape is quicker
export const STILL_BAND = 0.005; // zoom: a change of the distance below this (palm lengths, one frame) is holding still
export const BLOOM_TOUCH = 0.25; // thumb and index close, and the middle tip at most this much (palm widths) farther from the thumb tip: three tips, not a pinch
export const CURL_SHARE = 0.4; // thumb and index closing: the index tip pulling in toward the wrist by more than this share of the closing is the hand curling up (a fist, a thumbs up), not a zoom out
export const LET_GO_S = 0.5; // after a grip that dragged lets go, the fingers opening this soon are letting go, not a zoom in, until they pause
export const ZOOM_MAX_STEP = 1.15; // one zoom event scales by at most this (or its inverse); a bigger move carries over to the next frames, so it stays smooth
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

