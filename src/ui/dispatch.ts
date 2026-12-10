import { PAN_GAIN, SCROLL_GAIN } from '../gestures/thresholds';
import type { GestureEvent, Side } from '../gestures/types';
import type { ViewerHandle } from '../viewers/contract';

// What a hand can point at: any enabled button or link, or anything marked.
const CONFIRM_MEMORY_MS = 3000; // a confirm presses what the hand pointed at in the last 3 s
const TARGET = 'button:not(:disabled), a[href], [data-gesture-target]';

export type DispatchDeps = {
  handle(): ViewerHandle | null;
  fullscreen(on: boolean): void;
  toggleSidebar(): void;
  layer(pointer: { x: number; y: number; hand: Side } | null, highlight: DOMRect | null): void;
};

export function createDispatcher({ handle, layer, fullscreen, toggleSidebar }: DispatchDeps): (e: GestureEvent) => void {
  let pointing: { hand: Side; target: Element | null } | null = null;
  let before: Element | null = null; // the target one pointer event ago: the hand may have left it by the time a drag is recognised
  let recent: { target: Element; at: number } | null = null; // what was pointed at last, for a confirm that comes after the hand changed shape
  let scrub: { index: number; count: number } | null = null;
  const targetAt = (x: number, y: number) => document.elementFromPoint(x * innerWidth, y * innerHeight)?.closest(TARGET) ?? null;
  const fire = (el: Element, type: string) => el.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true }));

  return (e) => {
    const h = handle();
    switch (e.type) {
      case 'pointer': {
        const target = targetAt(e.x, e.y);
        before = pointing?.target ?? null;
        if (target) recent = { target, at: performance.now() };
        pointing = { hand: e.hand, target };
        layer({ x: e.x, y: e.y, hand: e.hand }, target?.getBoundingClientRect() ?? null);
        break;
      }
      case 'pointer-lost':
        if (pointing?.hand === e.hand) { pointing = null; before = null; layer(null, null); }
        break;
      case 'confirm': {
        const t = recent && performance.now() - recent.at <= CONFIRM_MEMORY_MS && recent.target.isConnected ? recent.target : document.querySelector('dialog[open] .btn-primary');
        (t as HTMLElement | null)?.click();
        break;
      }
      case 'sidebar': toggleSidebar(); break;
      case 'volume': h?.volume?.(e.delta); break;
      case 'fullscreen': fullscreen(e.on); break;
      case 'playpause': h?.playPause?.(); break;
      case 'pan': h?.pan?.(e.dx * PAN_GAIN, e.dy * PAN_GAIN); break;
      case 'zoom': h?.zoom(e.factor); break;
      case 'choose': (targetAt(e.x, e.y) as HTMLElement | null)?.click(); break;
      case 'open': { const t = targetAt(e.x, e.y); if (t) { (t as HTMLElement).click(); fire(t, 'dblclick'); } break; }
      case 'options': { const t = targetAt(e.x, e.y); if (t) fire(t, 'contextmenu'); break; }
      // Two fingers over the file bar (or any [data-gesture-scroll] list) scroll that list.
      case 'scroll': document.elementFromPoint(e.x * innerWidth, e.y * innerHeight)?.closest('[data-gesture-scroll]')?.scrollBy({ top: e.dy * innerHeight * SCROLL_GAIN }); break;
      // The user's list says left = previous, right = next; up and down scroll the way the hand moves.
      case 'swipe':
        if (e.dir === 'left') h?.prev();
        else if (e.dir === 'right') h?.next();
        else h?.scroll?.(e.dir === 'down' ? 1 : -1);
        break;
      case 'drag':
        if (e.phase === 'start') { const p = h?.position(); scrub = p && Number.isFinite(p.count) && !(pointing?.target || before) ? { index: p.index, count: p.count } : null; }
        else if (e.phase === 'move' && scrub) h?.goTo(Math.min(scrub.count - 1, Math.max(0, Math.round(scrub.index + e.dx * scrub.count))));
        else if (e.phase === 'end') scrub = null;
        break;
    }
  };
}
