import { LM, type BodyPose } from '../pose/types';
import { ramp } from './measure';
import type { MotionConfig } from './types';

/** O que as Poses do bosque leem além dos braços. De 0 a 1, no quadro atual: sem tempo, sem certo ou errado. */
export interface Stance {
  /** Um pé no alto, qualquer um dos dois. */
  footUp: number;
  legsWide: number;
  /** Mãos juntas acima dos ombros. */
  handsTogether: number;
}

export function measureStance(pose: BodyPose, aspect: number, cfg: MotionConfig): Stance {
  const r = cfg.stance;
  const at = (i: number) => pose.image[i]!;
  const seen = (...ids: number[]) => ids.every((i) => at(i).visibility >= cfg.minVisibility && at(i).y <= 1.02);
  const mid = (a: number, b: number) => ({ x: ((at(a).x + at(b).x) / 2) * aspect, y: (at(a).y + at(b).y) / 2 });
  const shoulder = mid(LM.leftShoulder, LM.rightShoulder);
  const hip = mid(LM.leftHip, LM.rightHip);
  const torso = Math.max(0.01, Math.hypot(shoulder.x - hip.x, shoulder.y - hip.y));
  const across = (a: number, b: number) => (Math.abs(at(a).x - at(b).x) * aspect) / torso;
  const uneven = (a: number, b: number) => Math.abs(at(a).y - at(b).y) / torso;

  const ankles = seen(LM.leftAnkle, LM.rightAnkle);
  const knees = seen(LM.leftKnee, LM.rightKnee);
  // Sem ver os pés, os joelhos respondem.
  const footUp = Math.max(
    ankles ? ramp(uneven(LM.leftAnkle, LM.rightAnkle), r.footUp) : 0,
    knees ? ramp(uneven(LM.leftKnee, LM.rightKnee), r.kneeUp) : 0,
  );
  const legsWide = ankles ? ramp(across(LM.leftAnkle, LM.rightAnkle), r.anklesApart)
    : knees ? ramp(across(LM.leftKnee, LM.rightKnee), r.kneesApart) : 0;

  let handsTogether = 0;
  if (seen(LM.leftWrist, LM.rightWrist)) {
    const lower = Math.max(at(LM.leftWrist).y, at(LM.rightWrist).y);
    handsTogether = ramp((shoulder.y - lower) / torso, r.handsHigh)
      * (1 - ramp(Math.hypot(across(LM.leftWrist, LM.rightWrist), uneven(LM.leftWrist, LM.rightWrist)), r.handsApart));
  }
  return { footUp, legsWide, handsTogether };
}
