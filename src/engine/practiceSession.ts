import type { MotionConfig, MotionEvent, MotionType } from '../motion/types';

/** Ordem dos cinco movimentos. "Ir para os lados" vale um movimento com dois lados. */
export const PRACTICE_STEPS = [
  'ARMS_RAISED', 'BODY_CROUCHED', 'LEAN_LEFT', 'LEAN_RIGHT', 'ARMS_EXTENDED', 'ARMS_OPEN',
] as const satisfies readonly MotionType[];
export type PoseMotion = (typeof PRACTICE_STEPS)[number];

export type Outcome = 'sem-ajuda' | 'com-ajuda' | 'seguimos-juntos';

export interface StepResult {
  type: MotionType;
  outcome: Outcome;
  /** Tempo de jogo até a resposta, sem contar pausas. */
  ms: number;
  assist: number;
}

export type Cue =
  | { kind: 'convite' | 'repetir' | 'demonstrar' | 'facilitar' | 'celebrar' | 'seguir'; type: MotionType }
  | { kind: 'fim' };

export interface PracticeState {
  index: number;
  type: MotionType | null;
  phase: 'tentando' | 'celebrando' | 'fim';
  /** Ajuda dada nesta etapa, começando em 0. */
  level: number;
  results: StepResult[];
}

const LEVEL_CUES = ['convite', 'repetir', 'demonstrar', 'facilitar'] as const;

/**
 * Convida, espera, simplifica, demonstra de novo, facilita e, se preciso, segue em frente.
 * Não existe resultado de erro. Puro: recebe tempo e eventos, devolve falas a dizer.
 */
export class PracticeSession {
  private index = 0;
  private phase: PracticeState['phase'] = 'tentando';
  private level = 0;
  private inLevel = 0;
  private inStep = 0;
  private started = false;
  private results: StepResult[] = [];

  constructor(
    private readonly cfg: MotionConfig['practice'],
    private readonly steps: readonly MotionType[] = PRACTICE_STEPS,
  ) {}

  get state(): PracticeState {
    return {
      index: this.index,
      type: this.steps[this.index] ?? null,
      phase: this.phase,
      level: this.level,
      results: [...this.results],
    };
  }

  /** `tracking` falso (câmera perdeu a criança) ou pausa: o tempo não anda. */
  tick(dt: number, tracking: boolean): Cue[] {
    const type = this.steps[this.index];
    if (this.phase === 'fim' || !type || !tracking) return [];
    if (!this.started) {
      this.started = true;
      return [{ kind: 'convite', type }];
    }
    this.inLevel += dt;
    if (this.phase === 'celebrando') {
      return this.inLevel >= this.cfg.celebrateMs ? this.next() : [];
    }
    this.inStep += dt;
    if (this.inLevel < (this.cfg.levelMs[this.level] ?? 9000)) return [];
    this.inLevel = 0;
    if (this.level < LEVEL_CUES.length - 1) {
      this.level++;
      return [{ kind: LEVEL_CUES[this.level]!, type }];
    }
    return this.finishStep('seguimos-juntos');
  }

  onMotion(event: MotionEvent): Cue[] {
    if (!this.started || this.phase !== 'tentando') return [];
    if (event.phase !== 'start' || event.type !== this.steps[this.index]) return [];
    return this.finishStep(this.level === 0 ? 'sem-ajuda' : 'com-ajuda');
  }

  /** A criança fez parte do movimento: o tempo de espera recomeça, sem oferecer ajuda à toa. */
  keepGoing() {
    if (this.phase === 'tentando') this.inLevel = 0;
  }

  /** O adulto pode seguir a qualquer momento. */
  skip(): Cue[] {
    if (this.phase !== 'tentando') return [];
    this.started = true;
    return this.finishStep('seguimos-juntos');
  }

  private finishStep(outcome: Outcome): Cue[] {
    const type = this.steps[this.index]!;
    this.results.push({ type, outcome, ms: Math.round(this.inStep), assist: this.level });
    this.phase = 'celebrando';
    this.inLevel = 0;
    return [{ kind: outcome === 'seguimos-juntos' ? 'seguir' : 'celebrar', type }];
  }

  private next(): Cue[] {
    this.index++;
    this.level = 0;
    this.inLevel = 0;
    this.inStep = 0;
    const type = this.steps[this.index];
    if (!type) {
      this.phase = 'fim';
      return [{ kind: 'fim' }];
    }
    this.phase = 'tentando';
    return [{ kind: 'convite', type }];
  }
}
