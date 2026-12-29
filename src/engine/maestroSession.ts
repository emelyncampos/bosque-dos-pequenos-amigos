/** Maestro Mirim. Braços para cima chamam a música; para baixo, ela abaixa e descansa. Não sabe de som, tela nem câmera. */
export type MaestroLine = `mus.maestro.${'intro' | 'abaixar' | 'todos' | 'silencio' | 'convite' | 'fim'}`;
export type MaestroVolume = 'silencio' | 'suave' | 'cheio';

export interface MaestroTimes {
  /** Sem a câmera, o gesto acaba sozinho depois deste tempo. */
  soltaMs: number;
  /** Quanto a música continua baixinha antes de parar: ninguém precisa segurar os braços no alto. */
  suaveMs: number;
  conviteMs: number;
  totalMs: number;
  /** Folga depois de cada fala. */
  respiroMs: number;
}

export interface MaestroState {
  over: boolean;
  volume: MaestroVolume;
  /** Amigos na roda, de quem entrou antes para quem entrou depois. */
  playing: readonly number[];
}

export class MaestroSession {
  private volume: MaestroVolume = 'silencio';
  private playing: readonly number[] = [];
  private over = false;
  private started = false;
  /** Os braços continuam no alto, vistos pela câmera. */
  private held = false;
  private first = 0;
  private elapsed = 0;
  private since = 0;
  private talking = 0;
  private readonly told = new Set<MaestroLine>();

  constructor(
    private readonly friends: number,
    private readonly times: MaestroTimes,
    private readonly lengths: Readonly<Record<string, number>>,
  ) {}

  get state(): MaestroState {
    return { over: this.over, volume: this.volume, playing: this.playing };
  }

  tick(ms: number): MaestroLine[] {
    if (this.over) return [];
    if (!this.started) {
      this.started = true;
      return [this.say('mus.maestro.intro')];
    }
    this.elapsed += ms;
    this.since += ms;
    this.talking = Math.max(0, this.talking - ms);
    if (this.elapsed >= this.times.totalMs) return this.end();
    if (this.volume === 'cheio') {
      if (!this.held && this.since >= this.times.soltaMs) return this.lower();
      return this.once('mus.maestro.abaixar');
    }
    if (this.volume === 'suave') return this.since >= this.times.suaveMs ? this.rest() : [];
    if (this.since < this.times.conviteMs) return [];
    this.since = 0;
    return [this.say('mus.maestro.convite')];
  }

  /** Cada vez que os braços sobem, mais um amigo entra. `held`: a câmera vai avisar quando descerem. */
  raise(held: boolean): MaestroLine[] {
    if (this.over) return [];
    this.held = held;
    this.since = 0;
    this.volume = 'cheio';
    if (this.playing.length === this.friends) return [];
    this.playing = [...this.playing, (this.first + this.playing.length) % this.friends];
    return this.playing.length === this.friends ? this.once('mus.maestro.todos') : [];
  }

  /** Primeiro a música fica baixinha; abaixar de novo faz silêncio. */
  lower(): MaestroLine[] {
    this.held = false;
    if (this.over || this.volume === 'silencio') return [];
    // Quem já abaixou sozinha não precisa da dica.
    this.told.add('mus.maestro.abaixar');
    if (this.volume === 'suave') return this.rest();
    this.volume = 'suave';
    this.since = 0;
    return [];
  }

  /** Depois de uma pausa, a música volta baixinha, à espera dos braços. */
  again(): MaestroLine[] {
    if (!this.started || this.over) return [];
    this.held = false;
    if (this.volume === 'cheio') this.volume = 'suave';
    this.since = 0;
    return [this.say('mus.maestro.convite')];
  }

  /** O adulto encerra quando quiser. */
  end(): MaestroLine[] {
    if (this.over) return [];
    this.over = true;
    this.volume = 'silencio';
    this.playing = [];
    return [this.say('mus.maestro.fim')];
  }

  /** A música descansa. Da próxima vez, outro amigo começa. */
  private rest(): MaestroLine[] {
    this.volume = 'silencio';
    this.playing = [];
    this.first = (this.first + 1) % this.friends;
    this.since = 0;
    return this.once('mus.maestro.silencio');
  }

  /** Falas de uma vez só, que nunca cortam outra. */
  private once(line: MaestroLine): MaestroLine[] {
    if (this.told.has(line) || this.talking > 0) return [];
    this.told.add(line);
    return [this.say(line)];
  }

  private say(line: MaestroLine): MaestroLine {
    this.talking = (this.lengths[line] ?? 2000) + this.times.respiroMs;
    return line;
  }
}
