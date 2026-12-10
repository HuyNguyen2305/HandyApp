import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { AimLayer } from '../../../src/ui/AimLayer';
import { createAim } from '../../../src/ui/aim';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

async function show(withDialog: boolean) {
  const host = document.createElement('div'), aim = createAim();
  document.body.append(host);
  let dlg: HTMLDialogElement | null = null;
  if (withDialog) { dlg = document.createElement('dialog'); dlg.setAttribute('open', ''); document.body.append(dlg); }
  aim.seen([{ hand: 'right', name: 'Point', phase: 'seen' }]);
  const root = createRoot(host);
  await act(async () => root.render(<AimLayer aim={aim} />));
  return { host, dlg, root };
}

it('draws in the page normally', async () => {
  const { host, root } = await show(false);
  expect(host.querySelector('[data-testid="gesture-hands"]')).not.toBeNull();
  act(() => root.unmount());
});

it('draws inside an open dialog, because a modal dialog covers everything outside it', async () => {
  const { host, dlg, root } = await show(true);
  expect(host.querySelector('[data-testid="gesture-hands"]')).toBeNull();
  expect(dlg!.querySelector('[data-testid="gesture-hands"]')).not.toBeNull();
  act(() => root.unmount());
  dlg!.remove();
});

// Found 2026-12-10: after Settings closed, the overlay stayed in the removed dialog until the hand moved, so "No hand in view" vanished.
it('moves out of a dialog when it closes, and into one when it opens, without waiting for the hand to move', async () => {
  const { host, dlg, root } = await show(true);
  await act(async () => { dlg!.remove(); await new Promise((r) => setTimeout(r, 0)); });
  expect(host.querySelector('[data-testid="gesture-hands"]')).not.toBeNull();
  const again = document.createElement('dialog');
  document.body.append(again);
  await act(async () => { again.setAttribute('open', ''); await new Promise((r) => setTimeout(r, 0)); });
  expect(again.querySelector('[data-testid="gesture-hands"]')).not.toBeNull();
  act(() => root.unmount());
  again.remove();
});
