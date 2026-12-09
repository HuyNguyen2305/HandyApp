import type { Kind } from '../session/kinds';
import type { Viewer } from './contract';
import { pdf } from './pdf';
import { image } from './image';
import { video } from './video';
import { unsupported } from './unsupported';

const viewers: Viewer[] = [pdf, image, video];

export const viewerFor = (kind: Kind): Viewer => viewers.find((v) => v.kinds.includes(kind)) ?? unsupported;
