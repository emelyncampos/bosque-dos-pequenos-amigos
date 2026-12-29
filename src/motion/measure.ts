import { LM, type BodyPose, type Landmark } from '../pose/types';
import { emptyProgress, type Baseline, type MotionConfig, type MotionProgress, type Ramp } from './types';

export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
/** 0 no início da rampa, 1 no fim. */
export const ramp = (v: number, [from, to]: Ramp) => clamp((v - from) / (to - from));
const dist3 = (a: Landmark, b: Landmark) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** Medidas do corpo na imagem. Tudo em alturas de imagem, para x e y terem a mesma escala. */
export interface BodySnapshot {
  coreVisibility: number;
  centerX: number;
  shoulderY: number;
  shoulderX: number;
  hipX: number;
  hipY: number;
  torso: number;
  legsVisible: boolean;
  legRatio: number;
  noseY: number;
  ankleY: number;
}

export function snapshotBody(pose: BodyPose, aspect: number, minVisibility: number): BodySnapshot {
  const p = pose.image;
  const at = (i: number) => p[i]!;
  const core = [LM.leftShoulder, LM.rightShoulder, LM.leftHip, LM.rightHip].map(at);
  const midX = (a: number, b: number) => ((at(a).x + at(b).x) / 2) * aspect;
  const midY = (a: number, b: number) => (at(a).y + at(b).y) / 2;
  const shoulderX = midX(LM.leftShoulder, LM.rightShoulder);
  const shoulderY = midY(LM.leftShoulder, LM.rightShoulder);
  const hipX = midX(LM.leftHip, LM.rightHip);
  const hipY = midY(LM.leftHip, LM.rightHip);
  const torso = Math.max(0.01, Math.hypot(shoulderX - hipX, shoulderY - hipY));
  const ankles = [at(LM.leftAnkle), at(LM.rightAnkle)].filter((a) => a.visibility >= minVisibility && a.y <= 1.02);
  const legsVisible = ankles.length > 0;
  const ankleY = legsVisible ? ankles.reduce((s, a) => s + a.y, 0) / ankles.length : hipY;
  const inside = core.every((c) => c.x > -0.05 && c.x < 1.05 && c.y > -0.1 && c.y < 1.1);
  return {
    coreVisibility: inside ? core.reduce((s, c) => s + c.visibility, 0) / 4 : 0,
    centerX: (shoulderX + hipX) / 2,
    shoulderX, shoulderY, hipX, hipY, torso, legsVisible,
    legRatio: (ankleY - hipY) / torso,
    noseY: at(LM.nose).y,
    ankleY,
  };
}

interface ArmMeasure {
  raised: number;
  open: number;
  forward: number;
}

function measureArm(pose: BodyPose, side: 'left' | 'right', aspect: number, scale: number, cfg: MotionConfig): ArmMeasure {
  const ids = side === 'left'
    ? { s: LM.leftShoulder, o: LM.rightShoulder, e: LM.leftElbow, w: LM.leftWrist }
    : { s: LM.rightShoulder, o: LM.leftShoulder, e: LM.rightElbow, w: LM.rightWrist };
  const s = pose.image[ids.s]!;
  const e = pose.image[ids.e]!;
  const w = pose.image[ids.w]!;
  const r = cfg.ramps;

  const elbowUp = e.visibility >= cfg.minVisibility ? ramp((s.y - e.y) / scale, r.raiseElbow) : 0;
  // Mãos podem sair por cima da imagem: nesse caso o cotovelo responde por elas.
  if (w.visibility < cfg.minVisibility) return { raised: elbowUp, open: 0, forward: 0 };

  const height = (s.y - w.y) / scale;
  const outward = Math.sign(s.x - pose.image[ids.o]!.x) || 1;
  const lateral = ((w.x - s.x) * aspect * outward) / scale;

  const ws = pose.world[ids.s]!;
  const we = pose.world[ids.e]!;
  const ww = pose.world[ids.w]!;
  const armLength = Math.max(0.01, dist3(ws, we) + dist3(we, ww));
  const reach = (ws.z - ww.z) / armLength;
  const straight = dist3(ws, ww) / armLength;

  return {
    raised: Math.max(ramp(height, r.raiseWrist), elbowUp),
    open: ramp(lateral, r.openLateral) * (1 - ramp(Math.abs(height), r.openHeight)),
    forward:
      ramp(reach, r.forwardReach) *
      ramp(straight, r.forwardStraight) *
      (1 - ramp(Math.abs(height), r.forwardHeight)) *
      (1 - ramp(Math.abs(lateral), r.forwardLateral)),
  };
}

/** Transforma um corpo em progresso de 0 a 1 para cada movimento, sempre em relação à própria criança. */
export function measureMotion(
  pose: BodyPose,
  aspect: number,
  baseline: Baseline,
  cfg: MotionConfig,
  assistLevel = 0,
): MotionProgress {
  const b = snapshotBody(pose, aspect, cfg.minVisibility);
  const r = cfg.ramps;
  const scale = clamp(b.torso, baseline.torso * 0.75, baseline.torso * 1.3);
  const left = measureArm(pose, 'left', aspect, scale, cfg);
  const right = measureArm(pose, 'right', aspect, scale, cfg);
  const oneArm = assistLevel >= cfg.assist.oneArmFromLevel;
  const both = (k: keyof ArmMeasure) => {
    const hi = Math.max(left[k], right[k]);
    const lo = Math.min(left[k], right[k]);
    return oneArm ? hi : lo * cfg.bothArmsWeight + hi * (1 - cfg.bothArmsWeight);
  };

  const legs = baseline.legsVisible && b.legsVisible
    ? ramp(1 - (b.legRatio * b.torso) / scale / baseline.legRatio, r.crouchLegs)
    : 0;
  const drop = ramp((b.shoulderY - baseline.shoulderY) / baseline.torso, r.crouchDrop);

  // Positivo = direita da criança (esquerda na imagem crua da câmera).
  const offset = (baseline.centerX - b.centerX) / scale;
  const tilt = (b.hipX - b.shoulderX) / scale;
  const side = (sign: 1 | -1) => Math.max(ramp(offset * sign, r.leanOffset), ramp(tilt * sign, r.leanTilt));

  return {
    ...emptyProgress(),
    ARMS_RAISED: both('raised'),
    ARMS_OPEN: both('open'),
    ARMS_EXTENDED: both('forward'),
    BODY_CROUCHED: Math.max(legs, drop),
    LEAN_RIGHT: side(1),
    LEAN_LEFT: side(-1),
  };
}
