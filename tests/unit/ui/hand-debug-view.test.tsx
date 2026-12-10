import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { HandDebugView } from '../../../src/ui/HandDebugView';
import { defaultProfile } from '../../../src/settings/profile';
import type { Tracker } from '../../../src/hands/tracker';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const fakeTracker = () => ({
  start: vi.fn(async () => {}), stop: vi.fn(), setReach: vi.fn(), status: () => 'running' as const,
  onFrame: () => () => {}, onStatus: () => () => {}, stream: () => null,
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
