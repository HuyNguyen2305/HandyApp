import type { Kind } from '../session/kinds';
import type { Viewer } from './contract';
import { image } from './image';
import { video } from './video';
import { code } from './code';
import { text } from './text';
import { epub } from './epub';
import { videoLink } from './video-link';
import { unsupported } from './unsupported';

// pdf.js is large, so it loads only when a PDF is opened.
const pdf: Viewer = { kinds: ['pdf'], mount: async (el, item) => (await import('./pdf')).pdf.mount(el, item) };
const viewers: Viewer[] = [pdf, image, video, code, text, epub, videoLink];

export const viewerFor = (kind: Kind): Viewer => viewers.find((v) => v.kinds.includes(kind)) ?? unsupported;
