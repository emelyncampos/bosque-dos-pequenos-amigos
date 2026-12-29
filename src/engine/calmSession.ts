/** Cantinho do Sossego. Só o tempo passa: nada espera resposta, conta ou mede. */
export type LeafLine = `sos.folha.${'intro' | 'sobe' | 'desce' | 'maos' | 'olhar' | 'fim'}`;
export interface LeafPlan {
  cicloMs: number;
  ciclos: number;
  falas: readonly { ciclo: number; sobe?: string; desce?: string }[];
}

/** A folhinha sobe e desce sozinha. As mãos podem ir junto, ou não. */
export class LeafSession {
  private elapsed = 0;
  private started = false;
  private over = false;
  private half = -1;

  constructor(private readonly plan: LeafPlan, private readonly introMs: number) {}

  /** `height` vai de 0, pousada, a 1, no alto. Sai e chega devagar. */
  get state() {
    const t = Math.max(0, this.elapsed - this.introMs) / this.plan.cicloMs;
    return { over: this.over, height: this.over ? 0 : (1 - Math.cos(t * 2 * Math.PI)) / 2, rising: t % 1 < 0.5 };
  }

  tick(ms: number): LeafLine[] {
    if (this.over) return [];
    if (!this.started) {
      this.started = true;
      return ['sos.folha.intro'];
    }
    this.elapsed += ms;
    const t = this.elapsed - this.introMs;
    if (t < 0) return [];
    if (t >= this.plan.cicloMs * this.plan.ciclos) return this.end();
    const half = Math.floor((t / this.plan.cicloMs) * 2);
    if (half === this.half) return [];
    this.half = half;
    const lines = this.plan.falas.find((f) => f.ciclo === half >> 1);
    const line = half % 2 === 0 ? lines?.sobe : lines?.desce;
    return line ? [line as LeafLine] : [];
  }

  end(): LeafLine[] {
    if (this.over) return [];
    this.over = true;
    return ['sos.folha.fim'];
  }
}

export type Nature = 'chuva' | 'vento' | 'passaros' | 'riacho';
export type SoundLine = `sos.sons.${'intro' | Nature | 'outro' | 'fim'}`;
export interface SoundTimes { sozinhoMs: number; outroMs: number; totalMs: number }

/** Sons da natureza: escolher um e ficar ouvindo. */
export class SoundSession {
  private playing: Nature | null = null;
  private elapsed = 0;
  private since = 0;
  private started = false;
  private over = false;
  private invited = false;

  constructor(private readonly times: SoundTimes) {}

  get state() {
    return { over: this.over, playing: this.playing };
  }

  tick(ms: number): SoundLine[] {
    if (this.over) return [];
    if (!this.started) {
      this.started = true;
      return ['sos.sons.intro'];
    }
    this.elapsed += ms;
    this.since += ms;
    if (this.elapsed >= this.times.totalMs) return this.end();
    // Quem não escolheu também descansa.
    if (!this.playing) return this.since >= this.times.sozinhoMs ? this.choose('passaros') : [];
    if (this.invited || this.since < this.times.outroMs) return [];
    this.invited = true;
    return ['sos.sons.outro'];
  }

  choose(sound: Nature): SoundLine[] {
    if (this.over || sound === this.playing) return [];
    this.playing = sound;
    this.since = 0;
    return [`sos.sons.${sound}`];
  }

  end(): SoundLine[] {
    if (this.over) return [];
    this.over = true;
    this.playing = null;
    return ['sos.sons.fim'];
  }
}

export type Friend = 'raposa' | 'ursinho' | 'coelhinha' | 'ourico';
export interface StoryPlan {
  respiroMs: number;
  passos: readonly { fala?: string; noite?: boolean; deita?: string }[];
}

/** Boa noite, amigos, Alongamento e Luzes: anda sozinho; passo sem fala é só para olhar. À noite, apagar uma lanterna antes da hora é só um carinho. */
export class StorySession {
  private at = -1;
  private left = 0;
  private over = false;
  private readonly out = new Set<Friend>();

  constructor(private readonly plan: StoryPlan, private readonly lengths: Readonly<Record<string, number>>) {}

  get state() {
    const told = this.over ? this.plan.passos : this.plan.passos.slice(0, this.at + 1);
    const asleep = told.flatMap((s) => (s.deita ? [s.deita as Friend] : []));
    return { over: this.over, step: Math.max(0, this.at), night: told.some((s) => s.noite), asleep, out: [...new Set([...asleep, ...this.out])] };
  }

  tick(ms: number): string[] {
    if (this.over) return [];
    this.left -= ms;
    if (this.at >= 0 && this.left > 0) return [];
    const next = this.plan.passos[this.at + 1];
    if (!next) {
      this.over = true;
      return [];
    }
    this.at += 1;
    this.left = (next.fala ? this.lengths[next.fala]! : 0) + this.plan.respiroMs;
    return next.fala ? [next.fala] : [];
  }

  putOut(lantern: Friend) {
    if (this.state.night) this.out.add(lantern);
  }

  end() {
    this.over = true;
  }
}
