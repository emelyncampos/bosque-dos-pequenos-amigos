export type ReachGesture = 'ARMS_EXTENDED' | 'ARMS_OPEN' | 'ARMS_RAISED';

interface Part { quem: string; fala: string; gestos: readonly ReachGesture[]; flores: readonly number[] }
export interface FlowerPlan {
  respiroMs: number;
  lembrarMs: number;
  /** Depois do convite repetido, quanto falta para a flor se abrir sozinha. */
  esperarMs: number;
  /** Pausa depois da fala de quem viu a flor abrir. */
  olharMs: number;
  /** Na parte livre, tempo entre uma flor e outra. */
  abrirMs: number;
  falas: { oi: string; ajuda: string; fim: string };
  passos: readonly (Part & { abriu: string })[];
  livre: Part;
}

export type FlowerPhase = 'chegando' | 'pedindo' | 'abriu' | 'livre' | 'fim';
export interface FlowerState {
  phase: FlowerPhase;
  step: number;
  /** Quem está convidando. */
  who: string;
  /** As flores já abertas, na ordem. */
  open: readonly number[];
  /** O gesto que a criança fez para esta flor. */
  made: ReachGesture | null;
}

/**
 * Alcance a flor: a criança estica os braços e os botõezinhos se abrem. Não há mira nem erro,
 * e sem reconhecer as flores se abrem do mesmo jeito. Puro: recebe tempo e gestos, devolve falas.
 */
export class FlowerSession {
  private phase: FlowerPhase = 'chegando';
  private step = 0;
  private open: number[] = [];
  private made: ReachGesture | null = null;
  private left = 0;
  private quiet = 0;
  private started = false;
  private helped = false;
  /** Fez junto antes de a fala acabar: vale assim que ela acabar. */
  private early: ReachGesture | null = null;

  constructor(private readonly plan: FlowerPlan, private readonly lengths: Readonly<Record<string, number>>) {}

  get state(): FlowerState {
    return { phase: this.phase, step: this.step, who: this.part.quem, open: [...this.open], made: this.made };
  }

  /** O gesto que o convite mostra. Na parte livre, vai mudando. */
  get wanted(): ReachGesture | null {
    if (this.phase === 'pedindo') return this.part.gestos[0]!;
    return this.phase === 'livre' ? this.part.gestos[this.freeOpen % this.part.gestos.length]! : null;
  }

  /** Os botõezinhos que respondem agora. */
  get next(): readonly number[] {
    if (this.phase === 'pedindo') return this.part.flores;
    return this.phase === 'livre' ? this.part.flores.slice(this.freeOpen, this.freeOpen + 1) : [];
  }

  tick(ms: number): string[] {
    if (this.phase === 'fim') return [];
    if (!this.started) {
      this.started = true;
      return this.speak(this.plan.falas.oi, this.plan.respiroMs);
    }
    this.left -= ms;
    if (this.left > 0) return [];
    if (this.phase === 'chegando') return this.ask('pedindo');
    if (this.phase === 'abriu') return ++this.step < this.plan.passos.length ? this.ask('pedindo') : this.ask('livre');
    if (this.phase === 'livre' && !this.next.length) return this.end();
    if (this.early) return this.bloom(this.early);
    this.quiet += ms;
    if (!this.helped && this.quiet >= this.plan.lembrarMs) {
      this.helped = true;
      this.quiet = 0;
      return this.speak(this.plan.falas.ajuda);
    }
    if (!this.helped || this.quiet < this.plan.esperarMs) return [];
    return this.phase === 'livre' ? this.end() : this.bloom(null);
  }

  /** Um gesto da criança, pela câmera ou pelo controle. */
  move(gesture: ReachGesture): string[] {
    if (!this.next.length || !this.part.gestos.includes(gesture)) return [];
    if (this.left <= 0) return this.bloom(gesture);
    this.early = gesture;
    return [];
  }

  /** O OK faz o gesto da vez. */
  press(): string[] {
    return this.wanted ? this.move(this.wanted) : [];
  }

  /** Repete o convite, depois de uma pausa. */
  again(): string[] {
    if (!this.next.length) return [];
    this.quiet = 0;
    return this.speak(this.part.fala);
  }

  /** No fim, o caramanchão fica todo florido, de um jeito ou de outro. */
  end(): string[] {
    if (this.phase === 'fim') return [];
    this.phase = 'fim';
    this.step = this.plan.passos.length;
    for (const f of [...this.plan.passos.flatMap((p) => p.flores), ...this.plan.livre.flores]) if (!this.open.includes(f)) this.open.push(f);
    return [this.plan.falas.fim];
  }

  private get part(): Part {
    return this.plan.passos[this.step] ?? this.plan.livre;
  }

  private get freeOpen(): number {
    return this.plan.livre.flores.filter((f) => this.open.includes(f)).length;
  }

  private ask(phase: 'pedindo' | 'livre'): string[] {
    this.phase = phase;
    this.made = this.early = null;
    this.quiet = 0;
    this.helped = false;
    return this.speak(this.part.fala);
  }

  private bloom(gesture: ReachGesture | null): string[] {
    this.open.push(...this.next);
    this.made = gesture;
    this.early = null;
    this.quiet = 0;
    if (this.phase === 'livre') {
      this.helped = false;
      this.left = this.plan.abrirMs;
      return [];
    }
    this.phase = 'abriu';
    return this.speak(this.plan.passos[this.step]!.abriu, this.plan.olharMs);
  }

  private speak(line: string, after = 0): string[] {
    this.left = (this.lengths[line] ?? 0) + after;
    return [line];
  }
}
