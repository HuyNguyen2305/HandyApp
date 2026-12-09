import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Viewer, ViewerHandle } from '../../../src/viewers/contract';
import { viewerFor } from '../../../src/viewers/registry';
import { ViewerHost } from '../../../src/ui/ViewerHost';

vi.mock('../../../src/viewers/registry', () => ({ viewerFor: vi.fn() }));
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const item = (kind: 'pdf' | 'image') => ({ id: kind, name: kind, kind, source: new File([], kind) });
const handleFor = (el: HTMLElement) => ({ destroy: () => el.replaceChildren() }) as unknown as ViewerHandle;

it('a slow viewer that finishes after a switch does not wipe the new viewer', async () => {
  let release!: () => void;
  const slow: Viewer = {
    kinds: ['pdf'],
    mount: async (el) => { await new Promise<void>((r) => { release = r; }); el.textContent = 'SLOW'; return handleFor(el); },
  };
  const fast: Viewer = { kinds: ['image'], mount: async (el) => { el.textContent = 'FAST'; return handleFor(el); } };
  vi.mocked(viewerFor).mockImplementation((k) => (k === 'pdf' ? slow : fast));

  const box = document.createElement('div');
  const root = createRoot(box);
  const onHandle = () => {};
  await act(async () => root.render(<ViewerHost item={item('pdf')} onHandle={onHandle} />));
  await act(async () => root.render(<ViewerHost item={item('image')} onHandle={onHandle} />));
  await act(async () => { release(); });
  expect(box.textContent).toBe('FAST');
  act(() => root.unmount());
});
