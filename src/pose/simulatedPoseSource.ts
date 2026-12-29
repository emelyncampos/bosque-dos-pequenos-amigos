import { REST, syntheticPose, type BodyParams } from './syntheticBody';
import type { PoseFrame, PoseSource } from './types';

const KEYS: Record<string, Partial<BodyParams>> = {
  '1': { raise: 1 },
  '2': { crouch: 1 },
  '3': { side: -1 },
  '4': { side: 1 },
  '5': { forward: 1 },
  '6': { open: 1 },
  '7': { lift: 1 },
  '8': { step: 1 },
};

/** Corpo comandado pelo teclado (1 a 8; 0 faz a criança sumir). Para desenvolver e testar sem câmera. */
export class SimulatedPoseSource implements PoseSource {
  readonly info = { kind: 'simulador' as const, delegate: 'teclado' };
  private readonly held = new Set<string>();
  private params: BodyParams = { ...REST };
  private timer: ReturnType<typeof setInterval> | null = null;

  async start(onFrame: (frame: PoseFrame) => void) {
    window.addEventListener('keydown', this.down);
    window.addEventListener('keyup', this.up);
    this.timer ??= setInterval(() => {
      const target: BodyParams = { ...REST };
      for (const k of this.held) Object.assign(target, KEYS[k]);
      for (const k of Object.keys(target) as (keyof BodyParams)[]) this.params[k] += (target[k] - this.params[k]) * 0.25;
      onFrame({
        at: performance.now(),
        aspect: 16 / 9,
        bodies: this.held.has('0') ? [] : [syntheticPose(this.params)],
        inferenceMs: 0,
      });
    }, 33);
  }

  stop() {
    window.removeEventListener('keydown', this.down);
    window.removeEventListener('keyup', this.up);
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.held.clear();
  }

  private readonly down = (e: KeyboardEvent) => void (/^[0-8]$/.test(e.key) && this.held.add(e.key));
  private readonly up = (e: KeyboardEvent) => void this.held.delete(e.key);
}
