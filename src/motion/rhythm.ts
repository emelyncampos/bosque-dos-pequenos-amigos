import { LM, type BodyPose } from '../pose/types';
import { ramp, type BodySnapshot } from './measure';
import type { Baseline, MotionConfig, MotionProgress } from './types';

const FEET = [LM.leftAnkle, LM.rightAnkle] as const;
const DANCERS = [LM.nose, LM.leftWrist, LM.rightWrist, LM.leftHip, LM.rightHip, LM.leftKnee, LM.rightKnee] as const;

/**
 * Pular, andar e dançar não são poses: só aparecem comparando o corpo com ele mesmo um instante antes.
 * Pular é ombros e quadril subirem juntos. Andar é um pé sair do chão ou o corpo mudar de lugar.
 */
export class RhythmMeter {
  private ground: { shoulder: number; hip: number; x: number } | null = null;
  private smooth: { x: number; y: number }[] | null = null;
  private energy = 0;

  constructor(private readonly cfg: MotionConfig) {}

  reset() {
    this.ground = null;
    this.smooth = null;
    this.energy = 0;
  }

  measure(pose: BodyPose, b: BodySnapshot, base: Baseline, aspect: number, dt: number, assist: number, raised: number): Pick<MotionProgress, 'JUMP' | 'STEP' | 'DANCE'> {
    const { rhythm, ramps, minVisibility } = this.cfg;
    const scale = base.torso;
    const g = (this.ground ??= { shoulder: b.shoulderY, hip: b.hipY, x: b.centerX });
    const rise = Math.min(g.shoulder - b.shoulderY, g.hip - b.hipY) / scale;
    const travel = Math.abs(b.centerX - g.x) / scale;

    // O chão acompanha a criança: rápido quando ela dobra os joelhos, devagar quando sobe.
    const follow = (from: number, to: number, floor: number) => {
      const k = 1 - Math.exp(-dt / (to > from ? rhythm.groundDownMs : rhythm.groundUpMs));
      return Math.min(from + (to - from) * k, floor);
    };
    // Levantar de um agachamento não é pulo: o chão não desce mais que um dobrar de joelhos.
    g.shoulder = follow(g.shoulder, b.shoulderY, base.shoulderY + rhythm.maxSquat * scale);
    g.hip = follow(g.hip, b.hipY, base.shoulderY + (1 + rhythm.maxSquat) * scale);
    g.x += (b.centerX - g.x) * (1 - Math.exp(-dt / rhythm.travelMs));

    const [l, r] = FEET.map((i) => pose.image[i]!) as [BodyPose['image'][number], BodyPose['image'][number]];
    const seen = l.visibility >= minVisibility && r.visibility >= minVisibility && Math.max(l.y, r.y) <= 1.02;
    const lift = seen ? ramp(Math.abs(l.y - r.y) / scale, ramps.stepLift) : 0;

    const jump = ramp(rise, ramps.jumpRise);
    return {
      // Com ajuda, vale ficar na ponta do pé com os braços para cima.
      JUMP: assist >= this.cfg.assist.tiptoeFromLevel ? Math.max(jump, raised) : jump,
      STEP: Math.max(lift, ramp(travel, ramps.stepTravel)),
      DANCE: this.dance(pose, aspect, scale, dt),
    };
  }

  /** Quanto o corpo todo está se mexendo, sem importar o gesto. */
  private dance(pose: BodyPose, aspect: number, scale: number, dt: number): number {
    const now = DANCERS.map((i) => ({ x: pose.image[i]!.x * aspect, y: pose.image[i]!.y }));
    if (!this.smooth || dt <= 0 || dt > this.cfg.maxFrameGapMs) {
      this.smooth = now;
      return ramp(this.energy, this.cfg.ramps.danceEnergy);
    }
    const k = 1 - Math.exp(-dt / this.cfg.rhythm.smoothMs);
    let path = 0;
    this.smooth = this.smooth.map((p, i) => {
      const next = { x: p.x + (now[i]!.x - p.x) * k, y: p.y + (now[i]!.y - p.y) * k };
      path += Math.hypot(next.x - p.x, next.y - p.y);
      return next;
    });
    const speed = (path / DANCERS.length / scale / dt) * 1000;
    this.energy += (speed - this.energy) * (1 - Math.exp(-dt / this.cfg.rhythm.energyMs));
    return ramp(this.energy, this.cfg.ramps.danceEnergy);
  }
}
