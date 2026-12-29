export const MOTION_TYPES = [
  'ARMS_RAISED',
  'BODY_CROUCHED',
  'LEAN_LEFT',
  'LEAN_RIGHT',
  'ARMS_EXTENDED',
  'ARMS_OPEN',
  // Novos sempre no fim: a ordem é a da mensagem que o aparelho da câmera manda para a TV.
  'JUMP',
  'STEP',
  'DANCE',
] as const;

/** Vocabulário entre o corpo e a história. A história só conhece estes nomes, nunca coordenadas. */
export type MotionType = (typeof MOTION_TYPES)[number];

export interface MotionEvent {
  type: MotionType;
  phase: 'start' | 'end';
  at: number;
  /** 0 a 1: quanto do movimento completo foi feito. */
  confidence: number;
  /** Nível de ajuda em vigor quando o movimento foi aceito. */
  assist: number;
}

export type MotionProgress = Record<MotionType, number>;

export interface DetectorConfig {
  /** Progresso para aceitar o movimento. */
  enter: number;
  /** Progresso abaixo do qual o movimento terminou. Menor que `enter`, para não piscar. */
  exit: number;
  confirmMs: number;
  releaseMs: number;
  cooldownMs: number;
  /** Falha curta de leitura tolerada durante a confirmação. */
  graceMs: number;
  /** Leituras mínimas para confirmar. Sem valor, vale `minConfirmFrames`. */
  minFrames?: number;
}

export type Ramp = [number, number];

export interface MotionConfig {
  movements: Record<MotionType, DetectorConfig>;
  /** Leituras das Poses do bosque, em troncos. */
  stance: Record<'footUp' | 'kneeUp' | 'anklesApart' | 'kneesApart' | 'handsHigh' | 'handsApart', Ramp>;
  ramps: Record<
    | 'raiseWrist' | 'raiseElbow' | 'openLateral' | 'openHeight' | 'forwardReach' | 'forwardStraight'
    | 'forwardHeight' | 'forwardLateral' | 'crouchLegs' | 'crouchDrop' | 'leanOffset' | 'leanTilt'
    | 'jumpRise' | 'stepLift' | 'stepTravel' | 'danceEnergy',
    Ramp
  >;
  bothArmsWeight: number;
  expectedBias: number;
  minVisibility: number;
  minConfirmFrames: number;
  maxFrameGapMs: number;
  assist: { factors: number[]; oneArmFromLevel: number; tiptoeFromLevel: number };
  /** Movimentos que só existem no tempo: pular, andar e dançar. */
  rhythm: { groundUpMs: number; groundDownMs: number; maxSquat: number; travelMs: number; smoothMs: number; energyMs: number };
  /** Teclas no chão. Divisas em troncos da criança, a partir do lugar da calibração. */
  zones: {
    /** Ombros fora do prumo do quadril, em troncos, para valer como inclinar. */
    leanOn: number;
    /** Parte disso abaixo da qual ela voltou a ficar reta. */
    leanOff: number;
    /** Tempo inclinada para valer. */
    arriveMs: number;
    /** Continuar inclinada leva mais uma tecla a cada tanto. */
    leanRepeatMs: number;
    /** Passo para o lado, em troncos, que vale como inclinar. */
    sideStep: number;
    walkedMs: number;
    crookedMs: number;
    /** Em quanto tempo o corpo reto de referência acompanha a criança. */
    restMs: number;
    minFootVisibility: number;
    /** Quanto um pé ou joelho sobe a mais que o outro, em troncos. */
    liftOn: number;
    liftOff: number;
    minUpFrames: number;
    groundUpMs: number;
    groundDownMs: number;
    stepCooldownMs: number;
    /** Parte da rampa do pulo que já vale como batida. */
    jumpOn: number;
    /** Altura da mão acima do ombro, em troncos. */
    handOn: number;
    handOff: number;
    hitCooldownMs: number;
  };
  presence: { minCoreVisibility: number; lostAfterMs: number; backAfterMs: number };
  neutral: { maxProgress: number; adaptMs: number; stuckSideMs: number };
  calibration: {
    holdMs: number;
    partialAfterMs: number;
    /** Tempo de corpo bem enquadrado, mas em movimento, que basta para aprender a posição. */
    movingMs: number;
    speedWindowMs: number;
    minHeight: number;
    headroom: number;
    centerRange: Ramp;
    maxSpeed: number;
  };
  practice: { levelMs: number[]; celebrateMs: number };
}

/** Como a criança é quando está parada. Medido na calibração e usado só na memória. */
export interface Baseline {
  /** Centro do corpo, em alturas de imagem. */
  centerX: number;
  shoulderY: number;
  torso: number;
  /** Comprimento das pernas dividido pelo tronco. */
  legRatio: number;
  legsVisible: boolean;
}

export const emptyProgress = (): MotionProgress => ({
  ARMS_RAISED: 0, BODY_CROUCHED: 0, LEAN_LEFT: 0, LEAN_RIGHT: 0, ARMS_EXTENDED: 0, ARMS_OPEN: 0,
  JUMP: 0, STEP: 0, DANCE: 0,
});
