import { createAim } from '../../../src/ui/aim';

it('tells subscribers when the overlay changes and stops after unsubscribe', () => {
  const aim = createAim(), seen = vi.fn();
  const off = aim.subscribe(seen);
  aim.seen([{ hand: 'left', name: 'Fist', phase: 'locked' }]);
  expect(seen).toHaveBeenCalledTimes(1);
  expect(aim.get().poses).toEqual([{ hand: 'left', name: 'Fist', phase: 'locked' }]);
  off();
  aim.seen(null);
  expect(seen).toHaveBeenCalledTimes(1);
});
