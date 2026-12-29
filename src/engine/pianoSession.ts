/** Piano do Bosque. Só conhece teclas e tempo; quem pisou, tocou ou apertou não importa aqui. */
export type PianoMode = 'livre' | 'guiado' | 'jardim';
export type PianoPhase = 'falando' | 'mostrando' | 'convidando' | 'respirando' | 'livre' | 'fim';

export interface PianoTimes {
  notaMs: number;
  respiroMs: number;
  /** De quanto em quanto tempo o amigo mostra a tecla de novo. */
  lembrarMs: number;
  livreConviteMs: number;
  livreMs: number;
  /** No jardim, com tantas notas, o passarinho vem ver as flores. */
  visitaNotas: number;
}

export type PianoLine = 'mus.livre.intro' | 'mus.livre.convite' | 'mus.guiado.intro' | 'mus.guiado.convite' | 'mus.guiado.repetir' | 'mus.guiado.outra' | 'mus.musica.intro' | 'mus.musica.repetir' | 'mus.musica.ouvir' | 'mus.fim' | 'mus.jardim.intro' | 'mus.jardim.convite' | 'mus.jardim.passarinho' | 'mus.jardim.fim';
/** Sem `hz`, soa a nota da própria tecla. `amigo` é a nota da demonstração; `crianca`, a de quem brinca. */
export type PianoCue = { tipo: 'fala'; fala: PianoLine } | { tipo: 'nota'; tecla: number; quem: 'amigo' | 'crianca'; hz?: number };

export interface PianoState {
  phase: PianoPhase;
  phrase: number;
  step: number;
  /** Tecla que brilha à espera. Nunca há hora certa. */
  target: number | null;
  notes: number;
}

export class PianoSession {
  private phase: PianoPhase = 'falando';
  private phrase = 0;
  private step = 0;
  private elapsed = 0;
  private quiet = 0;
  private notes = 0;
  private started = false;

  constructor(
    private readonly mode: PianoMode,
    private readonly phrases: readonly (readonly number[])[],
    private readonly times: PianoTimes,
    /** Duração de cada fala gravada, para a demonstração não passar por cima dela. */
    private readonly lengths: Readonly<Record<string, number>>,
  ) {}

  get state(): PianoState {
    const waiting = this.phase === 'convidando';
    return { phase: this.phase, phrase: this.phrase, step: this.step, target: waiting ? this.notesOf()[this.step]! : null, notes: this.notes };
  }

  tick(ms: number): PianoCue[] {
    if (!this.started) {
      this.started = true;
      if (this.mode === 'guiado') return this.speak('mus.guiado.intro');
      this.phase = 'livre';
      return [this.line(this.mode === 'jardim' ? 'mus.jardim.intro' : 'mus.livre.intro')];
    }
    this.elapsed += ms;
    this.quiet += ms;
    switch (this.phase) {
      case 'livre':
        if (this.elapsed >= this.times.livreMs) return this.end();
        if (this.quiet < this.times.livreConviteMs) return [];
        this.quiet = 0;
        return [this.freeInvite()];
      case 'falando':
        return this.elapsed >= this.wait ? this.show() : [];
      case 'mostrando': {
        if (this.elapsed < this.times.notaMs) return [];
        this.elapsed = 0;
        this.step++;
        return this.step < this.notesOf().length ? [this.demo()] : this.invite();
      }
      case 'convidando':
        if (this.quiet < this.times.lembrarMs) return [];
        this.quiet = 0;
        return [this.line('mus.guiado.repetir')];
      case 'respirando':
        if (this.elapsed < this.times.respiroMs) return [];
        if (this.phrase + 1 >= this.phrases.length) return this.end();
        this.phrase++;
        return this.speak('mus.guiado.outra');
      case 'fim':
        return [];
    }
  }

  /** Toda tecla toca, sempre. No modo guiado, a que brilha também faz a música andar. */
  press(key: number): PianoCue[] {
    if (this.phase === 'fim') return [];
    this.quiet = 0;
    this.notes++;
    const note: PianoCue = { tipo: 'nota', tecla: key, quem: 'crianca' };
    if (this.phase === 'convidando' && key === this.state.target) this.advance();
    return this.mode === 'jardim' && this.notes === this.times.visitaNotas ? [note, this.line('mus.jardim.passarinho')] : [note];
  }

  /** O adulto segue adiante sem a tecla ter sido tocada. */
  skip(): PianoCue[] {
    if (this.mode !== 'guiado' || this.phase === 'respirando') return this.end();
    if (this.phase === 'fim') return [];
    this.phase = 'respirando';
    this.elapsed = 0;
    return [];
  }

  /** Depois de uma pausa, o amigo mostra de novo a mesma musiquinha. */
  again(): PianoCue[] {
    this.quiet = 0;
    if (!this.started || this.phase === 'fim') return [];
    if (this.mode !== 'guiado') return [this.freeInvite()];
    return this.phase === 'respirando' ? [] : this.speak('mus.guiado.intro');
  }

  private wait = 0;
  private notesOf = () => this.phrases[this.phrase]!;
  private line = (fala: PianoLine): PianoCue => ({ tipo: 'fala', fala });
  private freeInvite = () => this.line(this.mode === 'jardim' ? 'mus.jardim.convite' : 'mus.livre.convite');
  private demo = (): PianoCue => ({ tipo: 'nota', tecla: this.notesOf()[this.step]!, quem: 'amigo' });

  private advance() {
    this.step++;
    if (this.step < this.notesOf().length) return;
    this.phase = 'respirando';
    this.elapsed = 0;
  }

  private speak(fala: PianoLine): PianoCue[] {
    this.phase = 'falando';
    this.elapsed = 0;
    this.wait = (this.lengths[fala] ?? 1500) + 200;
    return [this.line(fala)];
  }

  private show(): PianoCue[] {
    this.phase = 'mostrando';
    this.step = 0;
    this.elapsed = 0;
    return [this.demo()];
  }

  private invite(): PianoCue[] {
    this.phase = 'convidando';
    this.step = 0;
    this.quiet = 0;
    return [this.line('mus.guiado.convite')];
  }

  private end(): PianoCue[] {
    this.phase = 'fim';
    return [this.line(this.mode === 'jardim' ? 'mus.jardim.fim' : 'mus.fim')];
  }
}
