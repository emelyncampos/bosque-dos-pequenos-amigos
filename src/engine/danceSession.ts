import type { MotionEvent, MotionType } from '../motion/types';

/** Dança dos Amigos, Estátua Musical e Imite os bichinhos. Conhece tempo e movimentos com nome; nada aqui mede acerto. */
export interface DancePart {
  tipo: 'fala' | 'aprender' | 'dancar' | 'estatua';
  passo?: string;
  /** Quem vem para a frente mostrar. */
  bicho?: string;
  /** Dita quando a criança fez o gesto. */
  gostou?: string;
  fala?: string;
  /** Sem valor, a parte dura a própria fala. */
  ms?: number;
  /** O que muda para quem dança sentado. `false` tira a parte. */
  sentado?: { passo: string; fala: string; gostou?: string } | false;
}

export interface DanceTimes {
  /** Quanto a parte de aprender espera, no máximo. Depois segue sozinha, sem comentar. */
  aprenderMs: number;
  semCameraMs: number;
  lembrarMs: number;
  respiroMs: number;
  /** Quantas vezes o gesto aparece antes de seguir. */
  vezes: number;
}

export type DancePhase = DancePart['tipo'] | 'respirando' | 'fim';
export type DanceCue = { tipo: 'fala'; fala: string } | { tipo: 'gostou' };
export interface DanceState { phase: DancePhase; index: number; step: string | null; animal: string | null; count: number }

/** O elogio, para a parte que não tem o seu. Sem reconhecimento, a dança só segue. */
const LIKED = 'danca.isso';
const PAUSE = 300;

export class DanceSession {
  private readonly parts: DancePart[];
  private index = -1;
  private elapsed = 0;
  private quiet = 0;
  private count = 0;
  private resting: number | null = null;

  constructor(
    parts: readonly DancePart[],
    private readonly moves: Readonly<Record<string, readonly MotionType[]>>,
    private readonly times: DanceTimes,
    private readonly lengths: Readonly<Record<string, number>>,
    private readonly options: { camera: boolean; seated: boolean },
  ) {
    this.parts = parts.flatMap((p) => (!options.seated || p.sentado === undefined ? [p] : p.sentado ? [{ ...p, ...p.sentado }] : []));
  }

  get state(): DanceState {
    const part = this.parts[Math.max(0, this.index)];
    const phase = this.index >= this.parts.length ? 'fim' : this.resting !== null ? 'respirando' : part!.tipo;
    return { phase, index: this.index, step: part?.passo ?? null, animal: part?.bicho ?? null, count: this.count };
  }

  tick(ms: number): DanceCue[] {
    if (this.index < 0) return this.next();
    const part = this.parts[this.index];
    if (!part) return [];
    this.elapsed += ms;
    this.quiet += ms;
    if (this.resting !== null) return this.elapsed >= this.resting ? this.next() : [];
    const spoken = this.elapsed >= this.spoken(part);
    if (part.tipo !== 'aprender') return this.elapsed >= (part.ms ?? this.spoken(part)) ? this.next() : [];
    if (spoken && this.count >= this.times.vezes) {
      const liked = part.gostou ?? LIKED;
      this.rest((this.lengths[liked] ?? 1500) + this.times.respiroMs);
      return [{ tipo: 'gostou' }, { tipo: 'fala', fala: liked }];
    }
    if (this.elapsed >= (this.options.camera ? this.times.aprenderMs : this.times.semCameraMs)) {
      this.rest(this.times.respiroMs);
      return [];
    }
    if (this.quiet < this.times.lembrarMs || !this.options.camera) return [];
    this.quiet = 0;
    return this.say(part);
  }

  onMotion(e: MotionEvent) {
    const part = this.parts[this.index];
    if (e.phase !== 'start' || this.resting !== null || part?.tipo !== 'aprender') return;
    if (!this.moves[part.passo!]?.includes(e.type)) return;
    this.count++;
    this.quiet = 0;
  }

  /** O adulto pula para a próxima parte. */
  skip(): DanceCue[] {
    return this.index < this.parts.length ? this.next() : [];
  }

  /** Depois de uma pausa, a mesma parte começa de novo, junto com a música. */
  again(): DanceCue[] {
    if (this.index < 0 || this.index >= this.parts.length) return [];
    this.index--;
    return this.next();
  }

  private spoken = (p: DancePart) => (p.fala ? (this.lengths[p.fala] ?? 1500) + PAUSE : 0);
  private say = (p: DancePart): DanceCue[] => (p.fala ? [{ tipo: 'fala', fala: p.fala }] : []);

  private rest(ms: number) {
    this.resting = ms;
    this.elapsed = 0;
  }

  private next(): DanceCue[] {
    this.index++;
    this.elapsed = 0;
    this.quiet = 0;
    this.count = 0;
    this.resting = null;
    const part = this.parts[this.index];
    return part ? this.say(part) : [];
  }
}
