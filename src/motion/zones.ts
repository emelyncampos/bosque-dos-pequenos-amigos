import { LM, type BodyPose } from '../pose/types';
import { snapshotBody } from './measure';
import type { Baseline, MotionConfig } from './types';

/** Quantas teclas há no chão. Zero desliga a leitura. */
export type ZoneCount = 0 | 2 | 3 | 4;

/** Onde a menina está: `zone` é a tecla embaixo dela, e `u`, de -1 a 1, o quanto a criança pende agora, positivo para a direita. */
export interface Place { u: number; zone: number }
export type Side = -1 | 1;
/** Uma batida feita com o corpo. */
export type Beat = 'pe' | 'pulo' | 'mao';
export interface ZoneUpdate { place: Place | null; hits: number[]; beats: Beat[]; lean: Side | null }

const PAIRS = [[LM.leftAnkle, LM.rightAnkle], [LM.leftKnee, LM.rightKnee]] as const;
const ARMS = [[LM.leftShoulder, LM.leftElbow, LM.leftWrist], [LM.rightShoulder, LM.rightElbow, LM.rightWrist]] as const;

/** Um ponto que sobe e volta. O chão dele acompanha devagar, para um pé mais à frente não parecer levantado. */
interface Leg { ground: number; up: number }

/**
 * Lugar no chão e batidas do corpo.
 * Inclinar o corpo leva a menina da tela uma tecla para aquele lado; voltar a ficar reta não a tira de lá. Um passo
 * para o lado vale o mesmo. Onde a criança está na sala não importa: ela pode se afastar do meio sem se perder.
 * Uma tecla toca quando a menina chega nela, e de novo a cada pisada ou pulo ali. Ficar parada não repete.
 */
export class ZoneMeter {
  private count: ZoneCount = 0;
  private legs: (Leg | null)[] = [null, null, null, null];
  private jump: { shoulder: number; hip: number; up: number } | null = null;
  private hand = { up: false, frames: 0 };
  private zone = 0;
  /** Como a criança fica reta (`tilt`) e onde (`x`), em troncos. Acompanha devagar. */
  private rest: { tilt: number; x: number } | null = null;
  /** Inclinação em curso: de que lado, desde quando, e quando vale mais uma tecla. */
  private lean: { side: Side; since: number; moved: number | null } | null = null;
  /** A tecla da vez já veio de continuar inclinada, e não de uma inclinação nova. */
  private repeated = false;
  private last: number | null = null;
  private stepAt = -Infinity;
  private hitAt = -Infinity;

  constructor(private readonly cfg: MotionConfig, private readonly base: Readonly<Baseline>) {}

  setCount(count: ZoneCount) {
    if (count === this.count) return;
    this.count = count;
    this.zone = Math.max(0, Math.floor((count - 1) / 2));
  }

  /** A mesma tecla de antes de uma pausa. */
  resume(from: ZoneMeter | null) {
    if (!from) return;
    this.count = from.count;
    this.zone = from.zone;
  }

  /** A tecla fica: sumir da imagem por um instante não muda o lugar da menina. */
  reset() {
    this.legs = [null, null, null, null];
    this.jump = null;
    this.hand = { up: false, frames: 0 };
    this.rest = null;
    this.lean = null;
    this.last = null;
  }

  update(pose: BodyPose | null, aspect: number, at: number): ZoneUpdate {
    const b = pose && snapshotBody(pose, aspect, this.cfg.minVisibility);
    if (!b || b.coreVisibility < this.cfg.presence.minCoreVisibility || (this.last !== null && at - this.last > this.cfg.maxFrameGapMs)) {
      this.reset();
      return { place: null, hits: [], beats: [], lean: null };
    }
    const dt = this.last === null ? 0 : at - this.last;
    this.last = at;
    const scale = this.base.torso;

    const beats: Beat[] = [];
    if (this.jumped(b.shoulderY / scale, b.hipY / scale, dt)) beats.push('pulo');
    if (this.stepped(pose!, scale, dt, at)) beats.push('pe');
    if (this.waved(pose!, scale)) beats.push('mao');

    // A direita da criança aparece à esquerda na imagem da câmera.
    const { u, moved } = this.leaned((b.hipX - b.shoulderX) / scale, -b.hipX / scale, dt, at);
    if (!this.count) return { place: null, hits: [], beats, lean: moved };

    const hits: number[] = [];
    if (moved) {
      const to = Math.max(0, Math.min(this.count - 1, this.zone + moved));
      // Na ponta, inclinar toca a mesma tecla; continuar inclinada não repete.
      if (to !== this.zone || !this.repeated) {
        this.zone = to;
        this.hit(at, hits);
      }
    }
    if (hits.length === 0 && beats.some((k) => k !== 'mao')) this.hit(at, hits);
    return { place: { u, zone: this.zone }, hits, beats, lean: moved };
  }

  /** Ombros para um lado do quadril, ou o corpo inteiro um passo para o lado. Devolve o lado quando vale mover. */
  private leaned(tilt: number, x: number, dt: number, at: number): { u: number; moved: Side | null } {
    const z = this.cfg.zones;
    const rest = (this.rest ??= { tilt: Math.max(-z.leanOn / 2, Math.min(z.leanOn / 2, tilt)), x });
    const bend = (tilt - rest.tilt) / z.leanOn;
    const step = (x - rest.x) / z.sideStep;
    const s = Math.abs(bend) >= Math.abs(step) ? bend : step;
    const u = Math.max(-1, Math.min(1, s));
    const side: Side = s > 0 ? 1 : -1;
    const settle = (ms: number) => {
      const k = 1 - Math.exp(-dt / ms);
      rest.tilt += (tilt - rest.tilt) * k;
      rest.x += (x - rest.x) * k;
    };
    if (!this.lean) {
      if (Math.abs(s) >= 1) this.lean = { side, since: at, moved: null };
      else settle(z.restMs);
      return { u, moved: null };
    }
    const l = this.lean;
    if (side !== l.side || Math.abs(s) < z.leanOff) {
      this.lean = null;
      return { u, moved: null };
    }
    if (l.moved === null) {
      if (at - l.since < z.arriveMs) return { u, moved: null };
      l.moved = at;
      this.repeated = false;
      return { u, moved: side };
    }
    // Andou de verdade, sem inclinar: ali passa a ser o novo lugar dela.
    if (Math.abs(bend) < z.leanOff) {
      if (at - l.moved > z.walkedMs) {
        rest.x = x;
        this.lean = null;
      }
      return { u, moved: null };
    }
    // Torta por muito tempo: é o jeito dela de ficar, e passa a valer como reta.
    if (at - l.since > z.crookedMs) {
      this.rest = { tilt, x };
      this.lean = null;
      return { u, moved: null };
    }
    if (at - l.moved < z.leanRepeatMs) return { u, moved: null };
    l.moved = at;
    this.repeated = true;
    return { u, moved: side };
  }

  /** Os dois pés de um pulo, ou a pisada que acaba de chegar, são uma nota só. */
  private hit(at: number, hits: number[]) {
    if (at - this.hitAt < this.cfg.zones.hitCooldownMs) return;
    this.hitAt = at;
    hits.push(this.zone);
  }

  /** Pé ou joelho que sobe mais que o outro e volta. Os joelhos respondem quando a câmera não vê os pés. */
  private stepped(pose: BodyPose, scale: number, dt: number, at: number): boolean {
    const z = this.cfg.zones;
    let landed = false;
    PAIRS.forEach((pair, k) => {
      const points = pair.map((i) => pose.image[i]!);
      if (!points.every((p) => p.visibility >= z.minFootVisibility && p.y <= 1.02)) {
        this.legs[k * 2] = this.legs[k * 2 + 1] = null;
        return;
      }
      const up = points.map((p, side) => {
        const y = p.y / scale;
        const leg = (this.legs[k * 2 + side] ??= { ground: y, up: 0 });
        leg.ground += (y - leg.ground) * (1 - Math.exp(-dt / (y > leg.ground ? z.groundDownMs : z.groundUpMs)));
        return leg.ground - y;
      });
      [0, 1].forEach((side) => {
        const leg = this.legs[k * 2 + side]!;
        // Agachar e pular mexem os dois lados juntos: só conta o que um tem a mais que o outro.
        const lift = up[side]! - Math.max(0, up[1 - side]!);
        if (lift > z.liftOn) leg.up++;
        else if (lift < z.liftOff) {
          if (leg.up >= z.minUpFrames) landed = true;
          leg.up = 0;
        }
      });
    });
    // Tornozelo e joelho da mesma perna pousam quase juntos.
    if (!landed || at - this.stepAt < z.stepCooldownMs) return false;
    this.stepAt = at;
    return true;
  }

  /** Ombros e quadril sobem juntos. Levantar de um agachamento não vale: o chão não desce com ela. */
  private jumped(shoulder: number, hip: number, dt: number): boolean {
    const { rhythm, ramps, zones } = this.cfg;
    const base = this.base.shoulderY / this.base.torso;
    const g = (this.jump ??= { shoulder, hip, up: 0 });
    const follow = (from: number, to: number, floor: number) =>
      Math.min(from + (to - from) * (1 - Math.exp(-dt / (to > from ? rhythm.groundDownMs : rhythm.groundUpMs))), floor);
    const rise = Math.min(g.shoulder - shoulder, g.hip - hip);
    g.shoulder = follow(g.shoulder, shoulder, base + rhythm.maxSquat);
    g.hip = follow(g.hip, hip, base + 1 + rhythm.maxSquat);
    const [from, to] = ramps.jumpRise;
    if (rise > from + (to - from) * zones.jumpOn) return ++g.up === zones.minUpFrames;
    if (rise < from) g.up = 0;
    return false;
  }

  /** Qualquer uma das mãos passa do ombro. Baixar um pouco já deixa bater de novo. */
  private waved(pose: BodyPose, scale: number): boolean {
    const z = this.cfg.zones;
    const min = this.cfg.minVisibility;
    const height = Math.max(...ARMS.map(([s, e, w]) => {
      const [shoulder, elbow, wrist] = [pose.image[s]!, pose.image[e]!, pose.image[w]!];
      // A mão pode sair por cima da imagem: aí o cotovelo responde por ela.
      if (wrist.visibility >= min) return (shoulder.y - wrist.y) / scale;
      return elbow.visibility >= min ? ((shoulder.y - elbow.y) / scale) * 2 : -1;
    }));
    if (this.hand.up) {
      if (height < z.handOff) this.hand = { up: false, frames: 0 };
      return false;
    }
    this.hand.frames = height > z.handOn ? this.hand.frames + 1 : 0;
    this.hand.up = this.hand.frames >= z.minUpFrames;
    return this.hand.up;
  }
}

/** Lugar na tela, de 0 a 1: em cima da tecla, pendendo um pouco para onde a criança se inclina. */
export function floorPosition({ u, zone }: Place, count: Exclude<ZoneCount, 0>): number {
  return (zone + 0.5 + Math.max(-1, Math.min(1, u)) * 0.08) / count;
}
