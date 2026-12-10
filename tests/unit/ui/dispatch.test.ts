import { createDispatcher } from '../../../src/ui/dispatch';
import type { ViewerHandle } from '../../../src/viewers/contract';

function setup(withViewer = true) {
  const handle = {
    position: () => ({ index: 0, count: 3, label: '' }),
    next: vi.fn(), prev: vi.fn(), goTo: vi.fn(), zoom: vi.fn(), targets: () => [], onChange: () => () => {}, destroy: vi.fn(), pan: vi.fn(), playPause: vi.fn(), volume: vi.fn(),
  } satisfies ViewerHandle;
  const fullscreen = vi.fn(), setSidebar = vi.fn(), selectFile = vi.fn();
  const dispatch = createDispatcher({ handle: () => (withViewer ? handle : null), fullscreen, setSidebar, selectFile });
  return { handle, fullscreen, setSidebar, selectFile, dispatch };
}

describe('dispatcher', () => {
  it('page events turn the page forward and back', () => {
    const { handle, dispatch } = setup();
    dispatch({ type: 'page', dir: 1 });
    dispatch({ type: 'page', dir: -1 });
    expect(handle.next).toHaveBeenCalledTimes(1);
    expect(handle.prev).toHaveBeenCalledTimes(1);
  });
  it('file events choose the next or previous file', () => {
    const { selectFile, dispatch } = setup();
    dispatch({ type: 'file', dir: -1 });
    dispatch({ type: 'file', dir: 1 });
    expect(selectFile.mock.calls).toEqual([[-1], [1]]);
  });
  it('full screen and file bar events say on or off, open or closed: never a toggle', () => {
    const { fullscreen, setSidebar, dispatch } = setup();
    dispatch({ type: 'fullscreen', on: true });
    dispatch({ type: 'fullscreen', on: false });
    dispatch({ type: 'sidebar', open: true });
    dispatch({ type: 'sidebar', open: false });
    expect(fullscreen.mock.calls).toEqual([[true], [false]]);
    expect(setSidebar.mock.calls).toEqual([[true], [false]]);
  });
  it('a drag moves the content with the hand, two view widths per frame width', () => {
    const { handle, dispatch } = setup();
    dispatch({ type: 'drag', dx: 0.1, dy: -0.05 });
    expect(handle.pan).toHaveBeenCalledWith(0.2, -0.1);
  });
  it('zoom, volume and play / pause reach the viewer', () => {
    const { handle, dispatch } = setup();
    dispatch({ type: 'zoom', factor: 1.1 });
    dispatch({ type: 'volume', delta: -0.05 });
    dispatch({ type: 'playpause' });
    expect(handle.zoom).toHaveBeenCalledWith(1.1);
    expect(handle.volume).toHaveBeenCalledWith(-0.05);
    expect(handle.playPause).toHaveBeenCalledTimes(1);
  });
  it('with no file open, viewer gestures do nothing and app gestures still work', () => {
    const { selectFile, dispatch } = setup(false);
    expect(() => { dispatch({ type: 'page', dir: 1 }); dispatch({ type: 'drag', dx: 0.1, dy: 0 }); dispatch({ type: 'zoom', factor: 2 }); }).not.toThrow();
    dispatch({ type: 'file', dir: 1 });
    expect(selectFile).toHaveBeenCalledWith(1);
  });
  it('a viewer that throws does not break the gestures', () => {
    const { handle, selectFile, dispatch } = setup();
    handle.zoom.mockImplementation(() => { throw new Error('detached'); });
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => dispatch({ type: 'zoom', factor: 2 })).not.toThrow();
    dispatch({ type: 'file', dir: 1 });
    expect(selectFile).toHaveBeenCalled();
    err.mockRestore();
  });
});
