/** Um ponto do corpo. Na imagem: x e y de 0 a 1. No mundo: metros, com origem no quadril. */
export interface Landmark {
  x: number;
  y: number;
  z: number;
  visibility: number;
}

/** Um corpo detectado, com os 33 pontos do MediaPipe Pose. */
export interface BodyPose {
  image: Landmark[];
  world: Landmark[];
}

export interface PoseFrame {
  /** Milissegundos, sempre crescente. */
  at: number;
  /** Largura dividida pela altura da imagem. */
  aspect: number;
  bodies: BodyPose[];
  /** Tempo gasto no reconhecimento deste quadro. */
  inferenceMs: number;
}

/** Qualquer origem de corpo: câmera com MediaPipe ou simulador. O jogo não sabe a diferença. */
export interface PoseSource {
  start(onFrame: (frame: PoseFrame) => void): Promise<void>;
  stop(): void;
  setMaxBodies?(count: number): void;
  readonly info: { kind: 'camera' | 'simulador'; delegate?: string };
}

/** Índices usados. "left" é a esquerda da própria criança. */
export const LM = {
  nose: 0,
  leftShoulder: 11,
  rightShoulder: 12,
  leftElbow: 13,
  rightElbow: 14,
  leftWrist: 15,
  rightWrist: 16,
  leftHip: 23,
  rightHip: 24,
  leftKnee: 25,
  rightKnee: 26,
  leftAnkle: 27,
  rightAnkle: 28,
} as const;

export const BONES: readonly (readonly [number, number])[] = [
  [11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24],
  [23, 24], [23, 25], [25, 27], [24, 26], [26, 28],
];
