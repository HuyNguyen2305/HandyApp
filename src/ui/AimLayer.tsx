import { useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { GestureLayer } from './GestureLayer';
import type { createAim } from './aim';

// A modal dialog sits above everything outside it, so while one is open the overlay is drawn inside it.
// The dialog is watched rather than looked up while rendering: a dialog opens or closes after React renders, and the overlay
// must follow it even when the hand does not move.
export function AimLayer({ aim }: { aim: ReturnType<typeof createAim> }) {
  const { pointer, highlight, poses, label } = useSyncExternalStore(aim.subscribe, aim.get);
  const [dialog, setDialog] = useState<Element | null>(() => document.querySelector('dialog[open]'));
  useEffect(() => {
    const find = () => setDialog(document.querySelector('dialog[open]'));
    find();
    const watch = new MutationObserver(find);
    watch.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['open'] });
    return () => watch.disconnect();
  }, []);
  const layer = <GestureLayer pointer={pointer} highlight={highlight} poses={poses} label={label} />;
  return dialog ? createPortal(layer, dialog) : layer;
}
