import type { Stance } from '../motion/stance';
import type { MotionProgress } from '../motion/types';

/** O que pode valer uma pose: um movimento já conhecido ou uma leitura das pernas e das mãos. */
export type PoseSign = 'ARMS_RAISED' | 'ARMS_OPEN' | 'BODY_CROUCHED' | 'pe-no-alto' | 'pernas-abertas' | 'maos-juntas';

export interface PosePlan {
  respiroMs: number;
  /** Tempo na pose, somado, até o bosque responder. Sair e voltar continua de onde estava. */
  somarMs: number;
  lembrarMs: number;
  /** Depois da ajuda, quanto falta para o bosque responder mesmo sem reconhecer. */
  esperarMs: number;
  olharMs: number;
  valeAcimaDe: number;
  soltaAbaixoDe: number;
  falas: { oi: string; fim: string };
  poses: readonly { convite: string; resposta: string; ajuda: string; vale: readonly PoseSign[] }[];
}

export type PosePhase = 'chegando' | 'fazendo' | 'olhando' | 'fim';
/** `bloom`, de 0 a 1, é o quanto o bosque já respondeu a esta pose: só cresce. */
export interface PoseState { phase: PosePhase; pose: number; bloom: number; holding: boolean }

/** Quanto, de 0 a 1, o corpo está na pose. A melhor leitura vale sozinha: só os braços, ou só o pé. */
export function poseLevel(vale: readonly PoseSign[], progress: MotionProgress, stance: Stance | null): number {
  const of = (s: PoseSign) => (s === 'pe-no-alto' ? stance?.footUp : s === 'pernas-abertas' ? stance?.legsWide : s === 'maos-juntas' ? stance?.handsTogether : progress[s]) ?? 0;
  return Math.max(0, ...vale.map(of));
}

/**
 * Poses do bosque. Cada amigo ensina uma pose, e o bosque responde enquanto a criança está nela.
 * Sem contagem e sem erro: se não reconhecer, ajuda uma vez e responde do mesmo jeito. Puro.
 */
export class PoseSession {
  private phase: PosePhase = 'chegando';
  private pose = 0;
  private held = 0;
  private quiet = 0;
  private left = 0;
  private started = false;
  private helped = false;
  private holding = false;
  /** Ela já saiu da pose anterior: braços que ficaram para cima não fazem a próxima sozinhos. */
  private fresh = false;

  constructor(private readonly plan: PosePlan, private readonly lengths: Readonly<Record<string, number>>) {}

  get state(): PoseState {
    const full = this.phase === 'olhando' || this.phase === 'fim';
    return { phase: this.phase, pose: this.pose, bloom: full ? 1 : Math.min(1, this.held / this.plan.somarMs), holding: this.holding };
  }

  /** `level`: quanto o corpo está na pose da vez, de `poseLevel`. */
  tick(ms: number, level: number): string[] {
    if (this.phase === 'fim') return [];
    if (!this.started) {
      this.started = true;
      return this.speak(this.plan.falas.oi, this.plan.respiroMs);
    }
    this.left -= ms;
    if (this.phase === 'fazendo') return this.follow(ms, level);
    if (this.left > 0) return [];
    if (this.phase === 'olhando') {
      if (this.pose >= this.plan.poses.length - 1) return this.end();
      this.pose++;
    }
    this.phase = 'fazendo';
    this.held = this.quiet = 0;
    this.helped = this.holding = this.fresh = false;
    return this.speak(this.current.convite);
  }

  /** O OK do controle faz a pose da vez. */
  press(): string[] {
    return this.phase === 'fazendo' ? this.answer() : [];
  }

  /** Repete o convite, depois de uma pausa. */
  again(): string[] {
    if (this.phase !== 'fazendo') return [];
    this.quiet = 0;
    return this.speak(this.current.convite);
  }

  end(): string[] {
    if (this.phase === 'fim') return [];
    this.phase = 'fim';
    this.holding = false;
    return [this.plan.falas.fim];
  }

  private follow(ms: number, level: number): string[] {
    const talking = this.left > 0;
    this.holding = level >= (this.holding ? this.plan.soltaAbaixoDe : this.plan.valeAcimaDe);
    if (!this.holding || !talking) this.fresh = true;
    if (!this.fresh) this.holding = false;
    if (this.holding) {
      this.held += ms;
      this.quiet = 0;
      return !talking && this.held >= this.plan.somarMs ? this.answer() : [];
    }
    if (talking) return [];
    this.quiet += ms;
    if (!this.helped && this.quiet >= this.plan.lembrarMs) {
      this.helped = true;
      this.quiet = 0;
      return this.speak(this.current.ajuda);
    }
    return this.helped && this.quiet >= this.plan.esperarMs ? this.answer() : [];
  }

  private get current() {
    return this.plan.poses[this.pose]!;
  }

  private answer(): string[] {
    this.phase = 'olhando';
    return this.speak(this.current.resposta, this.plan.olharMs);
  }

  private speak(line: string, after = 0): string[] {
    this.left = (this.lengths[line] ?? 0) + after;
    return [line];
  }
}
