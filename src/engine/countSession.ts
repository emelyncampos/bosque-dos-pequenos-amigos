export interface CountPlan {
  respiroMs: number;
  entreFloresMs: number;
  lembrarMs: number;
  sossegarMs: number;
  numeros: readonly string[];
  rodadas: readonly { ate: number; convite: string; fim: string; opcional?: boolean }[];
}

/** `esperando`: a vez da criança. `recontando`: as flores balançam uma por uma. */
export type CountPhase = 'contando' | 'esperando' | 'recontando' | 'fim';
/** `sway` é a flor que balança na recontagem (0 = nenhuma); `extra`, os pulos além da conta. */
export interface CountState { phase: CountPhase; round: number; count: number; sway: number; extra: number }

const HELLO = 'jar.contar.oi';
const AGAIN = 'jar.contar.de-novo';
const TOGETHER = 'jar.contar.junto';
const BYE = 'jar.contar.fim';

/**
 * Conte comigo. Cada pulo faz nascer uma flor e a coelhinha diz o número. Não pergunta quantas são
 * nem cobra ritmo. Puro: recebe tempo e pulos, devolve falas.
 */
export class CountSession {
  private phase: CountPhase = 'contando';
  private round = 0;
  private count = 0;
  private sway = 0;
  private extra = 0;
  /** Pulos dados enquanto a coelhinha ainda dizia o número anterior. Nenhum se perde. */
  private waiting = 0;
  private naming = false;
  private started = false;
  private left = 0;
  private quiet = 0;
  private waited = 0;
  private reminders = 0;
  private then: () => string[] = () => this.invite();

  constructor(private readonly plan: CountPlan, private readonly lengths: Readonly<Record<string, number>>) {}

  get state(): CountState {
    return { phase: this.phase, round: this.round, count: this.count, sway: this.sway, extra: this.extra };
  }

  tick(ms: number): string[] {
    if (this.phase === 'fim') return [];
    if (!this.started) {
      this.started = true;
      return this.tell(HELLO, () => this.invite());
    }
    this.left -= ms;
    if (this.left > 0) return [];
    if (this.phase !== 'esperando') return this.then();
    if (this.naming) {
      this.naming = false;
      if (this.count >= this.current.ate) return this.recount();
      if (this.waiting > 0) {
        this.waiting--;
        return this.grow();
      }
    }
    this.quiet += ms;
    this.waited += ms;
    if (this.current.opcional && this.count === 0 && this.waited >= this.plan.sossegarMs) return this.end();
    if (this.quiet < this.plan.lembrarMs) return [];
    this.quiet = 0;
    // Com flores já nascidas, repetir "dois pulinhos" confundiria: só o chamado.
    const line = this.count > 0 || this.reminders++ % 2 === 0 ? TOGETHER : this.current.convite;
    this.left = this.lengths[line] ?? 0;
    return [line];
  }

  /** Um pulo: com o corpo, ou com o OK. */
  jump(): string[] {
    if (this.phase === 'esperando') {
      if (!this.naming) return this.grow();
      if (this.count + this.waiting < this.current.ate) this.waiting++;
      else this.extra++;
    } else if (this.count > 0 && this.phase !== 'fim') this.extra++;
    return [];
  }

  /** Depois de uma pausa, repete o chamado que ficou no ar. */
  again(): string[] {
    if (this.phase !== 'esperando' || this.naming) return [];
    const line = this.count > 0 ? TOGETHER : this.current.convite;
    this.quiet = 0;
    this.left = this.lengths[line] ?? 0;
    return [line];
  }

  end(): string[] {
    if (this.phase === 'fim') return [];
    this.phase = 'fim';
    this.sway = 0;
    return [BYE];
  }

  private get current() {
    return this.plan.rodadas[this.round]!;
  }

  private tell(line: string, then: () => string[]): string[] {
    this.phase = 'contando';
    this.left = (this.lengths[line] ?? 0) + this.plan.respiroMs;
    this.then = then;
    return [line];
  }

  private invite(): string[] {
    this.phase = 'esperando';
    this.count = 0;
    this.extra = 0;
    this.waiting = 0;
    this.quiet = 0;
    this.waited = 0;
    this.reminders = 0;
    this.left = this.lengths[this.current.convite] ?? 0;
    return [this.current.convite];
  }

  private grow(): string[] {
    const line = this.plan.numeros[this.count]!;
    this.count++;
    this.quiet = 0;
    this.naming = true;
    this.left = this.lengths[line] ?? 0;
    return [line];
  }

  private recount(): string[] {
    this.waiting = 0;
    return this.tell(AGAIN, () => this.swayNext());
  }

  private swayNext(): string[] {
    if (this.sway >= this.count) {
      this.sway = 0;
      return this.tell(this.current.fim, () => {
        if (this.round >= this.plan.rodadas.length - 1) return this.end();
        this.round++;
        return this.invite();
      });
    }
    this.phase = 'recontando';
    const line = this.plan.numeros[this.sway]!;
    this.sway++;
    this.left = (this.lengths[line] ?? 0) + this.plan.entreFloresMs;
    this.then = () => this.swayNext();
    return [line];
  }
}
