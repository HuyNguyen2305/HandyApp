// First guesses (docs/superpowers/specs/2026-12-10-gesture-redo-design.md); tune on the user's recordings. Times in seconds,
// distances in frame widths (the camera image), unless noted.

export const LOCK_S = 0.3; // a shape held this long locks; nothing happens before
export const LOSS_GRACE_S = 0.3; // a locked shape survives this long without its label (blur), and a hand this long out of view
export const MOVE_DIST = 0.08; // a moving gesture fires when the wrist has gone this far from where it locked...
export const AXIS_RATIO = 1.5; // ...along one axis, at least this many times the other
export const DRAG_START = 0.02; // a fist starts dragging after this much movement, so a trembling fist does not
export const ZOOM_RATE = 1.25; // a held pinch / three fingers zooms out / in by this much a second
export const VOLUME_STEP = 0.05; // a held thumbs up / down: one step at the lock...
export const VOLUME_EVERY_S = 0.5; // ...then one this often
export const PAIR_DEADBAND = 0.02; // two palms: a change in their distance smaller than this share is not a zoom
export const PAN_GAIN = 2; // content distance per hand distance, in view widths
