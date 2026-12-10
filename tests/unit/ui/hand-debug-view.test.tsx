import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { HandDebugView } from '../../../src/ui/HandDebugView';
import { defaultProfile } from '../../../src/settings/profile';
import type { Tracker } from '../../../src/hands/tracker';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const fakeTracker = (cameraFps = 29.8) => ({
  start: vi.fn(async () => {}), stop: vi.fn(), setReach: vi.fn(), status: () => 'running' as const,
  onFrame: () => () => {}, onStatus: () => () => {}, stream: () => null,
  stats: () => ({ delegate: 'GPU' as const, fps: 23.4, detectMs: 18.6, cameraFps }),
}) satisfies Tracker;

async function mountAndClose(gestures: boolean) {
  const tracker = fakeTracker(), el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el);
  await act(async () => root.render(<HandDebugView tracker={tracker} profile={{ ...defaultProfile, gestures }} />));
  await act(async () => root.unmount());
  return tracker;
}

describe('hand debug view', () => {
  it('closing it stops the camera when gestures are off', async () => {
    expect((await mountAndClose(false)).stop).toHaveBeenCalledTimes(1);
  });
  it('closing it leaves the camera running when gestures are on', async () => {
    expect((await mountAndClose(true)).stop).not.toHaveBeenCalled();
  });
});

it('shows which processor detects hands, the frames a second and the time per frame', async () => {
  const tracker = fakeTracker(), el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el);
  await act(async () => root.render(<HandDebugView tracker={tracker} profile={defaultProfile} />));
  expect(el.querySelector('[data-testid="hand-stats"]')?.textContent).toBe('Camera 30 frames/s · detection on the GPU, 23 frames/s, 19 ms each');
  expect(el.textContent).not.toContain('too dark');
  await act(async () => root.unmount());
});

it('says plainly when the camera has slowed down, which a dark room causes', async () => {
  const tracker = fakeTracker(7.5), el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el);
  await act(async () => root.render(<HandDebugView tracker={tracker} profile={defaultProfile} />));
  expect(el.textContent).toContain('The camera is sending only 8 frames a second');
  expect(el.textContent).toContain('too dark');
  await act(async () => root.unmount());
});
