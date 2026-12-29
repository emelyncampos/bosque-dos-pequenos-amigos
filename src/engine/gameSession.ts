import type { CameraProblem } from '../camera/camera';
import type { CalibrationHint } from '../motion/calibration';
import type { Tracking } from '../motion/interpreter';
import type { Beat, Place, Side, ZoneCount } from '../motion/zones';
import type { Stance } from '../motion/stance';
import type { MotionEvent, MotionProgress, MotionType } from '../motion/types';
import type { BodyPose } from '../pose/types';
import type { Settings } from '../storage/settings';

export type SessionPhase = 'desligada' | 'abrindo' | 'carregando' | 'calibrando' | 'jogando' | 'erro';
export type SessionProblem = CameraProblem | 'CAMERA_DESCONECTADA' | 'MOTOR_FALHOU' | 'SEM_LIGACAO' | 'CAMERA_ESCONDIDA' | 'CAMERA_ANTIGA';

export interface SessionSnapshot {
  phase: SessionPhase;
  problem: SessionProblem | null;
  problemDetail: string;
  hint: CalibrationHint;
  calibration: number;
  partialCalibration: boolean;
  tracking: Tracking;
  people: number;
  source: string;
  video: string;
  fps: number;
  inferenceMs: number;
  brightness: number | null;
}

export interface LiveFrame {
  body: BodyPose | null;
  others: BodyPose[];
  progress: MotionProgress;
  aspect: number;
  /** Onde a criança está sobre as teclas do chão. Só existe com `setZones` ligado. */
  place?: Place | null;
  /** Pé no alto, pernas abertas e mãos juntas. Nulo sem ninguém à vista. */
  stance?: Stance | null;
}

export const INITIAL: SessionSnapshot = {
  phase: 'desligada', problem: null, problemDetail: '', hint: 'SEM_NINGUEM', calibration: 0, partialCalibration: false,
  tracking: 'ok', people: 0, source: '', video: '', fps: 0, inferenceMs: 0, brightness: null,
};

/** O que as telas usam. A câmera pode estar neste aparelho (BodySession) ou em outro (RemoteSession). */
export interface GameSession {
  /** Imagem ao vivo. Nula quando a câmera está em outro aparelho: a imagem nunca sai de lá. */
  readonly video: HTMLVideoElement | null;
  readonly getSnapshot: () => SessionSnapshot;
  readonly subscribe: (fn: () => void) => () => void;
  readonly onMotion: (fn: (e: MotionEvent) => void) => () => void;
  /** A criança chegou a uma tecla do chão, ou pisou ou pulou nela. Da esquerda para a direita, a partir de 0. */
  readonly onZone: (fn: (zone: number) => void) => () => void;
  /** Uma batida com o pé, com um pulo ou com a mão, em qualquer lugar. */
  readonly onBeat: (fn: (beat: Beat) => void) => () => void;
  /** Inclinou para um lado: -1 para a esquerda dela, 1 para a direita. */
  readonly onLean: (fn: (side: Side) => void) => () => void;
  readonly onFrame: (fn: (f: LiveFrame) => void) => () => void;
  start(settings: Settings, options?: { recalibrate?: boolean }): Promise<void>;
  stop(): void;
  expect(type: MotionType | null): void;
  setAssist(level: number): void;
  /** Quantas teclas há no chão. Zero desliga o lugar; as batidas continuam. */
  setZones(count: ZoneCount): void;
}
