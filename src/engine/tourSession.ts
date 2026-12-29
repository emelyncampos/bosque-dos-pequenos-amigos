/** O passeio pelo bosque: que brincadeira vem agora, quais se oferecem e quando descansar. */
export type TourScene = 'entre' | 'descanso' | 'fim';

export class TourSession {
  private queue: string[];
  private now: string | null = null;
  private done = 0;

  /** `lap` é onde o passeio parou da última vez; `total`, quantas voltas o adulto escolheu. */
  constructor(private readonly laps: readonly (readonly string[])[], private lap: number, private readonly total: number, private blocked: readonly string[] = []) {
    this.lap = lap % laps.length;
    this.queue = this.fill();
  }

  get state() {
    return { lap: this.lap, now: this.now, options: this.options() };
  }

  /** Duas para escolher. A calma do fim da volta vem sozinha. */
  private options(): readonly string[] {
    return this.queue.slice(0, this.queue.length > 2 ? 2 : 1);
  }

  private fill() {
    return this.laps[this.lap]!.filter((id) => !this.blocked.includes(id));
  }

  /** Começa a escolhida. A outra fica para mais adiante. */
  start(id: string) {
    if (!this.options().includes(id)) return;
    this.queue = this.queue.filter((q) => q !== id);
    this.now = id;
  }

  /** A brincadeira acabou ou foi pulada. Nulo quando não havia nenhuma. */
  finish(): TourScene | null {
    if (this.now === null) return null;
    this.now = null;
    if (this.queue.length > 0) return 'entre';
    this.done++;
    this.lap = (this.lap + 1) % this.laps.length;
    this.queue = this.fill();
    return this.done >= this.total ? 'fim' : 'descanso';
  }

  /** Sem câmera, saem as que só funcionam com ela, e a de agora volta para a fila. */
  block(ids: readonly string[]) {
    this.blocked = ids;
    if (this.now !== null) this.queue.unshift(this.now);
    this.now = null;
    this.queue = this.queue.filter((q) => !ids.includes(q));
  }
}

export interface WatchTimes { semGestoMs: number; semAvancoMs: number; sumiuMs: number }
export interface WatchView {
  /** A brincadeira de agora. Nula entre uma e outra. */
  playing: string | null;
  /** Só olhar já vale: ninguém é convidado para outra. */
  calm: boolean;
  /** Há um aviso na tela, como a pausa. */
  paused: boolean;
  /** Alguém fala: a criança está ouvindo. */
  talking: boolean;
  camera: 'desligada' | 'vendo' | 'sem-ninguem';
}

/** Quando seguir sem o adulto: quem não participa, quem ficou presa num gesto e quem foi embora. */
export class TourWatch {
  private id: string | null = null;
  private still = 0;
  /** Só conta nas brincadeiras que avisam os avanços: as outras têm prazo próprio. */
  private stuck: number | null = null;
  private alone = 0;

  constructor(private readonly times: WatchTimes) {}

  /** Qualquer gesto, até pela metade. */
  moved() {
    this.still = 0;
  }

  /** A brincadeira avançou. */
  stepped() {
    this.stuck = 0;
  }

  tick(ms: number, { playing, calm, paused, talking, camera }: WatchView): 'outra' | 'fim' | null {
    // Entre uma e outra não há avanço a contar, mesmo que a anterior tenha durado um instante.
    // Ao entrar não se zera: o primeiro aviso já pode ter chegado.
    if (playing === null) this.stuck = null;
    if (playing !== this.id) {
      this.id = playing;
      this.still = 0;
    }
    this.alone = camera === 'sem-ninguem' ? this.alone + ms : camera === 'vendo' ? 0 : this.alone;
    if (this.alone >= this.times.sumiuMs) return this.reset('fim');
    if (playing === null || paused || camera === 'sem-ninguem') return null;
    // Aqui as falas contam: os bichinhos e as flores respondem a cada passo, mesmo sem a brincadeira avançar.
    if (this.stuck !== null) this.stuck += ms;
    if (camera === 'vendo' && !calm && !talking) this.still += ms;
    return (this.stuck ?? 0) >= this.times.semAvancoMs || this.still >= this.times.semGestoMs ? this.reset('outra') : null;
  }

  private reset<T>(result: T): T {
    this.still = 0;
    this.stuck = null;
    this.alone = 0;
    return result;
  }
}
