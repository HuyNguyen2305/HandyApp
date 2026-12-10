import { parseVideoLink } from '../../../src/session/video-link';

describe('parseVideoLink', () => {
  const yt = { provider: 'youtube', id: 'abc123XYZ_-' };
  it.each([
    ['https://youtu.be/abc123XYZ_-?t=42', { ...yt, startSeconds: 42 }],
    ['https://www.youtube.com/watch?v=abc123XYZ_-&list=PL1', yt],
    ['https://m.youtube.com/watch?v=abc123XYZ_-', yt],
    ['youtube.com/shorts/abc123XYZ_-', yt],
  ])('%s is YouTube', (input, want) => {
    expect(parseVideoLink(input)).toMatchObject(want);
  });
  it('keeps the pasted text as original', () => {
    expect(parseVideoLink('  youtu.be/abc123XYZ_-  ')!.original).toBe('youtu.be/abc123XYZ_-');
  });
  it('reads vimeo ids', () => {
    expect(parseVideoLink('https://vimeo.com/76979871')).toMatchObject({ provider: 'vimeo', id: '76979871' });
  });
  it('treats a .mp4 URL as direct', () => {
    expect(parseVideoLink('https://x.com/a.mp4')).toMatchObject({ provider: 'direct', src: 'https://x.com/a.mp4' });
  });
  it('returns null for junk and other protocols', () => {
    for (const s of ['hello', '', 'javascript:alert(1)', 'https://example.com/page']) expect(parseVideoLink(s)).toBeNull();
  });
});

describe('YouTube start times', () => {
  it.each([['1m30s', 90], ['2h', 7200], ['1h2m3s', 3723], ['45s', 45], ['42', 42]])('t=%s is %d seconds', (t, want) => {
    expect(parseVideoLink(`https://youtu.be/abc123XYZ_-?t=${t}`)!.startSeconds).toBe(want);
  });
});
