import { useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { GestureLayer } from './GestureLayer';
import type { createAim } from './aim';

// A modal dialog sits above everything outside it, so while one is open the overlay is drawn inside it.
export function AimLayer({ aim }: { aim: ReturnType<typeof createAim> }) {
  const { pointer, highlight, poses, label } = useSyncExternalStore(aim.subscribe, aim.get);
  const layer = <GestureLayer pointer={pointer} highlight={highlight} poses={poses} label={label} />;
  const dialog = document.querySelector('dialog[open]');
  return dialog ? createPortal(layer, dialog) : layer;
}
