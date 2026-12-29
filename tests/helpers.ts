import { motionConfig } from '../src/motion/config';
import { Calibrator } from '../src/motion/calibration';
import { MotionInterpreter } from '../src/motion/interpreter';
import type { Baseline, MotionEvent, MotionType } from '../src/motion/types';
import { syntheticPose, type BodyParams, type ViewParams } from '../src/pose/syntheticBody';
import type { BodyPose } from '../src/pose/types';

export const ASPECT = 16 / 9;
export const STEP = 33;

export const POSES: Record<MotionType, Partial<BodyParams>> = {
  ARMS_RAISED: { raise: 1 },
  BODY_CROUCHED: { crouch: 1 },
  LEAN_LEFT: { side: -1 },
  LEAN_RIGHT: { side: 1 },
  ARMS_EXTENDED: { forward: 1 },
  ARMS_OPEN: { open: 1 },
  JUMP: { lift: 1 },
  STEP: { step: 1 },
  DANCE: {},
};

export function calibrate(view: Partial<ViewParams> = {}): Baseline {
  const c = new Calibrator(motionConfig);
  for (let t = 0; t < 20000; t += STEP) {
    const r = c.update(syntheticPose({}, view), ASPECT, t);
    if (r.baseline) return r.baseline;
  }
  throw new Error('não calibrou');
}

/** Gerador simples e repetível de ruído, para o teste dar sempre o mesmo resultado. */
export function noise(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return (s / 4294967296 - 0.5) * 2;
  };
}

export function jitter(pose: BodyPose, rnd: () => number, image = 0.006, world = 0.03): BodyPose {
  return {
    image: pose.image.map((p) => ({ ...p, x: p.x + rnd() * image, y: p.y + rnd() * image })),
    world: pose.world.map((p) => ({ ...p, x: p.x + rnd() * world, y: p.y + rnd() * world, z: p.z + rnd() * world })),
  };
}

export class Player {
  t = 0;
  events: MotionEvent[] = [];
  tracking = 'ok';
  interp: MotionInterpreter;
  private current: BodyParams = { raise: 0, open: 0, forward: 0, crouch: 0, side: 0, lift: 0, step: 0 };

  constructor(public view: Partial<ViewParams> = {}, private readonly filter: (p: BodyPose) => BodyPose = (p) => p) {
    this.interp = new MotionInterpreter(motionConfig, calibrate(view));
  }

  frame(pose: BodyPose | null) {
    this.t += STEP;
    const u = this.interp.update(pose, ASPECT, this.t);
    this.events.push(...u.events);
    this.tracking = u.tracking;
    return u;
  }

  /** Vai até a pose em `easeMs` e fica nela por `holdMs`. */
  move(to: Partial<BodyParams>, holdMs = 700, easeMs = 400) {
    const from = { ...this.current };
    const target = { raise: 0, open: 0, forward: 0, crouch: 0, side: 0, lift: 0, step: 0, ...to };
    for (let e = 0; e < easeMs + holdMs; e += STEP) {
      const k = Math.min(1, e / easeMs);
      for (const key of Object.keys(target) as (keyof BodyParams)[]) {
        this.current[key] = from[key] + (target[key] - from[key]) * k;
      }
      this.frame(this.filter(syntheticPose(this.current, this.view)));
    }
    return this;
  }

  absent(ms: number) {
    for (let e = 0; e < ms; e += STEP) this.frame(null);
    return this;
  }

  /** Só as poses: mexer o corpo também conta como passo ou dança, e isso é esperado. */
  get poses() {
    return this.events.filter((e) => !['JUMP', 'STEP', 'DANCE'].includes(e.type));
  }

  get poseStarts() {
    return this.poses.filter((e) => e.phase === 'start').map((e) => e.type);
  }

  get starts() {
    return this.events.filter((e) => e.phase === 'start').map((e) => e.type);
  }
}
