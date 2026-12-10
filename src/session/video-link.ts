export type VideoLink = {
  provider: 'youtube' | 'vimeo' | 'direct';
  id?: string;
  src?: string;
  startSeconds?: number;
  original: string;
};

const DIRECT = /\.(mp4|webm|mov|m4v|ogv)$/i;
const YT_ID = /^[\w-]{11}$/;

// "90", "90s" and "1h2m3s" all work.
function seconds(t: string): number {
  const m = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/.exec(t);
  return m ? Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) : 0;
}

// Returns null for anything that is not a YouTube, Vimeo or direct video URL.
export function parseVideoLink(input: string): VideoLink | null {
  const original = input.trim();
  let url: URL;
  try { url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(original) ? original : `https://${original}`); } catch { return null; }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  const host = url.hostname.replace(/^(www|m)\./, '');
  const parts = url.pathname.split('/').filter(Boolean);
  if (host === 'youtu.be' || host === 'youtube.com') {
    const id = host === 'youtu.be' ? parts[0] : url.searchParams.get('v') ?? (['shorts', 'embed', 'live'].includes(parts[0]) ? parts[1] : undefined);
    if (!id || !YT_ID.test(id)) return null;
    const start = seconds(url.searchParams.get('t') ?? url.searchParams.get('start') ?? '');
    return { provider: 'youtube', id, original, ...(start > 0 && { startSeconds: start }) };
  }
  if (host === 'vimeo.com' && /^\d+$/.test(parts[0] ?? '')) return { provider: 'vimeo', id: parts[0], original };
  if (DIRECT.test(url.pathname)) return { provider: 'direct', src: url.href, original };
  return null;
}
