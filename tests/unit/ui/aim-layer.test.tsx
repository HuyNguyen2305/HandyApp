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
  aim.set({ x: 0.5, y: 0.5, hand: 'right' }, null);
  const root = createRoot(host);
  await act(async () => root.render(<AimLayer aim={aim} />));
  return { host, dlg, root };
}

it('draws in the page normally', async () => {
  const { host, root } = await show(false);
  expect(host.querySelector('[data-testid="gesture-dot"]')).not.toBeNull();
  act(() => root.unmount());
});

it('draws inside an open dialog, because a modal dialog covers everything outside it', async () => {
  const { host, dlg, root } = await show(true);
  expect(host.querySelector('[data-testid="gesture-dot"]')).toBeNull();
  expect(dlg!.querySelector('[data-testid="gesture-dot"]')).not.toBeNull();
  act(() => root.unmount());
  dlg!.remove();
});
