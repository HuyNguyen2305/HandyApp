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
  const toggleSidebar = vi.fn(), selectFile = vi.fn();
  const dispatch = createDispatcher({ handle: () => handle, layer, fullscreen, toggleSidebar, selectFile });
  const button = document.createElement('button');
  button.getBoundingClientRect = () => rect;
  const plain = document.createElement('div');
  document.body.append(button, plain);
  const under = (el: Element | null) => { document.elementFromPoint = vi.fn(() => el); };
  return { handle, layer, fullscreen, toggleSidebar, selectFile, dispatch, button, plain, under };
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
    dispatch({ type: 'fullscreen', on: 'toggle' }); // gesture 9, fist to palm
    expect(fullscreen.mock.calls).toEqual([[true], [false], ['toggle']]);
  });

  it('sidebar toggles the file bar and volume changes the viewer volume', () => {
    const { handle, toggleSidebar, dispatch } = setup();
    dispatch({ type: 'sidebar' });
    expect(toggleSidebar).toHaveBeenCalledTimes(1);
    dispatch({ type: 'volume', delta: -0.05 });
    expect(handle.volume).toHaveBeenCalledWith(-0.05);
  });

  describe('confirm', () => {
    let now = 1000;
    beforeEach(() => { now = 1000; vi.spyOn(performance, 'now').mockImplementation(() => now); });
    afterEach(() => { vi.restoreAllMocks(); document.querySelectorAll('dialog').forEach((d) => d.remove()); });

    it('presses the button the hand rested on, even though pointing has since ended', () => {
      const { dispatch, button, under } = setup();
      const click = vi.fn();
      button.addEventListener('click', click);
      under(button);
      dispatch(pointer());
      now += 400;
      dispatch(pointer());
      dispatch({ type: 'pointer-lost', hand: 'right' });
      dispatch({ type: 'confirm', hand: 'right' });
      expect(click).toHaveBeenCalledTimes(1);
    });

    it('forgets the button once the pointer has rested on nothing', () => {
      const { dispatch, button, plain, under } = setup();
      const click = vi.fn();
      button.addEventListener('click', click);
      under(button);
      dispatch(pointer());
      now += 400;
      dispatch(pointer());
      under(plain);
      dispatch(pointer(0.9, 0.5));
      now += 400;
      dispatch(pointer(0.9, 0.5));
      dispatch({ type: 'pointer-lost', hand: 'right' });
      dispatch({ type: 'confirm', hand: 'right' });
      expect(click).not.toHaveBeenCalled();
    });

    it('does not press a button the finger only swept across', () => {
      const { dispatch, button, plain, under } = setup();
      const click = vi.fn();
      button.addEventListener('click', click);
      under(button);
      dispatch(pointer());
      now += 100;
      under(plain);
      dispatch(pointer(0.9, 0.5));
      dispatch({ type: 'pointer-lost', hand: 'right' });
      dispatch({ type: 'confirm', hand: 'right' });
      expect(click).not.toHaveBeenCalled();
    });

    // The thumbs up is the click now (the user, 2026-12-10): it must press what the pointer was just on, not something from seconds ago.
    it('forgets what was pointed at after 1.5 seconds', () => {
      const { dispatch, button, under } = setup();
      const click = vi.fn();
      button.addEventListener('click', click);
      under(button);
      dispatch(pointer());
      now += 400;
      dispatch(pointer());
      dispatch({ type: 'pointer-lost', hand: 'right' });
      now += 1600;
      dispatch({ type: 'confirm', hand: 'right' });
      expect(click).not.toHaveBeenCalled();
    });

    // Review, 2026-12-10: the other hand in view pointing elsewhere must not stop this hand's dwell, nor make it forget its button.
    it('with two hands in view, a thumbs up presses what its own hand rested on', () => {
      const { dispatch, button, plain, under } = setup();
      const click = vi.fn();
      button.addEventListener('click', click);
      for (let i = 0; i < 12; i++) {
        under(button);
        dispatch({ type: 'pointer', hand: 'left', x: 0.5, y: 0.5 });
        under(plain);
        dispatch(pointer(0.9, 0.5));
        now += 33;
      }
      dispatch({ type: 'pointer-lost', hand: 'left' });
      dispatch({ type: 'confirm', hand: 'left' });
      expect(click).toHaveBeenCalledTimes(1);
    });

    const restOn = (dispatch: (e: GestureEvent) => void) => { dispatch(pointer()); now += 400; dispatch(pointer()); dispatch({ type: 'pointer-lost', hand: 'right' }); };
    it('a second thumbs up presses the same button again', () => {
      const { dispatch, button, under } = setup();
      const click = vi.fn();
      button.addEventListener('click', click);
      under(button);
      restOn(dispatch);
      dispatch({ type: 'confirm', hand: 'right' });
      dispatch({ type: 'confirm', hand: 'right' });
      expect(click).toHaveBeenCalledTimes(2);
    });

    it('a second thumbs up after the first opened a dialog presses the dialog\'s default, not the first button again', () => {
      const { dispatch, button, under } = setup();
      const dlg = document.createElement('dialog'), done = document.createElement('button');
      done.setAttribute('data-gesture-default', '');
      dlg.append(done);
      const click = vi.fn(() => { document.body.append(dlg); dlg.setAttribute('open', ''); }), clickDone = vi.fn();
      button.addEventListener('click', click);
      done.addEventListener('click', clickDone);
      under(button);
      restOn(dispatch);
      dispatch({ type: 'confirm', hand: 'right' });
      dispatch({ type: 'confirm', hand: 'right' });
      expect(click).toHaveBeenCalledTimes(1);
      expect(clickDone).toHaveBeenCalledTimes(1);
      dlg.remove();
    });

    it('with a dialog open and nothing pointed at, presses the dialog\'s default button, not just any primary one', () => {
      const { dispatch } = setup();
      const dlg = document.createElement('dialog'), mode = document.createElement('button'), done = document.createElement('button');
      mode.className = 'btn btn-primary'; // e.g. the chosen view in Settings
      done.className = 'btn btn-primary';
      done.setAttribute('data-gesture-default', '');
      dlg.append(mode, done);
      document.body.append(dlg);
      dlg.setAttribute('open', '');
      const clickMode = vi.fn(), clickDone = vi.fn();
      mode.addEventListener('click', clickMode);
      done.addEventListener('click', clickDone);
      dispatch({ type: 'confirm', hand: 'right' });
      expect(clickDone).toHaveBeenCalledTimes(1);
      expect(clickMode).not.toHaveBeenCalled();
      dlg.remove();
    });
  });

  it('playpause plays or pauses the viewer', () => {
    const { handle, dispatch } = setup();
    dispatch({ type: 'playpause' });
    expect(handle.playPause).toHaveBeenCalledTimes(1);
  });

  it('swipes left and right go to the previous and next file; up and down scroll', () => {
    const { handle, selectFile, dispatch } = setup();
    dispatch({ type: 'swipe', hand: 'right', dir: 'right' });
    expect(selectFile).toHaveBeenLastCalledWith(1);
    dispatch({ type: 'swipe', hand: 'right', dir: 'left' });
    expect(selectFile).toHaveBeenLastCalledWith(-1);
    dispatch({ type: 'swipe', hand: 'right', dir: 'down' });
    expect(handle.scroll).toHaveBeenLastCalledWith(1);
    dispatch({ type: 'swipe', hand: 'right', dir: 'up' });
    expect(handle.scroll).toHaveBeenLastCalledWith(-1);
    expect(handle.next).not.toHaveBeenCalled();
  });

  it('a viewer that throws does not break the gestures', () => {
    const { handle, dispatch } = setup();
    handle.scroll.mockImplementation(() => { throw new Error('detached'); });
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => dispatch({ type: 'swipe', hand: 'right', dir: 'down' })).not.toThrow();
    spy.mockRestore();
  });

  it('swipes do nothing with no viewer open', () => {
    const dispatch = createDispatcher({ handle: () => null, layer: vi.fn(), fullscreen: vi.fn(), toggleSidebar: vi.fn(), selectFile: vi.fn() });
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

  it.each([NaN, 0])('dragging when the length is unknown (%s: a video before it has loaded) does nothing', (count) => {
    const { handle, dispatch, plain, under } = setup(0, count);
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
