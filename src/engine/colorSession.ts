export interface ColorPlan {
  respiroMs: number;
  dancaMs: number;
  /** Quanto a criança fica diante de uma flor para valer: só passar não conta. */
  pararMs: number;
  lembrarMs: number;
  cores: Readonly<Record<string, { achou: string; oi: string }>>;
  falas: { oi: string; junto: string; fim: string };
  /** Em Formas escondidas, antes de andar, a criança abre as folhas: uma fala para cada lugar. */
  escondidas?: { convite: string; ajuda: string; surpresas: readonly string[] };
  /** Em Onde cada coisa mora?, ao chegar, a criança ainda abaixa para o bichinho entrar. */
  entrar?: { convite: string; ajuda: string };
  chamadas: readonly { cor: string; fala: string; flores: readonly string[] }[];
}

/** `abrindo` e `apareceu` só existem com `escondidas`; `chegou`, com `entrar`. `achou`: ela chegou, e o amigo fala da cor ou da forma. */
export type ColorPhase = 'contando' | 'abrindo' | 'apareceu' | 'esperando' | 'chegou' | 'achou' | 'fim';
/** `here` é a flor diante da criança; `greeted`, a que a raposa acabou de cumprimentar. */
export interface ColorState { phase: ColorPhase; call: number; here: number; glow: boolean; greeted: number | null; opened: number }

const MIDDLE = 1;

/**
 * Cores do bosque, Formas escondidas e Onde cada coisa mora?. O amigo chama uma cor (ou forma) e a criança anda até ela. Parar em outra só faz o
 * amigo cumprimentá-la, e a chamada brilha. Espera sem limite. Puro: recebe tempo e lugares, devolve falas.
 */
export class ColorSession {
  private phase: ColorPhase = 'contando';
  private call = 0;
  private here = MIDDLE;
  /** Desde quando ela está ali; `null` se já estava antes da chamada e não saiu do lugar. */
  private still: number | null = null;
  private glow = false;
  private greeted: number | null = null;
  private opened = 0;
  private started = false;
  private left = 0;
  private quiet = 0;
  private reminders = 0;

  constructor(private readonly plan: ColorPlan, private readonly lengths: Readonly<Record<string, number>>) {}

  get state(): ColorState {
    return { phase: this.phase, call: this.call, here: this.here, glow: this.glow, greeted: this.greeted, opened: this.opened };
  }

  get target(): number {
    return this.current.flores.indexOf(this.current.cor);
  }

  tick(ms: number): string[] {
    if (this.phase === 'fim') return [];
    if (!this.started) {
      this.started = true;
      const hello = this.plan.falas.oi;
      this.left = (this.lengths[hello] ?? 0) + this.plan.respiroMs;
      return [hello];
    }
    this.left -= ms;
    if (this.still !== null) this.still += ms;
    if (this.left > 0) return [];
    const hidden = this.plan.escondidas;
    if (hidden && this.phase === 'abrindo') {
      this.quiet += ms;
      if (this.quiet < this.plan.lembrarMs) return [];
      return this.speak(this.reminders++ % 2 === 0 ? hidden.ajuda : hidden.convite);
    }
    const enter = this.plan.entrar;
    if (enter && this.phase === 'chegou') {
      this.quiet += ms;
      if (this.quiet < this.plan.lembrarMs) return [];
      return this.speak(this.reminders++ % 2 === 0 ? enter.ajuda : enter.convite);
    }
    if (this.phase === 'contando' || this.phase === 'apareceu') {
      if (!hidden || this.opened >= hidden.surpresas.length) return this.invite();
      this.phase = 'abrindo';
      this.reminders = 0;
      return this.speak(hidden.convite);
    }
    if (this.phase === 'achou') {
      if (this.call >= this.plan.chamadas.length - 1) return this.end();
      this.call++;
      return this.invite();
    }
    // Quem já estava na flor chamada não precisa sair e voltar.
    const settled = this.still === null ? this.here === this.target : this.still >= this.plan.pararMs;
    if (settled && this.here !== this.greeted) return this.choose(this.here);
    this.quiet += ms;
    if (this.quiet < this.plan.lembrarMs) return [];
    this.glow = true;
    return this.speak(this.reminders++ % 2 === 0 ? this.plan.falas.junto : this.current.fala);
  }

  /** Uma pisada diante de uma flor. Vale também durante as falas, para saber onde ela está. */
  step(place: number): void {
    if (this.phase === 'fim' || place === this.here) return;
    this.here = place;
    this.still = 0;
    this.greeted = null;
  }

  /** Ela abriu os braços (ou apertou o OK): as folhas da vez se abrem. */
  open(): string[] {
    const line = this.plan.escondidas?.surpresas[this.opened];
    if (this.phase !== 'abrindo' || !line) return [];
    this.phase = 'apareceu';
    this.opened++;
    this.left = (this.lengths[line] ?? 0) + this.plan.dancaMs;
    return [line];
  }

  /** Ela parou diante da flor, ou apertou o OK nela. */
  choose(place: number): string[] {
    if (this.phase === 'abrindo') return this.open();
    if (this.phase === 'chegou') return this.enter();
    if (this.phase !== 'esperando') return [];
    this.here = place;
    const color = this.current.flores[place]!;
    if (place !== this.target) {
      this.greeted = place;
      this.glow = true;
      return this.speak(this.plan.cores[color]!.oi);
    }
    this.greeted = null;
    this.glow = false;
    if (this.plan.entrar) {
      this.phase = 'chegou';
      this.reminders = 0;
      return this.speak(this.plan.entrar.convite);
    }
    return this.found();
  }

  /** Ela abaixou (ou apertou o OK): o bichinho entra em casa. */
  enter(): string[] {
    return this.phase === 'chegou' ? this.found() : [];
  }

  private found(): string[] {
    const line = this.plan.cores[this.current.cor]!.achou;
    this.phase = 'achou';
    this.left = (this.lengths[line] ?? 0) + this.plan.dancaMs;
    return [line];
  }

  /** Depois de uma pausa, repete a chamada que ficou no ar. */
  again(): string[] {
    if (this.phase === 'chegou') return this.speak(this.plan.entrar!.convite);
    if (this.phase === 'abrindo') return this.speak(this.plan.escondidas!.convite);
    return this.phase === 'esperando' ? this.speak(this.current.fala) : [];
  }

  end(): string[] {
    if (this.phase === 'fim') return [];
    this.phase = 'fim';
    return [this.plan.falas.fim];
  }

  private get current() {
    return this.plan.chamadas[this.call]!;
  }

  private invite(): string[] {
    this.phase = 'esperando';
    this.still = null;
    this.glow = false;
    this.greeted = null;
    this.reminders = 0;
    return this.speak(this.current.fala);
  }

  private speak(line: string): string[] {
    this.quiet = 0;
    this.left = this.lengths[line] ?? 0;
    return [line];
  }
}
