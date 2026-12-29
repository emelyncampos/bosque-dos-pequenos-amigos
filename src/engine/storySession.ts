import type { MotionConfig, MotionEvent, MotionType } from '../motion/types';
import { PracticeSession, type Cue, type StepResult } from './practiceSession';

/** Um item em cena. Posição e altura em % do palco 16:9; `y` conta a partir de baixo. */
export interface StageItem {
  arte?: string;
  x: number;
  y: number;
  h: number;
  virado?: boolean;
  giro?: number;
  frente?: boolean;
  entra?: 'esquerda' | 'direita' | 'cima' | 'pendura' | 'abre';
}
/** Mudanças na cena. `null` tira o item. */
export type StageChange = Record<string, Partial<StageItem> | null>;

type Help = 'convite' | 'repetir' | 'demonstrar' | 'facilitar' | 'celebrar' | 'seguir';

export interface Beat {
  /** Passo de fala. */
  fala?: string;
  quem?: string;
  humor?: string;
  /** Passo de movimento: a história espera o corpo da criança. */
  movimento?: MotionType;
  /** Outros movimentos que valem o mesmo. */
  tambem?: MotionType[];
  /** O desenho para copiar, quando não é o do próprio movimento. */
  mostrar?: MotionType[];
  falas?: { convite: string; celebrar: string } & Partial<Record<Help, string>>;
  celebra?: string;
  /** Quantas vezes o movimento se repete. Cada vez muda a cena com um item de `cada`. */
  vezes?: number;
  cada?: { mostra: StageChange; fala?: string }[];
  /** Quem pula junto a cada pulo da criança. */
  pula?: string[];
  /** A paisagem anda junto com os passos. */
  passeio?: boolean;
  /** Dança: dura este tempo, com chamadas no meio. Não há jeito certo de dançar. */
  danca?: number;
  chamadas?: { em: number; fala: string; quem?: string }[];
  anda?: string[];
  /** O cenário muda de hora: em uma fala, logo; em um movimento, quando ele é feito. */
  luz?: string;
  mostra?: StageChange;
  depois?: StageChange;
}
export interface Scene { cenario: string; palco: Record<string, StageItem>; passos: Beat[] }
export interface Episode { titulo: string; falas: { seguir: string }; cenas: Scene[] }

export interface StoryCue { fala: string; quem: string; tipo: 'fala' | 'danca' | 'contar' | Help }
export interface StoryState {
  scene: number;
  beat: Beat | null;
  phase: 'narrando' | 'dancando' | 'tentando' | 'celebrando' | 'fim';
  level: number;
  /** Quantas vezes o movimento já foi feito neste passo. */
  count: number;
  /** Quanto da paisagem da cena já passou, de 0 a 1. */
  walk: number;
  stage: Record<string, StageItem>;
  scenery: string;
  results: StepResult[];
}

/** Silêncio entre uma fala e a próxima. */
const BREATH_MS = 700;
/** Uma pose que já estava feita só vale depois que o convite começou a ser ouvido. */
const INVITE_MS = 1500;
const SAME_MOVE_MS = 600;

/** Junta o palco inicial da cena com as mudanças de cada passo já vivido. */
export function stageAt(scene: Scene, beat: number, done: boolean, count = 0): Record<string, StageItem> {
  const items: Record<string, StageItem> = { ...scene.palco };
  const apply = (change?: StageChange) => {
    for (const [id, c] of Object.entries(change ?? {})) {
      if (c === null) delete items[id];
      else items[id] = { ...items[id], ...c } as StageItem;
    }
  };
  scene.passos.slice(0, beat + 1).forEach((b, i) => {
    apply(b.mostra);
    const past = i < beat || done;
    for (const c of (b.cada ?? []).slice(0, past ? undefined : count)) apply(c.mostra);
    if (past) apply(b.depois);
  });
  return items;
}

export function sceneryAt(scene: Scene, beat: number, done: boolean): string {
  const lit = scene.passos.filter((b, i) => b.luz && (i < beat || (i === beat && (done || !b.movimento))));
  return lit.at(-1)?.luz ?? scene.cenario;
}

/**
 * Conta um episódio: falas que avançam sozinhas e movimentos que esperam a criança.
 * Puro: recebe tempo e eventos, devolve falas a dizer. Todo movimento tem saída sem reconhecimento.
 */
export class StorySession {
  private scene = 0;
  private beat = 0;
  private inBeat = 0;
  private count = 0;
  private called = 0;
  private started = false;
  private ended = false;
  private step: PracticeSession | null = null;
  private early: MotionEvent | null = null;
  private last: StoryCue | null = null;
  private readonly results: StepResult[] = [];

  constructor(
    private readonly episode: Episode,
    private readonly cfg: MotionConfig['practice'],
    /** Duração de cada fala gravada, em ms. */
    private readonly lengths: Readonly<Record<string, number>>,
  ) {}

  private get current(): Beat {
    return this.episode.cenas[this.scene]!.passos[this.beat]!;
  }

  get state(): StoryState {
    const scene = this.episode.cenas[this.scene]!;
    const step = this.step?.state;
    const celebrating = step?.phase === 'celebrando' || step?.phase === 'fim';
    return {
      scene: this.scene,
      beat: this.ended ? null : this.current,
      phase: this.ended ? 'fim' : this.current.danca ? 'dancando' : !this.current.movimento ? 'narrando' : celebrating ? 'celebrando' : 'tentando',
      level: step?.level ?? 0,
      count: this.count,
      walk: this.walked(celebrating),
      stage: stageAt(scene, this.beat, this.ended || celebrating, this.count),
      scenery: sceneryAt(scene, this.beat, this.ended || celebrating),
      results: [...this.results],
    };
  }

  /** A história espera quando a câmera perde a criança no meio de um movimento. */
  tick(dt: number, tracking: boolean): StoryCue[] {
    if (this.ended) return [];
    if (!this.started) {
      this.started = true;
      return this.enter();
    }
    if (!this.step) {
      this.inBeat += dt;
      if (this.current.danca) return this.dance();
      return this.inBeat >= this.lengthOf(this.current.fala!) + BREATH_MS ? this.advance() : [];
    }
    if (!tracking) return [];
    this.inBeat += dt;
    if (this.early && this.inBeat >= INVITE_MS) {
      const event = this.early;
      this.early = null;
      return this.once(event);
    }
    return this.fromStep(this.step.tick(dt, true));
  }

  onMotion(event: MotionEvent): StoryCue[] {
    const asked = this.current.movimento;
    if (!this.step || (event.type !== asked && !this.current.tambem?.includes(event.type))) return [];
    if (this.inBeat < INVITE_MS) {
      // Pular e andar se repetem: basta fazer de novo depois do convite.
      if (event.phase === 'start' && !this.current.vezes) this.early = event;
      return [];
    }
    return this.once(event);
  }

  /** O adulto pode seguir a qualquer momento. */
  skip(): StoryCue[] {
    if (!this.started || this.ended) return [];
    return this.step ? this.fromStep(this.step.skip()) : this.advance();
  }

  /** Depois de uma pausa, repete a última fala, para ninguém perder o fio. */
  again(): StoryCue[] {
    if (!this.last || this.ended) return [];
    if (!this.step) this.inBeat = 0;
    if (this.current.danca) {
      this.called = 0;
      return this.dance();
    }
    return [this.last];
  }

  private countedAt = -Infinity;

  /** Uma vez feita. A última entrega o movimento inteiro. */
  private once(event: MotionEvent): StoryCue[] {
    if (event.phase !== 'start' || this.step!.state.phase !== 'tentando') return [];
    // Inclinar também mexe o corpo de lugar: os dois avisos, quase juntos, são um movimento só.
    if (this.current.tambem && this.inBeat - this.countedAt < SAME_MOVE_MS) return [];
    this.countedAt = this.inBeat;
    this.count++;
    if (this.count >= (this.current.vezes ?? 1)) return this.fromStep(this.step!.onMotion({ ...event, type: this.current.movimento! }));
    this.step!.keepGoing();
    return [{ fala: this.current.cada?.[this.count - 1]?.fala ?? '', quem: 'raposa', tipo: 'contar' }];
  }

  private dance(): StoryCue[] {
    const calls = this.current.chamadas ?? [];
    const next = calls[this.called];
    if (next && this.inBeat >= next.em) {
      this.called++;
      return this.say({ fala: next.fala, quem: next.quem ?? 'raposa', tipo: 'danca' });
    }
    return this.inBeat >= this.current.danca! ? this.advance() : [];
  }

  private walked(done: boolean): number {
    const beats = this.episode.cenas[this.scene]!.passos;
    const total = beats.filter((b) => b.passeio).length;
    if (!total) return 0;
    const before = beats.slice(0, this.beat).filter((b) => b.passeio).length;
    const now = this.current.passeio ? (done ? 1 : this.count / (this.current.vezes ?? 1)) : 0;
    return (before + now) / total;
  }

  private lengthOf(id: string): number {
    return this.lengths[id] ?? 3000;
  }

  private say(cue: StoryCue): StoryCue[] {
    this.last = cue;
    return [cue];
  }

  private enter(): StoryCue[] {
    const b = this.current;
    this.inBeat = 0;
    this.countedAt = -Infinity;
    this.count = 0;
    this.called = 0;
    this.early = null;
    this.step = null;
    if (b.danca) return this.dance();
    if (!b.movimento) return this.say({ fala: b.fala!, quem: b.quem ?? 'raposa', tipo: 'fala' });
    const longest = Math.max(this.lengthOf(b.falas!.celebrar), this.lengthOf(this.episode.falas.seguir));
    this.step = new PracticeSession({ ...this.cfg, celebrateMs: longest + BREATH_MS }, [b.movimento]);
    return this.fromStep(this.step.tick(0, true));
  }

  private advance(): StoryCue[] {
    if (this.beat + 1 < this.episode.cenas[this.scene]!.passos.length) this.beat++;
    else if (this.scene + 1 < this.episode.cenas.length) {
      this.scene++;
      this.beat = 0;
    } else {
      this.ended = true;
      return [];
    }
    return this.enter();
  }

  private fromStep(cues: Cue[]): StoryCue[] {
    return cues.flatMap((c) => {
      if (c.kind === 'fim') {
        this.results.push(...this.step!.state.results);
        return this.advance();
      }
      const b = this.current;
      const own = b.falas![c.kind] ?? (c.kind === 'seguir' ? this.episode.falas.seguir : `${c.type}.${c.kind}`);
      const quem = c.kind === 'celebrar' ? (b.celebra ?? 'raposa') : 'raposa';
      return this.say({ fala: own, quem, tipo: c.kind });
    });
  }
}
