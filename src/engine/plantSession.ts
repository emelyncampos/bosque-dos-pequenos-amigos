import type { MotionType } from '../motion/types';

export interface PlantPlan {
  respiroMs: number;
  lembrarMs: number;
  sossegarMs: number;
  gestos: readonly { id: string; movimento: string; convite: string; depois: string | null; fazendoMs: number }[];
  flores: readonly { fala: string }[];
}

/** `contando`: a coelhinha fala. `esperando`: a vez da criança. `fazendo`: o gesto acontece no canteiro. */
export type PlantPhase = 'contando' | 'esperando' | 'fazendo' | 'fim';
export interface PlantState { phase: PlantPhase; flower: number; step: number; bloomed: number }

const HELLO = 'jar.plantar.oi';
const TOGETHER = 'jar.plantar.junto';
const MORE = 'jar.plantar.mais';
const BYE = 'jar.plantar.fim';

/**
 * Plantar e regar. Espera a criança, mostra de novo e nunca segue sozinha para o próximo gesto.
 * Puro: recebe tempo e gestos, devolve falas.
 */
export class PlantSession {
  private phase: PlantPhase = 'contando';
  private flower = 0;
  private step = 0;
  private bloomed = 0;
  private started = false;
  /** Quanto falta para a fala, ou o acontecimento, terminar. */
  private left = 0;
  private quiet = 0;
  private waited = 0;
  private reminders = 0;
  private then: () => string[] = () => this.invite();

  constructor(private readonly plan: PlantPlan, private readonly lengths: Readonly<Record<string, number>>) {}

  get state(): PlantState {
    return { phase: this.phase, flower: this.flower, step: this.step, bloomed: this.bloomed };
  }

  /** O movimento da vez, para a câmera ficar atenta a ele. */
  get wanted(): MotionType | null {
    return this.phase === 'esperando' ? (this.gesture.movimento as MotionType) : null;
  }

  tick(ms: number): string[] {
    if (this.phase === 'fim') return [];
    if (!this.started) {
      this.started = true;
      return this.tell(HELLO, () => this.invite());
    }
    this.left -= ms;
    if (this.phase !== 'esperando') return this.left > 0 ? [] : this.then();
    if (this.left > 0) return [];
    this.waited += ms;
    this.quiet += ms;
    // Com uma flor no canteiro, quem não quer outra só deixa a brincadeira terminar.
    if (this.bloomed > 0 && this.step === 0 && this.waited >= this.plan.sossegarMs) return this.end();
    if (this.quiet < this.plan.lembrarMs) return [];
    this.quiet = 0;
    const line = this.reminders++ % 2 === 0 ? TOGETHER : this.gesture.convite;
    this.left = this.lengths[line] ?? 0;
    return [line];
  }

  onMotion(type: MotionType): string[] {
    return type === this.wanted ? this.act() : [];
  }

  /** O gesto da vez aconteceu: com o corpo, ou com o OK. */
  act(): string[] {
    if (this.phase !== 'esperando') return [];
    this.phase = 'fazendo';
    this.left = this.gesture.fazendoMs;
    this.then = () => this.after();
    return [];
  }

  /** Depois de uma pausa, repete o convite que ficou no ar. */
  again(): string[] {
    if (this.phase !== 'esperando') return [];
    this.quiet = 0;
    this.left = this.lengths[this.gesture.convite] ?? 0;
    return [this.gesture.convite];
  }

  end(): string[] {
    if (this.phase === 'fim') return [];
    this.phase = 'fim';
    return [BYE];
  }

  private get gesture() {
    return this.plan.gestos[this.step]!;
  }

  private tell(line: string, then: () => string[]): string[] {
    this.phase = 'contando';
    this.left = (this.lengths[line] ?? 0) + this.plan.respiroMs;
    this.then = then;
    return [line];
  }

  private invite(): string[] {
    this.phase = 'esperando';
    this.waited = 0;
    this.quiet = 0;
    this.reminders = 0;
    this.left = this.lengths[this.gesture.convite] ?? 0;
    return [this.gesture.convite];
  }

  private after(): string[] {
    const { depois } = this.gesture;
    if (this.step < this.plan.gestos.length - 1) {
      this.step++;
      return depois ? this.tell(depois, () => this.invite()) : this.invite();
    }
    this.bloomed++;
    return this.tell(this.plan.flores[this.flower]!.fala, () => {
      if (this.bloomed >= this.plan.flores.length) return this.end();
      this.flower++;
      this.step = 0;
      return this.tell(MORE, () => this.invite());
    });
  }
}
