import { createAim } from '../../../src/ui/aim';

it('shows a gesture label for 1.2 s; a new one replaces it and restarts the time', () => {
  vi.useFakeTimers();
  const aim = createAim();
  aim.say('Next file');
  expect(aim.get().label).toBe('Next file');
  vi.advanceTimersByTime(1000);
  aim.say('Full screen');
  vi.advanceTimersByTime(1000);
  expect(aim.get().label).toBe('Full screen');
  vi.advanceTimersByTime(300);
  expect(aim.get().label).toBeNull();
  vi.useRealTimers();
});

it('tells the overlay about the hands seen only when they change, not on every camera frame', () => {
  const aim = createAim(), seen = vi.fn();
  aim.subscribe(seen);
  aim.seen([{ hand: 'left', name: 'Fist' }]);
  aim.seen([{ hand: 'left', name: 'Fist' }]);
  expect(seen).toHaveBeenCalledTimes(1);
  aim.seen([]);
  expect(aim.get().poses).toEqual([]);
  aim.seen(null); // gestures off
  expect(aim.get().poses).toBeNull();
  expect(seen).toHaveBeenCalledTimes(3);
});

it('moving the pointer keeps the hands and the label', () => {
  const aim = createAim();
  aim.seen([{ hand: 'right', name: 'Pointing' }]);
  aim.say('Select');
  aim.set({ x: 0.5, y: 0.5, hand: 'right' }, null);
  expect(aim.get()).toMatchObject({ poses: [{ hand: 'right', name: 'Pointing' }], label: 'Select' });
});
