export type MirrorGesture = 'ARMS_RAISED' | 'ARMS_OPEN' | 'LEAN_LEFT' | 'LEAN_RIGHT' | 'BODY_CROUCHED';

export interface MirrorPlan {
  respiroMs: number;
  lembrarMs: number;
  /** Depois do convite repetido, quanto falta para seguir adiante mesmo sem reconhecer. */
  esperarMs: number;
  /** Quanto as duas ficam juntas no gesto, depois da fala. */
  olharMs: number;
  copias: number;
  dancaMs: number;
  gestos: readonly { gesto: MirrorGesture; fala: string; sentada?: boolean }[];
  inventar: Readonly<Record<MirrorGesture, string>>;
  falas: { oi: string; isso: readonly string[]; juntinho: string; inventa: string; qualquer: string; danca: string; fim: string };
}

/** `mostrando`: ela copia a coelhinha. `inventando`: a vez dela. `juntas`: as duas no mesmo gesto. */
export type MirrorPhase = 'chegando' | 'mostrando' | 'inventando' | 'juntas' | 'dancando' | 'fim';
export interface MirrorState { phase: MirrorPhase; part: 1 | 2; step: number; friend: MirrorGesture | null; child: MirrorGesture | null }

/**
 * Espelho dos Amigos: a criança copia a coelhinha, depois a coelhinha copia a criança, e as duas dançam.
 * Outro gesto na hora de copiar não é erro: ninguém comenta. Puro: recebe tempo e gestos, devolve falas.
 */
export class MirrorSession {
  private phase: MirrorPhase = 'chegando';
  private part: 1 | 2 = 1;
  private step = 0;
  private friend: MirrorGesture | null = null;
  private child: MirrorGesture | null = null;
  private left = 0;
  private quiet = 0;
  private started = false;
  private helped = false;
  /** Fez junto antes de a fala acabar: vale assim que ela acabar. */
  private early: MirrorGesture | null = null;
  private praises = 0;
  private readonly gestures: MirrorPlan['gestos'];

  constructor(private readonly plan: MirrorPlan, private readonly lengths: Readonly<Record<string, number>>, seated = false) {
    this.gestures = plan.gestos.filter((g) => !seated || g.sentada !== false);
  }

  get state(): MirrorState {
    return { phase: this.phase, part: this.part, step: this.step, friend: this.friend, child: this.child };
  }

  /** O gesto que a coelhinha está mostrando agora. */
  get wanted(): MirrorGesture | null {
    return this.phase === 'mostrando' ? this.friend : null;
  }

  tick(ms: number): string[] {
    if (this.phase === 'fim') return [];
    if (!this.started) {
      this.started = true;
      return this.speak(this.plan.falas.oi, this.plan.respiroMs);
    }
    this.left -= ms;
    if (this.left > 0) return [];
    if (this.phase === 'chegando') return this.show();
    if (this.phase === 'dancando') return this.end();
    if (this.phase === 'juntas') {
      this.step++;
      return this.next();
    }
    if (this.early) return this.together(this.early);
    this.quiet += ms;
    if (!this.helped && this.quiet >= this.plan.lembrarMs) {
      this.helped = true;
      this.quiet = 0;
      return this.speak(this.part === 1 ? this.plan.falas.juntinho : this.plan.falas.qualquer);
    }
    if (!this.helped || this.quiet < this.plan.esperarMs) return [];
    // Quem não quis inventar vai dançar; quem não copiou vê o próximo gesto.
    if (this.part === 2) return this.dance();
    this.step++;
    return this.next();
  }

  /** Um gesto da criança, pela câmera ou pelo controle. */
  move(gesture: MirrorGesture): string[] {
    if (this.phase === 'mostrando' ? gesture !== this.friend : this.phase !== 'inventando') return [];
    if (this.left <= 0) return this.together(gesture);
    this.early = gesture;
    return [];
  }

  /** O OK: faz o gesto da coelhinha ou, na vez da criança, abre os braços. */
  press(): string[] {
    return this.move(this.wanted ?? 'ARMS_OPEN');
  }

  /** Repete o convite, depois de uma pausa. */
  again(): string[] {
    this.quiet = 0;
    if (this.phase === 'mostrando') return this.speak(this.gestures[this.step]!.fala);
    return this.phase === 'inventando' ? this.speak(this.plan.falas.inventa) : [];
  }

  end(): string[] {
    if (this.phase === 'fim') return [];
    this.phase = 'fim';
    this.friend = this.child = null;
    return [this.plan.falas.fim];
  }

  private next(): string[] {
    this.child = this.friend = null;
    if (this.part === 1 && this.step < this.gestures.length) return this.show();
    if (this.part === 2 && this.step >= this.plan.copias) return this.dance();
    const first = this.part === 1;
    if (first) {
      this.part = 2;
      this.step = 0;
    }
    this.wait('inventando');
    return first ? this.speak(this.plan.falas.inventa) : [];
  }

  private show(): string[] {
    this.wait('mostrando');
    const g = this.gestures[this.step]!;
    this.friend = g.gesto;
    return this.speak(g.fala);
  }

  private wait(phase: MirrorPhase) {
    this.phase = phase;
    this.quiet = 0;
    this.helped = false;
    this.early = null;
  }

  private together(gesture: MirrorGesture): string[] {
    this.phase = 'juntas';
    this.early = null;
    this.friend = this.child = gesture;
    const { isso } = this.plan.falas;
    return this.speak(this.part === 1 ? isso[this.praises++ % isso.length]! : this.plan.inventar[gesture], this.plan.olharMs);
  }

  private dance(): string[] {
    this.phase = 'dancando';
    this.friend = this.child = null;
    return this.speak(this.plan.falas.danca, this.plan.dancaMs);
  }

  private speak(line: string, after = 0): string[] {
    this.left = (this.lengths[line] ?? 0) + after;
    return [line];
  }
}
