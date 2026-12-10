// Landmarks are 0..1 of the frame. After the hand model they are in the mirrored view the user sees (x grows to the user's right).
export type Landmark = { x: number; y: number; z: number };
export type FingerName = 'thumb' | 'index' | 'middle' | 'ring' | 'pinky';

// A hand as MediaPipe reports it, from the unmirrored camera image. The label is MediaPipe's own.
export type RawHand = { label: 'Left' | 'Right'; score: number; landmarks: Landmark[] };

// size is the palm width (landmark 5 to 17) as a fraction of the frame; the range filter compares against it.
export type Hand = { side: 'left' | 'right'; score: number; landmarks: Landmark[]; size: number };

export type HandState = Hand & {
  fingers: Record<FingerName, 'extended' | 'curled'>;
  pinch: number; // 0 = thumb and index touching, 1 = wide open
  velocity: { x: number; y: number }; // of the wrist, frame widths per second
};

export type HandFrame = { time: number; hands: HandState[]; twoHandDistance: number | null };
