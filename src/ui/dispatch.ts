import { PAN_GAIN } from '../gestures/thresholds';
import type { GestureEvent } from '../gestures/types';
import type { ViewerHandle } from '../viewers/contract';

export type DispatchDeps = {
  handle(): ViewerHandle | null;
  fullscreen(on: boolean): void;
  setSidebar(open: boolean): void;
  selectFile(delta: -1 | 1): void;
};

// Each gesture does one thing (the user, 2026-12-10): on and off are separate gestures, never a toggle (play / pause aside).
export function createDispatcher({ handle, fullscreen, setSidebar, selectFile }: DispatchDeps): (e: GestureEvent) => void {
  function run(e: GestureEvent) {
    const h = handle();
    switch (e.type) {
      case 'page': if (e.dir > 0) h?.next(); else h?.prev(); break;
      case 'file': selectFile(e.dir); break;
      case 'fullscreen': fullscreen(e.on); break;
      case 'sidebar': setSidebar(e.open); break;
      case 'drag': h?.pan?.(e.dx * PAN_GAIN, e.dy * PAN_GAIN); break; // a video's pan moves through it
      case 'zoom': h?.zoom(e.factor); break;
      case 'volume': h?.volume?.(e.delta); break;
      case 'playpause': h?.playPause?.(); break;
    }
  }
  // A viewer that throws (a detached player, say) must not stop the other gestures.
  return (e) => { try { run(e); } catch (err) { console.error(`gesture ${e.type} failed`, err); } };
}
