/** Orquestra do Bosque. Só conhece quem está tocando e o tempo; não sabe de som, tela nem câmera. */
export type Instrument = 'xilofone' | 'tambor' | 'flauta' | 'violao';
export type OrchestraLine = 'mus.orq.intro' | 'mus.orq.abaixar' | `mus.orq.${Instrument}` | 'mus.orq.convite' | 'mus.orq.silencio' | 'mus.orq.fim';
/** Quantos amigos tocam juntos. Quem escolhe é o adulto. */
export type Together = 1 | 2 | 3;

export interface OrchestraTimes {
  conviteMs: number;
  totalMs: number;
  /** Folga depois de cada fala. */
  respiroMs: number;
}

export interface OrchestraState {
  over: boolean;
  /** Pedras cujos amigos estão tocando, de quem chegou antes para quem chegou depois. */
  playing: readonly number[];
}

export class OrchestraSession {
  private playing: readonly number[] = [];
  private over = false;
  private started = false;
  private elapsed = 0;
  private quiet = 0;
  /** Quanto falta para a fala atual terminar. */
  private talking = 0;
  private tip: boolean;
  private readonly introduced = new Set<number>();

  constructor(
    private readonly instruments: readonly Instrument[],
    private readonly together: Together,
    private readonly times: OrchestraTimes,
    private readonly lengths: Readonly<Record<string, number>>,
    camera: boolean,
  ) {
    // Abaixar para fazer silêncio só existe com a câmera.
    this.tip = camera;
  }

  get state(): OrchestraState {
    return { over: this.over, playing: this.playing };
  }

  tick(ms: number): OrchestraLine[] {
    if (this.over) return [];
    if (!this.started) {
      this.started = true;
      return [this.say('mus.orq.intro')];
    }
    this.elapsed += ms;
    this.quiet += ms;
    this.talking = Math.max(0, this.talking - ms);
    if (this.elapsed >= this.times.totalMs) return this.end();
    if (this.tip && this.talking === 0) {
      this.tip = false;
      return [this.say('mus.orq.abaixar')];
    }
    if (this.quiet < this.times.conviteMs) return [];
    this.quiet = 0;
    return [this.say('mus.orq.convite')];
  }

  /** Chama um amigo. Com a roda cheia, quem chegou primeiro descansa. Chamar quem já toca não muda nada. */
  call(stone: number): OrchestraLine[] {
    if (this.over) return [];
    this.quiet = 0;
    if (this.playing.includes(stone)) return [];
    this.playing = [...this.playing, stone].slice(-this.together);
    // Uma fala não corta a outra: a apresentação fica para a próxima vez.
    if (this.introduced.has(stone) || this.talking > 0) return [];
    this.introduced.add(stone);
    return [this.say(`mus.orq.${this.instruments[stone]!}`)];
  }

  hush(): OrchestraLine[] {
    if (this.over || this.playing.length === 0) return [];
    this.playing = [];
    this.quiet = 0;
    this.tip = false;
    return [this.say('mus.orq.silencio')];
  }

  /** Depois de uma pausa, a música volta como estava. */
  again(): OrchestraLine[] {
    if (!this.started || this.over) return [];
    this.quiet = 0;
    return [this.say('mus.orq.convite')];
  }

  /** O adulto encerra quando quiser. */
  end(): OrchestraLine[] {
    if (this.over) return [];
    this.over = true;
    this.playing = [];
    return [this.say('mus.orq.fim')];
  }

  private say(line: OrchestraLine): OrchestraLine {
    this.talking = (this.lengths[line] ?? 2000) + this.times.respiroMs;
    return line;
  }
}

/** Volume de cada camada. Mais amigos juntos não deixam a música mais alta. */
export const mix = (playing: readonly number[], count: number): number[] =>
  Array.from({ length: count }, (_, i) => (playing.includes(i) ? 1 / Math.sqrt(playing.length) : 0));
