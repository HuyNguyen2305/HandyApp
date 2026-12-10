import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { SettingsPanel } from '../../../src/ui/SettingsPanel';
import { defaultProfile, type Profile } from '../../../src/settings/profile';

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

it('hides cameras whose ids are hidden until permission, and keeps a saved camera selectable', async () => {
  HTMLDialogElement.prototype.showModal ??= function () { this.open = true; };
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { enumerateDevices: async () => [
    { kind: 'videoinput', deviceId: '', label: '' }, { kind: 'videoinput', deviceId: '', label: '' },
  ] } });
  const el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el);
  await act(async () => root.render(<SettingsPanel profile={{ ...defaultProfile, cameraId: 'saved-cam' }} onChange={() => {}} onClose={() => {}} />));
  const values = [...el.querySelectorAll('option')].map((o) => o.value);
  expect(values).toEqual(['', 'saved-cam']);
  act(() => root.unmount());
});

it('the Range slider shows the reach of the current view and changes only that view', async () => {
  HTMLDialogElement.prototype.showModal ??= function () { this.open = true; };
  const el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el);
  let profile: Profile = { ...defaultProfile, view: 'projector' };
  const render = () => act(() => root.render(<SettingsPanel profile={profile} onChange={(p) => { profile = p; render(); }} onClose={() => {}} />));
  await render();
  const slider = el.querySelector<HTMLInputElement>('input[type=range][aria-label="Range"]')!;
  expect([slider.min, slider.max, slider.step]).toEqual(['0', '1', '0.05']);
  expect(Number(slider.value)).toBeCloseTo(0.9);
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  await act(async () => { set.call(slider, '0.4'); slider.dispatchEvent(new Event('input', { bubbles: true })); });
  expect(profile.reach).toEqual({ desktop: 0.75, projector: 0.4 });
  act(() => root.unmount());
});

it('the Gestures switch reflects and sets profile.gestures', async () => {
  HTMLDialogElement.prototype.showModal ??= function () { this.open = true; };
  const el = document.createElement('div');
  document.body.append(el);
  let profile = defaultProfile;
  const root = createRoot(el);
  const render = () => act(() => root.render(<SettingsPanel profile={profile} onChange={(p) => { profile = p; render(); }} onClose={() => {}} />));
  await render();
  const box = el.querySelector('input[aria-label="Gestures"]') as HTMLInputElement;
  expect(box.checked).toBe(false);
  await act(async () => box.click());
  expect(profile.gestures).toBe(true);
  expect((el.querySelector('input[aria-label="Gestures"]') as HTMLInputElement).checked).toBe(true);
  act(() => root.unmount());
});
