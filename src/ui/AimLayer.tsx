import { useSyncExternalStore } from 'react';
import { GestureLayer } from './GestureLayer';
import type { createAim } from './aim';

export function AimLayer({ aim }: { aim: ReturnType<typeof createAim> }) {
  const { pointer, highlight } = useSyncExternalStore(aim.subscribe, aim.get);
  return <GestureLayer pointer={pointer} highlight={highlight} />;
}
