import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { SettingsPanel } from '../../../src/ui/SettingsPanel';
import { defaultProfile } from '../../../src/settings/profile';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

it('Desktop and Projector buttons reflect and set the view via aria-pressed', async () => {
  HTMLDialogElement.prototype.showModal ??= function () { this.open = true; };
  const el = document.createElement('div');
  document.body.append(el);
  let profile = defaultProfile;
  const root = createRoot(el);
  const render = () => act(() => root.render(<SettingsPanel profile={profile} onChange={(p) => { profile = p; render(); }} onClose={() => {}} />));
  await render();
  const btn = (n: string) => [...el.querySelectorAll('button')].find((b) => b.textContent === n)!;
  expect(btn('Desktop').getAttribute('aria-pressed')).toBe('true');
  expect(btn('Projector').getAttribute('aria-pressed')).toBe('false');
  await act(async () => btn('Projector').click());
  expect(btn('Projector').getAttribute('aria-pressed')).toBe('true');
  expect(btn('Desktop').getAttribute('aria-pressed')).toBe('false');
  act(() => root.unmount());
});
