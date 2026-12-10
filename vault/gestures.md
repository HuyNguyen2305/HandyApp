# Gesture list (from the user, 2026-12-10)

Either hand unless noted.

1. Point: highlight anything (a navigator-style pointer on screen).
2. Pinch: choose an item.
3. Double pinch: open.
4. Pinch and hold 3 s: more options.
5. Pinch, hold and move: drag, or scrub through a video and pages of books.
6. Two-finger pointer, move up/down: scroll the file bar on the left.
7. Whole hand swipe left/right: previous/next file.
8. Whole hand swipe up/down: scroll up/down.
9. Fist to open palm: enter full screen.
10. Open palm to fist: exit full screen.
11. Two-finger expand: zoom in.
12. Two-finger contract: zoom out.
13. Hold palm grip and drag: move around the file.
14. Hold fist 2 s: stop/continue video.
15. Thumb up: confirm.
16. Hold thumb up/down: volume up/down.
17. Thumb up, swipe right: toggle the file bar (open/close).

Both hands:
1. Two palm grips expand/contract: zoom in/out.

Open questions (to settle before the step 5 design): see progress.md.

## How each one works today (2026-12-10)

| # | Gesture | Result |
|---|---|---|
| 1 | Point (index out, others curled; thumb ignored) | dot + ring on the button or link under it |
| 2 | Pinch, release (after 0.35 s with no second pinch) | clicks it |
| 3 | Double pinch (second within 0.35 s and near the first) | click + double click |
| 4 | Pinch held still 3 s | sends a `contextmenu` event (no menu yet) |
| 5 | Pinch, hold, move (the wrist must move 0.03, not the fingers) | scrubs: item index moves by dx x count (not when it started on a button) |
| 6 | Index + middle out, move up/down over the file bar | scrolls the file bar |
| 7 | Open palm, fast sideways stroke | left = previous file, right = next file (stays at either end) |
| 8 | Open palm, fast up/down stroke | scroll up / down |
| 9 | Fist held still 0.3 s, then open palm within 0.5 s | full screen on (or window-filling fallback); a panning fist, or a fist that just played/paused or left full screen, is not this |
| 10 | Open palm held 0.3 s, then a fist that stays still 0.3 s | full screen off; a fist that moves right away is a pan (grab); a palm that just turned full screen on is not this |
| 11-12 | Index + middle spread / close | zoom in / out; only the first way until the hand changes shape or leaves |
| 13 | Fist, move | content follows the hand (pan) |
| 14 | Fist still 2 s | play / pause |
| 15 | Thumb up, quick | confirm: presses what the hand rested on (0.3 s) in the last 3 s, else the open dialog's default button (Done, Open) |
| 16 | Thumb up / down held | volume +/- 0.05 every 0.25 s |
| 17 | Thumb up, swipe right 0.2 within 1 s | toggles the file bar |
| both 1 | Two fists apart / together | zoom in / out; only the first way until the fists open |

Values are first guesses, to be tuned on real captures.

**Rules across gestures (2026-12-10, from the user's tries):**
- **1 s pause:** after a finished gesture (swipe, select, open, more options, full screen, play/pause, confirm, file bar) other finished gestures are ignored for 1 s, so the end of one motion is not the next. Moving things (pointer, drag, pan, zoom, scroll, volume) are never held back.
- **The hand relaxing is not a gesture:** after a zoom or a full-screen change, the opposite motion by the same hand is ignored until the hand changes shape or leaves the camera. To zoom the other way, or leave full screen right after entering, lower the hand first (or press Esc). Swipes are covered by the pause and one-swipe-per-stroke instead.
- **Feedback:** while gestures are on, the top centre shows the hand shapes the camera sees (or "No hand in view"), and just below it names each recognised gesture for 1.2 s.
