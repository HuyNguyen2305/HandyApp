import type { SessionItem } from '../../../src/session/session-store';

const destroy = vi.fn();
vi.mock('@vimeo/player', () => ({
  default: class { on() {} getDuration() { return Promise.reject(new Error('private video')); } destroy = destroy; },
}));

it('a Vimeo player that fails to start is destroyed, not leaked', async () => {
  const { videoLink } = await import('../../../src/viewers/video-link');
  const item: SessionItem = { id: 'i', name: 'v', kind: 'video-link', source: { provider: 'vimeo', id: '1', original: 'vimeo.com/1' } };
  await expect(videoLink.mount(document.createElement('div'), item)).rejects.toThrow('private video');
  expect(destroy).toHaveBeenCalled();
});
