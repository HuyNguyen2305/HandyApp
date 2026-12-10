import { createDispatcher } from '../../../src/ui/dispatch';
import type { GestureEvent } from '../../../src/gestures/types';
import type { ViewerHandle } from '../../../src/viewers/contract';

const rect = { left: 5, top: 6, width: 70, height: 44 } as DOMRect;
function setup(index = 2, count = 10) {
  const handle = {
    position: () => ({ index, count, label: '' }),
    next: vi.fn(), prev: vi.fn(), goTo: vi.fn(), zoom: vi.fn(), targets: () => [], onChange: () => () => {}, destroy: vi.fn(), scroll: vi.fn(), pan: vi.fn(), playPause: vi.fn(), volume: vi.fn(),
  } satisfies ViewerHandle;
  const layer = vi.fn();
  const fullscreen = vi.fn();
  const toggleSidebar = vi.fn();
  const dispatch = createDispatcher({ handle: () => handle, layer, fullscreen, toggleSidebar });
  const button = document.createElement('button');
  button.getBoundingClientRect = () => rect;
  const plain = document.createElement('div');
  document.body.append(button, plain);
  const under = (el: Element | null) => { document.elementFromPoint = vi.fn(() => el); };
  return { handle, layer, fullscreen, toggleSidebar, dispatch, button, plain, under };
}
const pointer = (x = 0.5, y = 0.5): GestureEvent => ({ type: 'pointer', hand: 'right', x, y });

describe('dispatcher', () => {
  it('a two-finger scroll over a [data-gesture-scroll] list scrolls that list; elsewhere nothing', () => {
    const { dispatch, plain, under } = setup();
    const list = document.createElement('ul'), item = document.createElement('li');
    list.setAttribute('data-gesture-scroll', '');
    list.append(item);
    list.scrollBy = vi.fn() as unknown as typeof list.scrollBy;
    document.body.append(list);
    under(item);
    dispatch({ type: 'scroll', hand: 'right', dy: 0.1, x: 0.1, y: 0.5 });
    expect(list.scrollBy).toHaveBeenCalledWith({ top: 0.1 * innerHeight * 2 });
    under(plain);
    dispatch({ type: 'scroll', hand: 'right', dy: 0.1, x: 0.9, y: 0.5 });
    expect(list.scrollBy).toHaveBeenCalledTimes(1);
  });

  it('zoom events zoom the viewer by the factor', () => {
    const { handle, dispatch } = setup();
    dispatch({ type: 'zoom', factor: 1.2 });
    expect(handle.zoom).toHaveBeenCalledWith(1.2);
  });

  it('pan events move the content with the hand, two screens per frame width', () => {
    const { handle, dispatch } = setup();
    dispatch({ type: 'pan', dx: 0.05, dy: -0.01 });
    expect(handle.pan).toHaveBeenCalledWith(0.1, -0.02);
  });

  it('fullscreen events turn full screen on or off', () => {
    const { fullscreen, dispatch } = setup();
    dispatch({ type: 'fullscreen', on: true });
    dispatch({ type: 'fullscreen', on: false });
    expect(fullscreen.mock.calls).toEqual([[true], [false]]);
  });

  it('sidebar toggles the file bar and volume changes the viewer volume', () => {
    const { handle, toggleSidebar, dispatch } = setup();
    dispatch({ type: 'sidebar' });
    expect(toggleSidebar).toHaveBeenCalledTimes(1);
    dispatch({ type: 'volume', delta: -0.05 });
    expect(handle.volume).toHaveBeenCalledWith(-0.05);
  });

  describe('confirm', () => {
    it('presses the button that was pointed at a moment ago, even though pointing has since ended', () => {
      const { dispatch, button, under } = setup();
      const click = vi.fn();
      button.addEventListener('click', click);
      under(button);
      dispatch(pointer());
      dispatch({ type: 'pointer-lost', hand: 'right' });
      dispatch({ type: 'confirm' });
      expect(click).toHaveBeenCalledTimes(1);
    });

    it('forgets what was pointed at after 3 seconds', () => {
      const { dispatch, button, under } = setup();
      const click = vi.fn();
      button.addEventListener('click', click);
      under(button);
      let now = 1000;
      const spy = vi.spyOn(performance, 'now').mockImplementation(() => now);
      dispatch(pointer());
      dispatch({ type: 'pointer-lost', hand: 'right' });
      now += 3500;
      dispatch({ type: 'confirm' });
      spy.mockRestore();
      expect(click).not.toHaveBeenCalled();
    });

    it('with a dialog open and nothing pointed at, presses the dialog\'s main button', () => {
      const { dispatch } = setup();
      const dlg = document.createElement('dialog'), ok = document.createElement('button');
      ok.className = 'btn btn-primary';
      dlg.append(ok);
      document.body.append(dlg);
      dlg.setAttribute('open', '');
      const click = vi.fn();
      ok.addEventListener('click', click);
      dispatch({ type: 'confirm' });
      expect(click).toHaveBeenCalledTimes(1);
      dlg.remove();
    });
  });

  it('playpause plays or pauses the viewer', () => {
    const { handle, dispatch } = setup();
    dispatch({ type: 'playpause' });
    expect(handle.playPause).toHaveBeenCalledTimes(1);
  });

  it('swipes change file or scroll', () => {
    const { handle, dispatch } = setup();
    dispatch({ type: 'swipe', hand: 'right', dir: 'right' });
    expect(handle.next).toHaveBeenCalledTimes(1);
    dispatch({ type: 'swipe', hand: 'right', dir: 'left' });
    expect(handle.prev).toHaveBeenCalledTimes(1);
    dispatch({ type: 'swipe', hand: 'right', dir: 'down' });
    expect(handle.scroll).toHaveBeenLastCalledWith(1);
    dispatch({ type: 'swipe', hand: 'right', dir: 'up' });
    expect(handle.scroll).toHaveBeenLastCalledWith(-1);
  });

  it('swipes do nothing with no viewer open', () => {
    const dispatch = createDispatcher({ handle: () => null, layer: vi.fn(), fullscreen: vi.fn(), toggleSidebar: vi.fn() });
    expect(() => dispatch({ type: 'swipe', hand: 'left', dir: 'left' })).not.toThrow();
  });

  it('pointing over a button highlights it, and pointer-lost clears it', () => {
    const { layer, dispatch, button, under } = setup();
    under(button);
    dispatch(pointer(0.25, 0.5));
    expect(layer).toHaveBeenLastCalledWith({ x: 0.25, y: 0.5, hand: 'right' }, rect);
    dispatch({ type: 'pointer-lost', hand: 'right' });
    expect(layer).toHaveBeenLastCalledWith(null, null);
  });

  it('pointing over plain content shows the dot with no highlight', () => {
    const { layer, dispatch, plain, under } = setup();
    under(plain);
    dispatch(pointer());
    expect(layer).toHaveBeenLastCalledWith({ x: 0.5, y: 0.5, hand: 'right' }, null);
  });

  it('one hand lost does not clear the pointer of the other hand', () => {
    const { layer, dispatch, plain, under } = setup();
    under(plain);
    dispatch(pointer());
    dispatch({ type: 'pointer-lost', hand: 'left' });
    expect(layer).toHaveBeenLastCalledWith({ x: 0.5, y: 0.5, hand: 'right' }, null);
  });

  it('choose clicks the button under the point; over plain content it does nothing', () => {
    const { dispatch, button, plain, under } = setup();
    const click = vi.fn();
    button.addEventListener('click', click);
    under(button);
    dispatch({ type: 'choose', hand: 'right', x: 0.5, y: 0.5 });
    expect(click).toHaveBeenCalledTimes(1);
    under(plain);
    dispatch({ type: 'choose', hand: 'right', x: 0.5, y: 0.5 });
    expect(click).toHaveBeenCalledTimes(1);
  });

  it('open clicks and double-clicks the target; options opens its context menu', () => {
    const { dispatch, button, under } = setup();
    const seen: string[] = [];
    for (const t of ['click', 'dblclick', 'contextmenu']) button.addEventListener(t, () => seen.push(t));
    under(button);
    dispatch({ type: 'open', hand: 'right', x: 0.5, y: 0.5 });
    dispatch({ type: 'options', hand: 'right', x: 0.5, y: 0.5 });
    expect(seen).toEqual(['click', 'dblclick', 'contextmenu']);
  });

  it('dragging over the viewer scrubs: 0.3 of the way from item 2 of 10 goes to 5', () => {
    const { handle, dispatch, plain, under } = setup(2, 10);
    under(plain);
    dispatch(pointer());
    dispatch({ type: 'drag', hand: 'right', phase: 'start', dx: 0, dy: 0 });
    dispatch({ type: 'drag', hand: 'right', phase: 'move', dx: 0.3, dy: 0 });
    expect(handle.goTo).toHaveBeenLastCalledWith(5);
    dispatch({ type: 'drag', hand: 'right', phase: 'move', dx: 2, dy: 0 });
    expect(handle.goTo).toHaveBeenLastCalledWith(9);
    dispatch({ type: 'drag', hand: 'right', phase: 'move', dx: -2, dy: 0 });
    expect(handle.goTo).toHaveBeenLastCalledWith(0);
  });

  it('a drag that starts on a button does not scrub even if the hand has left the button by the time the drag is recognised', () => {
    const { handle, dispatch, button, plain, under } = setup();
    under(button);
    dispatch(pointer(0.5, 0.5));
    under(plain);
    dispatch(pointer(0.56, 0.5));
    dispatch({ type: 'drag', hand: 'right', phase: 'start', dx: 0, dy: 0 });
    dispatch({ type: 'drag', hand: 'right', phase: 'move', dx: 0.3, dy: 0 });
    expect(handle.goTo).not.toHaveBeenCalled();
  });

  it('dragging when the length is unknown (a video before it has loaded) does nothing', () => {
    const { handle, dispatch, plain, under } = setup(0, NaN);
    under(plain);
    dispatch(pointer());
    dispatch({ type: 'drag', hand: 'right', phase: 'start', dx: 0, dy: 0 });
    dispatch({ type: 'drag', hand: 'right', phase: 'move', dx: 0.3, dy: 0 });
    expect(handle.goTo).not.toHaveBeenCalled();
  });

  it('a drag that starts on a button does not scrub', () => {
    const { handle, dispatch, button, under } = setup();
    under(button);
    dispatch(pointer());
    dispatch({ type: 'drag', hand: 'right', phase: 'start', dx: 0, dy: 0 });
    dispatch({ type: 'drag', hand: 'right', phase: 'move', dx: 0.3, dy: 0 });
    expect(handle.goTo).not.toHaveBeenCalled();
  });
});
