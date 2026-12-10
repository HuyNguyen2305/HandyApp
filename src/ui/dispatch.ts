import { PAN_GAIN, SCROLL_GAIN } from '../gestures/thresholds';
import type { GestureEvent, Side } from '../gestures/types';
import type { ViewerHandle } from '../viewers/contract';

// What a hand can point at: any enabled button or link, or anything marked.
const TARGET = 'button:not(:disabled), a[href], [data-gesture-target]';
// The thumbs up is the click (the user, 2026-12-10): it presses what the pointer rested on just before the hand changed shape.
const CONFIRM_MEMORY_MS = 1500; // long enough for pointing -> thumbs up -> lowering; not so long it presses something from before
const DWELL_MS = 300; // "rested on": pointing at the same thing this long, so a finger sweeping across a button does not count

export type DispatchDeps = {
  handle(): ViewerHandle | null;
  layer(pointer: { x: number; y: number; hand: Side } | null, highlight: DOMRect | null): void;
  fullscreen(on: boolean | 'toggle'): void;
  toggleSidebar(): void;
  selectFile(delta: -1 | 1): void;
};

export function createDispatcher({ handle, layer, fullscreen, toggleSidebar, selectFile }: DispatchDeps): (e: GestureEvent) => void {
  let pointing: { hand: Side; target: Element | null } | null = null;
  let before: Element | null = null; // the target one pointer event ago: the hand may have left it by the time a drag is recognised
  // Per hand, so a second hand in view does not restart this one's dwell or make it forget its button.
  const hover: Partial<Record<Side, { target: Element | null; since: number }>> = {};
  const recent: Partial<Record<Side, { target: Element; at: number }>> = {}; // what each hand last rested on, for a confirm after it changed shape
  let scrub: { index: number; count: number } | null = null;
  const targetAt = (x: number, y: number) => document.elementFromPoint(x * innerWidth, y * innerHeight)?.closest(TARGET) ?? null;

  function run(e: GestureEvent) {
    const h = handle();
    switch (e.type) {
      case 'pointer': {
        const target = targetAt(e.x, e.y), now = performance.now();
        before = pointing?.target ?? null;
        pointing = { hand: e.hand, target };
        if (hover[e.hand]?.target !== target) hover[e.hand] = { target, since: now };
        if (now - hover[e.hand]!.since >= DWELL_MS) { if (target) recent[e.hand] = { target, at: now }; else delete recent[e.hand]; } // resting on nothing forgets the last button
        layer({ x: e.x, y: e.y, hand: e.hand }, target?.getBoundingClientRect() ?? null);
        break;
      }
      case 'pointer-lost':
        delete hover[e.hand];
        if (pointing?.hand === e.hand) { pointing = null; before = null; layer(null, null); }
        break;
      // The user's list: left = previous file, right = next file; up and down scroll the way the hand moves.
      case 'swipe':
        if (e.dir === 'left') selectFile(-1);
        else if (e.dir === 'right') selectFile(1);
        else h?.scroll?.(e.dir === 'down' ? 1 : -1);
        break;
      // Two fingers over the file bar (or any [data-gesture-scroll] list) scroll that list.
      case 'scroll': document.elementFromPoint(e.x * innerWidth, e.y * innerHeight)?.closest('[data-gesture-scroll]')?.scrollBy({ top: e.dy * innerHeight * SCROLL_GAIN }); break;
      case 'confirm': {
        // This hand's button (or, if the hand's side flipped, the newest of any hand's), unless a dialog has opened since: then its default.
        const r = recent[e.hand] ?? Object.values(recent).sort((a, b) => b.at - a.at)[0], dialog = document.querySelector('dialog[open]');
        const t = r && performance.now() - r.at <= CONFIRM_MEMORY_MS && r.target.isConnected && (!dialog || dialog.contains(r.target)) ? r.target : dialog?.querySelector('[data-gesture-default]');
        (t as HTMLElement | null | undefined)?.click();
        break;
      }
      case 'sidebar': toggleSidebar(); break;
      case 'volume': h?.volume?.(e.delta); break;
      case 'fullscreen': fullscreen(e.on); break;
      case 'playpause': h?.playPause?.(); break;
      case 'pan': h?.pan?.(e.dx * PAN_GAIN, e.dy * PAN_GAIN); break;
      case 'zoom': h?.zoom(e.factor); break;
      case 'drag':
        if (e.phase === 'start') { const p = h?.position(); scrub = p && p.count > 0 && Number.isFinite(p.count) && !(pointing?.target || before) ? { index: p.index, count: p.count } : null; }
        else if (e.phase === 'move' && scrub) h?.goTo(Math.min(scrub.count - 1, Math.max(0, Math.round(scrub.index + e.dx * scrub.count))));
        else if (e.phase === 'end') scrub = null;
        break;
    }
  }
  // A viewer that throws (a detached player, say) must not stop the other gestures.
  return (e) => { try { run(e); } catch (err) { console.error(`gesture ${e.type} failed`, err); } };
}
