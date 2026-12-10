# New set (agreed with the user 2026-12-10, built the same day; replaces everything below)

Rules: no pointer (the user: "all of the features are embedded in our hand gestures"). Each gesture does exactly one thing: no toggles except play/pause, no meaning that changes with the file (except the fist on a video). A shape is either moved or held, never both. One hand, either hand: hold the shape until the app names it (about 0.3 s), then move or keep holding. A moving gesture fires once; the next needs the hand back at rest (one open palm, or the hand lowered). That rest is the delay between gestures (the user now wants one; the old "no delay" rule is gone).

| Shape | What it does |
|---|---|
| One open palm, or hand lowered | Rest |
| Point, move left / right | Previous / next page |
| Point, move up / down | Full screen on / off |
| Two-finger point (index and middle out, held together), move left / right | Previous / next file (the user, 2026-12-10: V sideways was hard to use). Up / down does nothing |
| V (index and middle spread), move up / down | Open / close the file bar. Left / right does nothing |
| Fist, move | Drag the file around; up/down on a long document scrolls; sideways on a video moves through it |
| Pinch (thumb and index tips touching), held | Zoom out slowly (start at about 25% a second) |
| Three fingers out (thumb, index, middle, apart), held | Zoom in slowly |
| Two open palms, apart / together | Zoom in / out |
| Thumbs up / down, held | Volume up / down, repeating every 0.5 s |
| L (thumb up, index pointing sideways), held | Play / pause |

Dropped: confirm (dialogs are opened and closed with the mouse); separate scroll (part of the fist drag). Shapes from the trained model: open palm, fist, point, V, thumbs up/down. Our own rules: pinch, three fingers, two-finger point, L (checked first; each is close to a model shape). The two-finger point and the V differ only in the gap between the index and middle tips (under 1.6 times their knuckles' gap: together).

# Old gesture list (from the user, 2026-12-10; replaced by the new set above, kept as history)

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
| 2-4 | (removed 2026-12-10) | the user merged click into the thumbs up (15); open and "more options" are not needed |
| 5 | Three-finger grip (thumb, index and middle tips together, out past the knuckles), move (the wrist must move 0.03, not the fingers) | scrubs: item index moves by dx x count (not when it started on a button). A two-finger pinch no longer drags (the user, 2026-12-10). The overlay says "Grip"; a fist folds the tips into the palm and says "Fist" |
| 6 | Index + middle out, move up/down over the file bar | scrolls the file bar |
| 7 | Open palm, fast sideways stroke | left = previous file, right = next file (stays at either end); repeats at once; the other way within 0.6 s is the hand coming back, ignored |
| 8 | Open palm, fast up/down stroke | scroll up / down |
| 9 | Fist held still 0.3 s, then open palm within 0.5 s | toggles full screen in and out (a gesture is not a click, so the browser only lets the app fill the window; F11 makes the window the whole screen). A fist raised into view moves on its way up and still counts; a fist that rested and then moved more than 0.03 (a pan), or just played/paused, is not this; smaller drift does not matter (2026-12-10) |
| 10 | (removed 2026-12-10) | 9 toggles both ways; dropping 10 means a fist held to pause stays in full screen |
| 11 | Three fingers (ring and pinky curled) opening: thumb, index and middle tips together, then apart | zoom in, about 2.9x for one full stroke; closing them does nothing, so repeat the stroke for more. Opening a grip that dragged is letting go, not a zoom, until the fingers pause |
| 12 | Thumb and index (pointing; middle, ring, pinky curled) closing | zoom out, about 0.35x for one full stroke; opening them does nothing. The index curling in with the thumb (a fist or a thumbs up forming) is not a zoom |
| 13 | Fist, move | content follows the hand (pan) |
| 14 | Fist still 2 s | play / pause, once per fist; any fist, also one made from an open hand |
| 15 | Thumb up, quick (point at something, then turn the hand into a thumbs up) | click: presses what that hand's pointer rested on (0.3 s) in the last 1.5 s, else the open dialog's default button (Done, Open); a button outside a dialog that opened since is skipped for the default. Fires as the thumb comes down |
| 16 | Thumb up / down held | volume +/- 0.05 every 0.25 s |
| 17 | Thumb up, swipe right 0.2 within 1 s | toggles the file bar |
| both 1 | Two fists apart / together | one smooth zoom, both ways |

Values are first guesses, to be tuned on real captures.

**Rules across gestures (2026-12-10, from the user's tries):**
- **No pause between gestures** (the user, 2026-12-10: "real time, no delay"). The 1 s pause they asked for earlier made repeats fail ("it only works the first time") and is gone; each gesture ignores the hand coming back itself.
- **The hand relaxing is not a gesture:** after a full-screen change, the opposite change by the same hand is ignored until the hand changes shape or leaves the camera (fist to palm toggles, so a second fist-to-palm still turns it off). A swipe the other way within 0.6 s is the hand coming back. Zoom goes one way per shape (the user, 2026-12-10): three fingers closing or thumb and index opening is the hand relaxing, and only moves where the next stroke starts.
- **Waits that stay:** play/pause needs a 2 s hold (the user's list); the click fires when the thumb comes down (held longer it is volume); zoom starts 0.13 s into a stroke.
- **Known costs (2026-12-10):** a pointing hand whose thumb relaxes onto the index zooms out (the user accepted it). A three-finger grip looks a lot like a fist to the camera (told apart by where the fingertips are), so panning, full screen or play/pause may misfire if a real fist reads as "Grip". A fist grabbed from an open hand and moved straight away, then rested and opened, toggles full screen.
- **Feedback:** while gestures are on, the top centre shows the hand shapes the camera sees (or "No hand in view"), and just below it names each recognised gesture for 1.2 s.
