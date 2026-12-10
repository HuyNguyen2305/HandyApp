import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { GestureLayer } from '../../../src/ui/GestureLayer';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

it('draws a hidden-from-readers dot at the pointer and a ring on the highlighted target', async () => {
  const el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el);
  const rect = { left: 10, top: 20, width: 100, height: 40 } as DOMRect;
  await act(async () => root.render(<GestureLayer pointer={{ x: 0.5, y: 0.25, hand: 'right' }} highlight={rect} />));
  const layer = el.querySelector('[data-testid="gesture-layer"]') as HTMLElement;
  expect(layer.getAttribute('aria-hidden')).toBe('true');
  const dot = el.querySelector('[data-testid="gesture-dot"]') as HTMLElement;
  expect(dot.style.left).toBe('50%');
  expect(dot.style.top).toBe('25%');
  expect(dot.style.background).toContain('--hand-right');
  expect(dot.style.width).toBe('var(--gesture-dot)');
  const ring = el.querySelector('[data-testid="gesture-ring"]') as HTMLElement;
  expect(ring.style.left).toBe('10px');
  expect(ring.style.width).toBe('100px');
  await act(async () => root.render(<GestureLayer pointer={null} highlight={null} />));
  expect(el.querySelector('[data-testid="gesture-dot"]')).toBeNull();
  act(() => root.unmount());
});

it('shows the hand shapes it sees (or that it sees none) and names the last gesture in a status message', async () => {
  const el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el);
  await act(async () => root.render(<GestureLayer pointer={null} highlight={null} poses={[{ hand: 'left', name: 'Fist' }, { hand: 'right', name: 'Open hand' }]} label="Play / pause" />));
  expect(el.querySelector('[data-testid="gesture-hands"]')?.textContent).toBe('FistOpen hand');
  const status = el.querySelector('[role="status"]') as HTMLElement;
  expect(status.textContent).toBe('Play / pause');
  expect(status.closest('[aria-hidden="true"]')).toBeNull(); // readable, unlike the dot
  await act(async () => root.render(<GestureLayer pointer={null} highlight={null} poses={[]} label={null} />));
  expect(el.querySelector('[data-testid="gesture-hands"]')?.textContent).toBe('No hand in view');
  expect(el.querySelector('[role="status"]')?.textContent).toBe('');
  await act(async () => root.render(<GestureLayer pointer={null} highlight={null} poses={null} label={null} />)); // gestures off
  expect(el.querySelector('[data-testid="gesture-hands"]')).toBeNull();
  expect(el.querySelector('[role="status"]')).toBeNull(); // nothing to say while gestures are off
  act(() => root.unmount());
});
