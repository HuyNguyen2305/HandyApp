import { createDetector, type Delegate } from '../../../src/hands/detector';

const bitmap = {} as ImageBitmap;
// A fake MediaPipe landmarker: `fails` lists what goes wrong on which processor.
function opener(fails: { openGPU?: boolean; detectGPU?: boolean; detectCPU?: boolean } = {}) {
  const opened: Delegate[] = [];
  const open = async (d: Delegate) => {
    opened.push(d);
    if (d === 'GPU' && fails.openGPU) throw new Error('no WebGL');
    return {
      detectForVideo: () => { if ((d === 'GPU' && fails.detectGPU) || (d === 'CPU' && fails.detectCPU)) throw new Error(`${d} lost`); return { on: d }; },
      close: () => {},
    };
  };
  return { open, opened };
}

it('uses the GPU when it works', async () => {
  const { open, opened } = opener(), det = createDetector(open);
  expect(await det.start()).toBe('GPU');
  expect(await det.detect(bitmap, 0)).toEqual({ on: 'GPU' });
  expect(opened).toEqual(['GPU']);
});

it('falls back to the CPU when the GPU will not start', async () => {
  const { open, opened } = opener({ openGPU: true }), det = createDetector(open);
  expect(await det.start()).toBe('CPU');
  expect(opened).toEqual(['GPU', 'CPU']);
});

// Review 2026-12-10: a GPU that failed while detecting (a lost WebGL context) stopped hand tracking for good.
it('switches to the CPU when the GPU fails while detecting, and keeps going', async () => {
  const { open, opened } = opener({ detectGPU: true }), det = createDetector(open);
  await det.start();
  expect(await det.detect(bitmap, 0)).toEqual({ on: 'CPU' });
  expect(det.delegate()).toBe('CPU');
  expect(opened).toEqual(['GPU', 'CPU']);
});

it('a failure on the CPU is reported, since there is nothing left to fall back to', async () => {
  const { open } = opener({ openGPU: true, detectCPU: true }), det = createDetector(open);
  await det.start();
  await expect(det.detect(bitmap, 0)).rejects.toThrow('CPU lost');
});

it('if the CPU will not open after the GPU failed, later frames fail cleanly instead of using the closed GPU', async () => {
  let closedUsed = false;
  const open = async (d: Delegate) => {
    if (d === 'CPU') throw new Error('no network');
    let closed = false;
    return { detectForVideo: () => { if (closed) closedUsed = true; throw new Error('GPU lost'); }, close: () => { closed = true; } };
  };
  const det = createDetector(open);
  await det.start();
  await expect(det.detect(bitmap, 0)).rejects.toThrow('no network');
  await expect(det.detect(bitmap, 1)).rejects.toThrow();
  expect(closedUsed).toBe(false);
});
