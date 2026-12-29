import type { BodyPose } from '../pose/types';
import { snapshotBody, type BodySnapshot } from './measure';
import type { Baseline, MotionConfig } from './types';

export type CalibrationHint =
  | 'SEM_NINGUEM' | 'CHEGUE_PARA_TRAS' | 'CHEGUE_MAIS_PERTO' | 'VENHA_PARA_O_MEIO' | 'FIQUE_PARADINHO' | 'MUITO_BEM';

export interface CalibrationUpdate {
  hint: CalibrationHint;
  progress: number;
  baseline: Baseline | null;
  /** Verdadeiro quando foi aceita sem ver o corpo inteiro. */
  partial: boolean;
}

const median = (values: number[]) => {
  const s = [...values].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)] ?? 0;
};

/**
 * Aprende como a criança é parada. O ideal é ela quietinha por um instante. Se ela não para, o meio
 * das posições vistas também serve: todo tempo com o corpo à vista conta, para nunca prender a criança aqui.
 */
export class Calibrator {
  private samples: BodySnapshot[] = [];
  private held = 0;
  private startedAt: number | null = null;
  private lastAt: number | null = null;
  private trail: { at: number; x: number; y: number }[] = [];
  /** Corpo bem enquadrado, parado ou não. */
  private readonly framed: { ms: number; samples: BodySnapshot[] } = { ms: 0, samples: [] };
  /** Qualquer corpo à vista, mesmo cortado ou fora do meio. */
  private readonly seen: { ms: number; samples: BodySnapshot[] } = { ms: 0, samples: [] };

  constructor(private readonly cfg: MotionConfig) {}

  update(pose: BodyPose | null, aspect: number, at: number): CalibrationUpdate {
    this.startedAt ??= at;
    const c = this.cfg.calibration;
    const relaxed = at - this.startedAt >= c.partialAfterMs;
    const body = pose && snapshotBody(pose, aspect, this.cfg.minVisibility);
    const dt = this.lastAt === null ? 0 : Math.min(200, at - this.lastAt);
    this.lastAt = at;
    const hint = this.hintFor(body, aspect, at, relaxed);
    const framed = hint === 'MUITO_BEM' || hint === 'FIQUE_PARADINHO';
    for (const [group, counts] of [[this.framed, framed], [this.seen, hint !== 'SEM_NINGUEM']] as const) {
      if (!counts) continue;
      group.ms += dt;
      group.samples.push(body!);
    }

    if (hint !== 'MUITO_BEM') {
      // Um tropeço não apaga tudo: recua aos poucos.
      this.held = Math.max(0, this.held - dt * 0.5);
      if (this.held === 0) this.samples = [];
    } else {
      this.samples.push(body!);
      this.held += dt;
    }

    const ways = [
      { part: this.held / c.holdMs, samples: this.samples },
      { part: this.framed.ms / c.movingMs, samples: this.framed.samples },
      { part: this.seen.ms / c.partialAfterMs, samples: this.seen.samples },
    ];
    const done = ways.find((w) => w.part >= 1 && w.samples.length >= 5);
    if (!done) return { hint, progress: Math.min(1, Math.max(...ways.map((w) => w.part))), baseline: null, partial: false };
    const { samples } = done;
    const legs = samples.filter((s) => s.legsVisible);
    const legsVisible = legs.length > samples.length / 2;
    return {
      hint,
      progress: 1,
      partial: !legsVisible,
      baseline: {
        centerX: median(samples.map((s) => s.centerX)),
        shoulderY: median(samples.map((s) => s.shoulderY)),
        torso: median(samples.map((s) => s.torso)),
        legRatio: legsVisible ? median(legs.map((s) => s.legRatio)) : 1.3,
        legsVisible,
      },
    };
  }

  private hintFor(b: BodySnapshot | null, aspect: number, at: number, relaxed: boolean): CalibrationHint {
    const c = this.cfg.calibration;
    if (!b || b.coreVisibility < this.cfg.presence.minCoreVisibility) return 'SEM_NINGUEM';
    this.trail = this.trail.filter((p) => at - p.at <= c.speedWindowMs);
    // Compara com a posição de um instante atrás: entre dois quadros seguidos, o tremor da leitura parece corrida.
    const prev = this.trail[0];
    this.trail.push({ at, x: b.centerX, y: b.shoulderY });
    if (!relaxed) {
      if (!b.legsVisible || b.noseY < c.headroom) return 'CHEGUE_PARA_TRAS';
      if (b.ankleY - b.noseY < c.minHeight) return 'CHEGUE_MAIS_PERTO';
    }
    const x = b.centerX / aspect;
    if (!relaxed && (x < c.centerRange[0] || x > c.centerRange[1])) return 'VENHA_PARA_O_MEIO';
    const dt = prev ? (at - prev.at) / 1000 : 0;
    const speed = prev && dt > 0 ? Math.hypot(b.centerX - prev.x, b.shoulderY - prev.y) / b.torso / dt : 0;
    if (speed > c.maxSpeed * (relaxed ? 3 : 1)) return 'FIQUE_PARADINHO';
    return 'MUITO_BEM';
  }
}
