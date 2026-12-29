/** Eco Musical. O amigo toca, a criança responde. Só conhece batidas e tempo; pé, braço ou botão não importa aqui. */
export type EcoPhase = 'falando' | 'tocando' | 'escutando' | 'respondendo' | 'fim';
export type EcoLine = 'mus.eco.intro' | 'mus.eco.corpo' | 'mus.eco.escuta' | 'mus.eco.convite' | 'mus.eco.igual' | 'mus.eco.outro' | 'mus.eco.repetir' | 'mus.eco.fim';
export type EcoCue = { tipo: 'fala'; fala: EcoLine } | { tipo: 'nota'; quem: 'amigo' | 'crianca' };

export interface EcoRound { batidas: readonly number[] }
export interface EcoTimes {
  /** Entre a última batida do amigo e o convite. */
  folgaMs: number;
  /** Silêncio que encerra a resposta. */
  janelaMs: number;
  /** Quem não para de tocar também recebe uma resposta. */
  respostaMs: number;
  lembrarMs: number;
  lembretes: number;
  /** Quem responde antes do convite também é ouvido, a partir daqui, contado da última batida do amigo. */
  adiantadaMs: number;
  /** O pé e a mão do mesmo gesto são uma batida só. */
  juntasMs: number;
  respiroMs: number;
}
/** `friend` e `child` são as batidas já tocadas nesta rodada. */
export interface EcoState { phase: EcoPhase; round: number; friend: number; child: number }

export class EcoSession {
  private phase: EcoPhase = 'falando';
  private round = 0;
  private friend = 0;
  private child = 0;
  private elapsed = 0;
  private quiet = 0;
  private answering = 0;
  private sinceTap = Infinity;
  private reminders = 0;
  private started = false;
  private lines: EcoLine[] = [];
  private wait = 0;

  constructor(
    private readonly rounds: readonly EcoRound[],
    private readonly times: EcoTimes,
    /** Duração de cada fala gravada, para o amigo não tocar por cima dela. */
    private readonly lengths: Readonly<Record<string, number>>,
    private readonly camera: boolean,
  ) {}

  get state(): EcoState {
    return { phase: this.phase, round: this.round, friend: this.friend, child: this.child };
  }

  tick(ms: number): EcoCue[] {
    if (!this.started) {
      this.started = true;
      return this.speak('mus.eco.intro', ...(this.camera ? ['mus.eco.corpo' as const] : []), 'mus.eco.escuta');
    }
    this.elapsed += ms;
    this.quiet += ms;
    this.sinceTap += ms;
    const beats = this.rounds[this.round]!.batidas;
    switch (this.phase) {
      case 'falando':
        if (this.elapsed < this.wait) return [];
        if (this.lines.length > 0) return this.nextLine();
        this.phase = 'tocando';
        this.elapsed = 0;
        return this.beat();
      case 'tocando':
        if (this.friend < beats.length) return this.elapsed >= beats[this.friend]! ? this.beat() : [];
        if (this.elapsed < beats.at(-1)! + this.times.folgaMs) return [];
        this.phase = 'escutando';
        this.quiet = 0;
        this.answering = 0;
        return [{ tipo: 'fala', fala: 'mus.eco.convite' }];
      case 'escutando':
        if (this.child > 0) {
          this.answering += ms;
          return this.quiet >= this.times.janelaMs || this.answering >= this.times.respostaMs ? this.answer() : [];
        }
        if (this.quiet < this.times.lembrarMs) return [];
        return this.reminders++ < this.times.lembretes ? this.speak('mus.eco.repetir') : this.next();
      case 'respondendo':
        return this.elapsed >= this.wait ? this.next() : [];
      case 'fim':
        return [];
    }
  }

  /** Toda batida soa, sempre. Na vez da criança, ela também faz parte da resposta. */
  tap(): EcoCue[] {
    if (this.phase === 'fim' || this.sinceTap < this.times.juntasMs) return [];
    this.sinceTap = 0;
    const beats = this.rounds[this.round]!.batidas;
    if (this.phase === 'tocando' && this.friend === beats.length && this.elapsed >= beats.at(-1)! + this.times.adiantadaMs) {
      this.phase = 'escutando';
      this.answering = 0;
    }
    if (this.phase === 'escutando') {
      this.child++;
      this.quiet = 0;
    }
    return [{ tipo: 'nota', quem: 'crianca' }];
  }

  /** Ouvir de novo, quantas vezes quiser. */
  hear(): EcoCue[] {
    if (this.phase !== 'escutando' && this.phase !== 'respondendo') return [];
    this.reminders = 0;
    return this.speak('mus.eco.repetir');
  }

  /** O adulto segue para a próxima rodada. */
  skip(): EcoCue[] {
    return this.phase === 'fim' ? [] : this.next();
  }

  /** Depois de uma pausa, o amigo toca de novo a mesma rodada. */
  again(): EcoCue[] {
    return !this.started || this.phase === 'fim' ? [] : this.speak('mus.eco.escuta');
  }

  private beat(): EcoCue[] {
    this.friend++;
    return [{ tipo: 'nota', quem: 'amigo' }];
  }

  private speak(...lines: EcoLine[]): EcoCue[] {
    this.phase = 'falando';
    this.friend = 0;
    this.child = 0;
    this.lines = lines;
    return this.nextLine();
  }

  private nextLine(): EcoCue[] {
    const fala = this.lines.shift()!;
    this.elapsed = 0;
    this.wait = (this.lengths[fala] ?? 1500) + 250;
    return [{ tipo: 'fala', fala }];
  }

  /** Igual ou diferente, a resposta é sempre um agrado. */
  private answer(): EcoCue[] {
    const fala = this.child === this.rounds[this.round]!.batidas.length ? 'mus.eco.igual' : 'mus.eco.outro';
    this.phase = 'respondendo';
    this.elapsed = 0;
    this.wait = (this.lengths[fala] ?? 1500) + this.times.respiroMs;
    return [{ tipo: 'fala', fala }];
  }

  private next(): EcoCue[] {
    this.reminders = 0;
    if (this.round + 1 >= this.rounds.length) {
      this.phase = 'fim';
      return [{ tipo: 'fala', fala: 'mus.eco.fim' }];
    }
    this.round++;
    return this.speak('mus.eco.escuta');
  }
}
