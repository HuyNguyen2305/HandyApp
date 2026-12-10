// Hand detection on the GPU, falling back to the CPU. The GPU is about 5x faster on a laptop (24 ms against 125 ms a frame,
// measured 2026-12-10), but it can fail to start, or fail later (a lost WebGL context), and the CPU still works then.
export type Delegate = 'GPU' | 'CPU';
type Landmarker<R> = { detectForVideo(image: ImageBitmap, time: number): R; close(): void };

export function createDetector<R>(open: (delegate: Delegate) => Promise<Landmarker<R>>) {
  let delegate: Delegate = 'GPU', current: Landmarker<R> | undefined;
  const toCPU = async (why: unknown) => {
    console.warn('Hand detection on the GPU failed; using the CPU.', why);
    try { current?.close(); } catch { /* already broken */ }
    current = undefined; // closed: never use it again, even if the CPU will not open
    delegate = 'CPU';
    current = await open('CPU');
  };
  return {
    async start(): Promise<Delegate> {
      try { current = await open('GPU'); } catch (e) { await toCPU(e); }
      return delegate;
    },
    async detect(image: ImageBitmap, time: number): Promise<R> {
      try { return current!.detectForVideo(image, time); } catch (e) {
        if (delegate === 'CPU') throw e;
        await toCPU(e);
        return current!.detectForVideo(image, time);
      }
    },
    delegate: () => delegate,
  };
}
