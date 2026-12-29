import type { MotionEvent, MotionType } from '../motion/types';

/** Baile do Bosque. A música manda no tempo e nunca espera; os movimentos só acendem as luzes. Nada aqui mede acerto. */
export interface BaileSong {
  id: string;
  /** Quanto dura um tempo da música. */
  batidaMs: number;
  verso: number;
  /** Tempos da parte livre, só tocada, depois das partes cantadas. */
  livre: number;
  antes: string;
  solta?: string;
  partes: { passo: string; tempos: number; sentado?: string }[];
  /** Em que tempo do verso entra cada legenda. */
  letra: [number, string][];
}

export interface BailePlan {
  /** Tempos de entrada, antes do canto. */
  entrada: number;
  respiroMs: number;
  fim: string;
  luz: { sobeMs: number; desceMs: number; gesto: number };
  musicas: BaileSong[];
}

export type BailePhase = 'fala' | 'cantada' | 'livre' | 'fim';
export type BaileCue = { tipo: 'fala'; fala: string } | { tipo: 'musica'; musica: string; deMs: number } | { tipo: 'silencio' } | { tipo: 'gostou' };
export interface BaileState {
  phase: BailePhase;
  song: number;
  part: number;
  step: string;
  /** A câmera viu o movimento desta parte. */
  liked: boolean;
  /** 1 baixinho, 2 e 3: quanto as luzes estão acesas. */
  lights: 1 | 2 | 3;
  /** A legenda do verso. */
  verse: string | null;
}

interface Part { phase: 'fala' | 'cantada' | 'livre'; song: number; step: string; ms: number; from: number; line?: string }

export class BaileSession {
  private readonly parts: Part[];
  private index = -1;
  private elapsed = 0;
  private liked = false;
  private glow = 0;
  private readonly moving = new Set<MotionType>();
  private pending: BaileCue[] = [];

  constructor(
    private readonly plan: BailePlan,
    private readonly moves: Readonly<Record<string, readonly MotionType[]>>,
    lengths: Readonly<Record<string, number>>,
    options: { seated: boolean },
  ) {
    const spoken = (line: string) => (lengths[line] ?? 2000) + plan.respiroMs;
    this.parts = plan.musicas.flatMap((m, song) => {
      const parts: Part[] = [{ phase: 'fala', song, step: 'livre', ms: spoken(m.antes), from: 0, line: m.antes }];
      let from = 0;
      m.partes.forEach((p, i) => {
        const ms = (p.tempos + (i === 0 ? plan.entrada : 0)) * m.batidaMs;
        parts.push({ phase: 'cantada', song, step: (options.seated && p.sentado) || p.passo, ms, from });
        from += ms;
      });
      // O acorde final ainda soa um pouquinho antes da próxima fala.
      parts.push({ phase: 'livre', song, step: 'livre', ms: m.livre * m.batidaMs + 2000, from, line: m.solta });
      return parts;
    });
    const last = plan.musicas.length - 1;
    this.parts.push({ phase: 'fala', song: last, step: 'livre', ms: spoken(plan.fim), from: 0, line: plan.fim });
  }

  get state(): BaileState {
    const over = this.index >= this.parts.length;
    const part = this.parts[Math.min(Math.max(0, this.index), this.parts.length - 1)]!;
    const lights = this.liked || this.glow > 0.66 ? 3 : this.glow > 0.25 ? 2 : 1;
    return { phase: over ? 'fim' : part.phase, song: part.song, part: this.index, step: part.step, liked: this.liked, lights, verse: over ? null : this.verse(part) };
  }

  tick(ms: number): BaileCue[] {
    if (this.index >= this.parts.length) return [];
    if (this.index < 0) return this.enter(0);
    this.elapsed += ms;
    const { sobeMs, desceMs } = this.plan.luz;
    this.glow = Math.min(1, Math.max(0, this.glow + (this.moving.size > 0 ? ms / sobeMs : -ms / desceMs)));
    const cues = this.pending;
    this.pending = [];
    // O que sobrou do tempo passa para a parte seguinte: a dança não se atrasa da música.
    while (this.index < this.parts.length && this.elapsed >= this.parts[this.index]!.ms) {
      const left = this.elapsed - this.parts[this.index]!.ms;
      cues.push(...this.enter(this.index + 1));
      this.elapsed = left;
    }
    return cues;
  }

  onMotion(e: MotionEvent) {
    if (e.phase !== 'start') {
      this.moving.delete(e.type);
      return;
    }
    this.moving.add(e.type);
    const part = this.parts[this.index];
    if (part) this.moved(part.phase === 'cantada' && !!this.moves[part.step]?.includes(e.type));
  }

  /** Sem câmera, o OK dança junto. */
  press() {
    const part = this.parts[this.index];
    if (part) this.moved(part.phase === 'cantada');
  }

  /** O adulto passa para a próxima música. Quem fala é o `again`, na volta da pausa. */
  skip() {
    const song = this.parts[this.index]?.song;
    if (song === undefined) return;
    const next = this.parts.findIndex((p) => p.song > song);
    this.enter(next < 0 ? this.parts.length - 1 : next);
  }

  /** Depois de uma pausa, a mesma parte recomeça, com a música no lugar certo. */
  again(): BaileCue[] {
    const part = this.parts[this.index];
    if (!part) return [];
    this.moving.clear();
    this.pending = [];
    const cues = this.enter(this.index);
    return part.phase === 'fala' ? cues : [{ tipo: 'musica', musica: this.plan.musicas[part.song]!.id, deMs: part.from }, ...cues.filter((c) => c.tipo !== 'musica')];
  }

  private moved(asked: boolean) {
    this.glow = Math.min(1, this.glow + this.plan.luz.gesto);
    if (!asked || this.liked) return;
    this.liked = true;
    this.pending.push({ tipo: 'gostou' });
  }

  private enter(index: number): BaileCue[] {
    this.index = index;
    this.elapsed = 0;
    this.liked = false;
    const part = this.parts[index];
    if (!part) return [{ tipo: 'silencio' }];
    const line: BaileCue[] = part.line ? [{ tipo: 'fala', fala: part.line }] : [];
    if (part.phase === 'fala') return [{ tipo: 'silencio' }, ...line];
    return part.phase === 'cantada' && part.from === 0 ? [{ tipo: 'musica', musica: this.plan.musicas[part.song]!.id, deMs: 0 }] : line;
  }

  private verse(part: Part): string | null {
    if (part.phase !== 'cantada') return null;
    const m = this.plan.musicas[part.song]!;
    // Um tempo adiantada, para dar tempo de olhar.
    const beat = (part.from + this.elapsed) / m.batidaMs - this.plan.entrada + 1;
    if (beat < 0) return null;
    return m.letra.filter(([at]) => at <= beat % m.verso).at(-1)?.[1] ?? null;
  }
}
