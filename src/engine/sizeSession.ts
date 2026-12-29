import type { MotionType } from '../motion/types';

export type Size = 'grande' | 'pequena';
export interface SizePlan {
  respiroMs: number;
  dancaMs: number;
  lembrarMs: number;
  convite: string;
  respostas: Readonly<Record<Size, string>>;
  /** Primeiro os dois amigos, que se copiam; depois os pares, em que as duas escolhas valem. */
  amigos: readonly { tamanho: string; convite: string; resposta: string }[];
  pares: readonly { fala: string }[];
}

/** `escolhida`: a resposta já apareceu na tela e o amigo está falando dela. */
export type SizePhase = 'contando' | 'esperando' | 'escolhida' | 'fim';
export interface SizeState { phase: SizePhase; step: number; chosen: Size | null }

const REMIND = 'jar.tamanho.junto';
const BYE = 'jar.tamanho.fim';
const SIZE_OF: Partial<Record<MotionType, Size>> = { ARMS_RAISED: 'grande', BODY_CROUCHED: 'pequena' };

/**
 * Grande e pequeno. Copia os dois amigos e depois escolhe entre pares; nenhuma escolha é errada.
 * Espera sem limite. Puro: recebe tempo e gestos, devolve falas.
 */
export class SizeSession {
  private phase: SizePhase = 'contando';
  private step = 0;
  private chosen: Size | null = null;
  private started = false;
  private left = 0;
  private quiet = 0;
  private reminders = 0;

  constructor(private readonly plan: SizePlan, private readonly lengths: Readonly<Record<string, number>>) {}

  get state(): SizeState {
    return { phase: this.phase, step: this.step, chosen: this.chosen };
  }

  /** O movimento da vez. Nos pares valem dois, e a câmera não deve preferir nenhum. */
  get wanted(): MotionType | null {
    const friend = this.friend;
    if (this.phase !== 'esperando' || !friend) return null;
    return friend.tamanho === 'grande' ? 'ARMS_RAISED' : 'BODY_CROUCHED';
  }

  tick(ms: number): string[] {
    if (this.phase === 'fim') return [];
    if (!this.started) {
      this.started = true;
      return this.present();
    }
    this.left -= ms;
    if (this.left > 0) return [];
    if (this.phase === 'contando') return this.invite(this.plan.convite);
    if (this.phase === 'escolhida') {
      this.step++;
      return this.step < this.plan.amigos.length + this.plan.pares.length ? this.present() : this.end();
    }
    this.quiet += ms;
    if (this.quiet < this.plan.lembrarMs) return [];
    // Com um amigo só há um gesto, e "pode escolher" confundiria: repete o convite dele.
    return this.remind(!this.friend && this.reminders++ % 2 === 0 ? REMIND : this.invitation);
  }

  onMotion(type: MotionType): string[] {
    const size = SIZE_OF[type];
    return size ? this.choose(size) : [];
  }

  /** Com o corpo, ou com as setas e o OK. */
  choose(size: Size): string[] {
    const friend = this.friend;
    if (this.phase !== 'esperando' || (friend && friend.tamanho !== size)) return [];
    this.phase = 'escolhida';
    this.chosen = size;
    const line = friend?.resposta ?? this.plan.respostas[size];
    this.left = (this.lengths[line] ?? 0) + (friend ? this.plan.respiroMs : this.plan.dancaMs);
    return [line];
  }

  /** Depois de uma pausa, repete o convite que ficou no ar. */
  again(): string[] {
    return this.phase === 'esperando' ? this.remind(this.invitation) : [];
  }

  end(): string[] {
    if (this.phase === 'fim') return [];
    this.phase = 'fim';
    return [BYE];
  }

  private get friend() {
    return this.plan.amigos[this.step];
  }

  private get invitation() {
    return this.friend?.convite ?? this.plan.convite;
  }

  private present(): string[] {
    this.chosen = null;
    this.reminders = 0;
    if (this.friend) return this.invite(this.friend.convite);
    const { fala } = this.plan.pares[this.step - this.plan.amigos.length]!;
    this.phase = 'contando';
    this.left = (this.lengths[fala] ?? 0) + this.plan.respiroMs;
    return [fala];
  }

  private invite(line: string): string[] {
    this.phase = 'esperando';
    return this.remind(line);
  }

  private remind(line: string): string[] {
    this.quiet = 0;
    this.left = this.lengths[line] ?? 0;
    return [line];
  }
}
