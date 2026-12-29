export type BridgeGesture = 'ARMS_OPEN' | 'LEAN_LEFT' | 'LEAN_RIGHT';
export type Traveler = 'ourico' | 'coelhinha' | 'ursinho' | 'crianca';

export interface BridgePlan {
  respiroMs: number;
  lembrarMs: number;
  /** Depois do convite repetido, quanto falta para atravessar mesmo sem reconhecer. */
  esperarMs: number;
  andarMs: number;
  chegarMs: number;
  falas: { oi: string; ajuda: string; fim: string };
  travessias: readonly { quem: Traveler; chegou: string; passos: readonly { fala?: string; gestos: readonly BridgeGesture[] }[] }[];
}

export type BridgePhase = 'chegando' | 'pedindo' | 'andando' | 'chegou' | 'fim';
export interface BridgeState {
  phase: BridgePhase;
  /** Qual travessia. Quem vem antes já está do outro lado. */
  turn: number;
  step: number;
  who: Traveler;
  /** Quanto da ponte já passou, de 0 a 1. */
  along: number;
  /** O gesto que levou quem está na ponte adiante. */
  made: BridgeGesture | null;
}

/**
 * Ponte do riacho: os amigos atravessam um de cada vez, com a ajuda dos braços e do balanço da criança, e no fim ela atravessa.
 * Ninguém cai, e sem reconhecer a travessia continua do mesmo jeito. Puro: recebe tempo e gestos, devolve falas.
 */
export class BridgeSession {
  private phase: BridgePhase = 'chegando';
  private turn = 0;
  private step = 0;
  private along = 0;
  private made: BridgeGesture | null = null;
  private left = 0;
  private quiet = 0;
  private started = false;
  private helped = false;
  /** Fez junto antes de a fala acabar: vale assim que ela acabar. */
  private early: BridgeGesture | null = null;

  constructor(private readonly plan: BridgePlan, private readonly lengths: Readonly<Record<string, number>>) {}

  get state(): BridgeState {
    return { phase: this.phase, turn: this.turn, step: this.step, who: this.now.quem, along: this.along, made: this.made };
  }

  /** O gesto que ajuda agora. */
  get wanted(): BridgeGesture | null {
    return this.phase === 'pedindo' ? this.now.passos[this.step]!.gestos[0] ?? null : null;
  }

  tick(ms: number): string[] {
    if (this.phase === 'fim') return [];
    if (!this.started) {
      this.started = true;
      return this.speak(this.plan.falas.oi, this.plan.respiroMs);
    }
    this.left -= ms;
    if (this.left > 0) return [];
    if (this.phase === 'chegando') return this.ask();
    if (this.phase === 'andando') return this.walked();
    if (this.phase === 'chegou') return this.nextTurn();
    if (!this.wanted || this.early) return this.walk(this.early);
    this.quiet += ms;
    if (!this.helped && this.quiet >= this.plan.lembrarMs) {
      this.helped = true;
      this.quiet = 0;
      return this.speak(this.plan.falas.ajuda);
    }
    return this.helped && this.quiet >= this.plan.esperarMs ? this.walk(null) : [];
  }

  /** Um gesto da criança, pela câmera ou pelo controle. */
  move(gesture: BridgeGesture): string[] {
    if (this.phase !== 'pedindo' || !this.now.passos[this.step]!.gestos.includes(gesture)) return [];
    if (this.left <= 0) return this.walk(gesture);
    this.early = gesture;
    return [];
  }

  /** O OK faz o gesto da vez. */
  press(): string[] {
    return this.wanted ? this.move(this.wanted) : [];
  }

  /** Repete o convite, depois de uma pausa. */
  again(): string[] {
    if (this.phase !== 'pedindo') return [];
    this.quiet = 0;
    const line = [...this.now.passos.slice(0, this.step + 1)].reverse().find((p) => p.fala)?.fala;
    return line ? this.speak(line) : [];
  }

  end(): string[] {
    if (this.phase === 'fim') return [];
    this.phase = 'fim';
    this.turn = this.plan.travessias.length - 1;
    this.along = 1;
    return [this.plan.falas.fim];
  }

  private get now() {
    return this.plan.travessias[this.turn]!;
  }

  private ask(): string[] {
    this.phase = 'pedindo';
    this.made = this.early = null;
    this.quiet = this.left = 0;
    this.helped = false;
    const { fala } = this.now.passos[this.step]!;
    return fala ? this.speak(fala) : [];
  }

  private walk(gesture: BridgeGesture | null): string[] {
    this.phase = 'andando';
    this.made = gesture;
    this.early = null;
    this.along = (this.step + 1) / this.now.passos.length;
    this.left = this.plan.andarMs;
    return [];
  }

  private walked(): string[] {
    if (++this.step < this.now.passos.length) return this.ask();
    this.step--;
    this.phase = 'chegou';
    return this.speak(this.now.chegou, this.plan.chegarMs);
  }

  private nextTurn(): string[] {
    if (this.turn + 1 >= this.plan.travessias.length) return this.end();
    this.turn++;
    this.step = 0;
    this.along = 0;
    return this.ask();
  }

  private speak(line: string, after = 0): string[] {
    this.left = (this.lengths[line] ?? 0) + after;
    return [line];
  }
}
