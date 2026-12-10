import type { Side } from '../gestures/types';

export type Pose = { hand: Side; name: string };
// poses: the hand shapes the camera sees now, or null while gestures are off. label: the gesture just recognised.
export type Aim = { pointer: { x: number; y: number; hand: Side } | null; highlight: DOMRect | null; poses: Pose[] | null; label: string | null };
const LABEL_MS = 1200;

// What the overlay shows. It subscribes here, so a moving finger redraws the overlay and not the whole app.
export function createAim() {
  let value: Aim = { pointer: null, highlight: null, poses: null, label: null };
  let timer: ReturnType<typeof setTimeout> | undefined;
  const subs = new Set<() => void>();
  const update = (part: Partial<Aim>) => { value = { ...value, ...part }; subs.forEach((f) => f()); };
  return {
    get: () => value,
    set(pointer: Aim['pointer'], highlight: Aim['highlight']) { update({ pointer, highlight }); },
    seen(poses: Pose[] | null) { if (JSON.stringify(poses) !== JSON.stringify(value.poses)) update({ poses }); }, // every camera frame calls this
    say(label: string) { clearTimeout(timer); update({ label }); timer = setTimeout(() => update({ label: null }), LABEL_MS); },
    subscribe(f: () => void) { subs.add(f); return () => subs.delete(f); },
  };
}
