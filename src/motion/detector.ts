import type { DetectorConfig } from './types';

type State = 'idle' | 'confirming' | 'active';

/** Decide no tempo se um movimento começou ou terminou. Ruído de um quadro nunca vira ação. */
export class MovementDetector {
  private state: State = 'idle';
  private since = 0;
  private lastAbove = 0;
  private lastAt = -Infinity;
  private frames = 0;
  private below: number | null = null;
  private cooldownUntil = -Infinity;

  constructor(
    private readonly cfg: DetectorConfig,
    private readonly minFrames: number,
    private readonly maxGapMs: number,
  ) {}

  get active() {
    return this.state === 'active';
  }

  /** Volta ao repouso. Uma pose já mantida pode ser confirmada de novo. */
  rearm() {
    this.state = 'idle';
    this.below = null;
    this.cooldownUntil = -Infinity;
  }

  update(progress: number, at: number, factor = 1): 'start' | 'end' | null {
    const enter = this.cfg.enter * factor;
    const exit = this.cfg.exit * factor;
    const gap = at - this.lastAt;
    this.lastAt = at;
    if (this.state === 'confirming' && gap > this.maxGapMs) this.state = 'idle';

    if (this.state === 'idle') {
      if (progress >= enter && at >= this.cooldownUntil) {
        this.state = 'confirming';
        this.since = at;
        this.lastAbove = at;
        this.frames = 1;
      }
      return null;
    }

    if (this.state === 'confirming') {
      if (progress >= enter) {
        this.lastAbove = at;
        this.frames++;
        if (at - this.since >= this.cfg.confirmMs && this.frames >= this.minFrames) {
          this.state = 'active';
          this.below = null;
          return 'start';
        }
      } else if (at - this.lastAbove > this.cfg.graceMs) {
        this.state = 'idle';
      }
      return null;
    }

    if (progress >= exit) {
      this.below = null;
      return null;
    }
    this.below ??= at;
    if (at - this.below >= this.cfg.releaseMs) {
      this.state = 'idle';
      this.cooldownUntil = at + this.cfg.cooldownMs;
      return 'end';
    }
    return null;
  }
}
