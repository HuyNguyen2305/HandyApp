import { createAim } from '../../../src/ui/aim';

it('tells subscribers when the aim changes and stops after unsubscribe', () => {
  const aim = createAim(), seen = vi.fn();
  const off = aim.subscribe(seen);
  aim.set({ x: 0.1, y: 0.2, hand: 'left' }, null);
  expect(seen).toHaveBeenCalledTimes(1);
  expect(aim.get().pointer).toEqual({ x: 0.1, y: 0.2, hand: 'left' });
  off();
  aim.set(null, null);
  expect(seen).toHaveBeenCalledTimes(1);
});
