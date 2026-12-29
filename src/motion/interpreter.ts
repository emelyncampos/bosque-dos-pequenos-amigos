import type { BodyPose } from '../pose/types';
import { MovementDetector } from './detector';
import { measureMotion, snapshotBody, type BodySnapshot } from './measure';
import { RhythmMeter } from './rhythm';
import {
  MOTION_TYPES, emptyProgress,
  type Baseline, type MotionConfig, type MotionEvent, type MotionProgress, type MotionType,
} from './types';

export type Tracking = 'ok' | 'perdida';

export interface MotionUpdate {
  progress: MotionProgress;
  events: MotionEvent[];
  tracking: Tracking;
  trackingChanged: boolean;
}

const ARM_MOVES: readonly MotionType[] = ['ARMS_RAISED', 'ARMS_OPEN', 'ARMS_EXTENDED'];

/** Camada entre a câmera e a história: recebe corpos, devolve eventos com significado. */
export class MotionInterpreter {
  private readonly detectors: Record<MotionType, MovementDetector>;
  private baseline: Baseline;
  private tracking: Tracking = 'ok';
  private lastSeen: number | null = null;
  private backSince: number | null = null;
  private lastAt: number | null = null;
  private sideSince: number | null = null;
  private expected: MotionType | null = null;
  private assistLevel = 0;
  private progress = emptyProgress();
  private readonly rhythm: RhythmMeter;

  constructor(private readonly cfg: MotionConfig, baseline: Baseline) {
    this.baseline = { ...baseline };
    this.rhythm = new RhythmMeter(cfg);
    this.detectors = Object.fromEntries(
      MOTION_TYPES.map((t) => [t, new MovementDetector(cfg.movements[t], cfg.movements[t].minFrames ?? cfg.minConfirmFrames, cfg.maxFrameGapMs)]),
    ) as Record<MotionType, MovementDetector>;
  }

  get currentBaseline(): Readonly<Baseline> {
    return this.baseline;
  }

  /** O que a história espera agora. Só desempata braços parecidos; nada é inventado. */
  expect(type: MotionType | null) {
    this.expected = type;
    if (type) this.detectors[type].rearm();
  }

  setAssist(level: number) {
    this.assistLevel = Math.max(0, Math.min(level, this.cfg.assist.factors.length - 1));
  }

  update(pose: BodyPose | null, aspect: number, at: number): MotionUpdate {
    const dt = this.lastAt === null ? 0 : at - this.lastAt;
    this.lastAt = at;
    const body = pose && snapshotBody(pose, aspect, this.cfg.minVisibility);
    const visible = !!body && body.coreVisibility >= this.cfg.presence.minCoreVisibility;
    const trackingChanged = this.updatePresence(visible, at);

    // Sem corpo confiável, tudo congela: nem começa, nem termina, nem avança a história.
    if (!visible || this.tracking === 'perdida') {
      this.rhythm.reset();
      return { progress: this.progress, events: [], tracking: this.tracking, trackingChanged };
    }

    const pose1 = measureMotion(pose!, aspect, this.baseline, this.cfg, this.assistLevel);
    const progress = {
      ...this.resolveArms(pose1),
      ...this.rhythm.measure(pose!, body!, this.baseline, aspect, dt, this.assistLevel, pose1.ARMS_RAISED),
    };
    this.progress = progress;
    const factor = this.cfg.assist.factors[this.assistLevel] ?? 1;
    const events: MotionEvent[] = [];
    for (const type of MOTION_TYPES) {
      const phase = this.detectors[type].update(progress[type], at, factor);
      if (phase) events.push({ type, phase, at, confidence: progress[type], assist: this.assistLevel });
    }
    this.adaptBaseline(body!, progress, dt, at);
    return { progress, events, tracking: this.tracking, trackingChanged };
  }

  private updatePresence(visible: boolean, at: number): boolean {
    this.lastSeen ??= at;
    if (visible) {
      this.lastSeen = at;
      if (this.tracking === 'ok') return false;
      this.backSince ??= at;
      if (at - this.backSince < this.cfg.presence.backAfterMs) return false;
      this.tracking = 'ok';
      this.backSince = null;
      return true;
    }
    this.backSince = null;
    if (this.tracking === 'ok' && at - this.lastSeen >= this.cfg.presence.lostAfterMs) {
      this.tracking = 'perdida';
      this.progress = emptyProgress();
      for (const t of MOTION_TYPES) this.detectors[t].rearm();
      return true;
    }
    return false;
  }

  /** Os braços só podem fazer uma coisa por vez: vence o movimento mais claro. */
  private resolveArms(p: MotionProgress): MotionProgress {
    const score = (t: MotionType) => p[t] + (t === this.expected && p[t] > 0 ? this.cfg.expectedBias : 0);
    const winner = ARM_MOVES.reduce((a, b) => (score(b) > score(a) ? b : a));
    const out = { ...p };
    for (const t of ARM_MOVES) if (t !== winner) out[t] = Math.min(p[t], this.cfg.neutral.maxProgress);
    return out;
  }

  /** Crianças andam pela sala. Em repouso, a referência acompanha devagar a nova posição. */
  private adaptBaseline(b: BodySnapshot, p: MotionProgress, dt: number, at: number) {
    const { maxProgress, adaptMs, stuckSideMs } = this.cfg.neutral;
    const calm = (t: MotionType) => p[t] < maxProgress;
    const k = 1 - Math.exp(-Math.max(0, dt) / adaptMs);
    const base = this.baseline;
    const sideCalm = calm('LEAN_LEFT') && calm('LEAN_RIGHT');

    if (sideCalm) this.sideSince = null;
    else this.sideSince ??= at;
    // Parada muito tempo do mesmo lado: ali passou a ser o novo centro.
    const movedForGood = this.sideSince !== null && at - this.sideSince > stuckSideMs;
    if (sideCalm || movedForGood) base.centerX += (b.centerX - base.centerX) * (movedForGood ? Math.min(1, k * 4) : k);

    if (calm('BODY_CROUCHED')) {
      base.shoulderY += (b.shoulderY - base.shoulderY) * k;
      base.torso += (b.torso - base.torso) * k;
      if (b.legsVisible) {
        base.legRatio = base.legsVisible ? base.legRatio + (b.legRatio - base.legRatio) * k : b.legRatio;
        base.legsVisible = true;
      }
    }
  }
}
