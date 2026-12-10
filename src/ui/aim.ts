import type { HandStatus, Side } from '../gestures/types';

export type Pose = { hand: Side; name: string; phase: HandStatus['phase'] };
// poses: the hands the camera sees now, or null while gestures are off. label: the gesture just recognised.
export type Aim = { poses: Pose[] | null; label: string | null };
const LABEL_MS = 1200;

// What the overlay shows. It subscribes here, so a camera frame redraws the overlay and not the whole app.
export function createAim() {
  let value: Aim = { poses: null, label: null };
  let timer: ReturnType<typeof setTimeout> | undefined;
  const subs = new Set<() => void>();
  const update = (part: Partial<Aim>) => { value = { ...value, ...part }; subs.forEach((f) => f()); };
  return {
    get: () => value,
    seen(poses: Pose[] | null) { if (JSON.stringify(poses) !== JSON.stringify(value.poses)) update({ poses }); }, // every camera frame calls this
    say(label: string) { clearTimeout(timer); update({ label }); timer = setTimeout(() => update({ label: null }), LABEL_MS); },
    subscribe(f: () => void) { subs.add(f); return () => subs.delete(f); },
  };
}
