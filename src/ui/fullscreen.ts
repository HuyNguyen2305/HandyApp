export const enterFullscreen = (el: HTMLElement) => el.requestFullscreen();
export const exitFullscreen = () => (document.fullscreenElement ? document.exitFullscreen() : Promise.resolve());

// State must come from this event only, never from the key press (browser/F11 can exit too).
export function onFullscreenChange(fn: (on: boolean) => void): () => void {
  const h = () => fn(document.fullscreenElement !== null);
  document.addEventListener('fullscreenchange', h);
  return () => document.removeEventListener('fullscreenchange', h);
}
