import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { GestureLayer } from '../../../src/ui/GestureLayer';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

it('shows the hand shapes it sees (or that it sees none) and names the last gesture in a status message', async () => {
  const el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el);
  await act(async () => root.render(<GestureLayer poses={[{ hand: 'left', name: 'Fist', phase: 'locked' }, { hand: 'right', name: 'Open palm', phase: 'seen' }]} label="Play / pause" />));
  expect(el.querySelector('[data-testid="gesture-hands"]')?.textContent).toBe('FistOpen palm');
  const status = el.querySelector('[role="status"]') as HTMLElement;
  expect(status.textContent).toBe('Play / pause');
  expect(status.closest('[aria-hidden="true"]')).toBeNull(); // readable
  await act(async () => root.render(<GestureLayer poses={[]} label={null} />));
  expect(el.querySelector('[data-testid="gesture-hands"]')?.textContent).toBe('No hand in view');
  expect(el.querySelector('[role="status"]')?.textContent).toBe('');
  await act(async () => root.render(<GestureLayer poses={null} label={null} />)); // gestures off
  expect(el.querySelector('[data-testid="gesture-hands"]')).toBeNull();
  expect(el.querySelector('[role="status"]')).toBeNull();
  act(() => root.unmount());
});

it('a locked shape shows in the hand colour, so the person knows to move now; a shape only seen is dimmed', async () => {
  const el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el);
  await act(async () => root.render(<GestureLayer poses={[{ hand: 'left', name: 'Point', phase: 'locked' }, { hand: 'right', name: 'V', phase: 'seen' }]} label={null} />));
  const name = (phase: string) => el.querySelector(`[data-phase="${phase}"]`) as HTMLElement;
  expect(name('locked').style.color).toContain('--hand-left');
  expect(name('seen').style.color).toContain('--muted');
  expect(el.querySelector('[data-testid="gesture-dot"]')).toBeNull(); // no pointer any more
  act(() => root.unmount());
});
