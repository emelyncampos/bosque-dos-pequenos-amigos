import type { PianoCue, PianoLine, PianoPhase, PianoState } from './pianoSession';

/** Uma música inteira, um pulo por nota, sem hora certa. No fim, o amigo toca tudo o que ela fez. */
export interface SongNote { hz: number; tecla: number; tempos: number }
export interface SongTimes { lembrarMs: number; respiroMs: number }

const SCALE: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** Das mais graves às mais agudas, da esquerda para a direita. A mesma nota fica sempre na mesma pedra. */
export function readSong(phrases: readonly string[], keys: number): SongNote[] {
  const notes = phrases.join(' ').split(' ').map((t) => {
    const [, name, octave, beats] = /^([A-G])(\d)(?::([\d.]+))?$/.exec(t) ?? [];
    if (!name) throw new Error(`Nota desconhecida: ${t}`);
    return { pitch: SCALE[name]! + 12 * (Number(octave) + 1), tempos: Number(beats ?? 1) };
  });
  const pitches = [...new Set(notes.map((n) => n.pitch))].sort((a, b) => a - b);
  return notes.map(({ pitch, tempos }) => ({
    hz: 440 * 2 ** ((pitch - 69) / 12), tempos, tecla: Math.floor((pitches.indexOf(pitch) * keys) / pitches.length),
  }));
}

export class SongSession {
  private phase: PianoPhase = 'convidando';
  private step = 0;
  private elapsed = 0;
  private wait = 0;
  private notes = 0;
  private started = false;

  constructor(
    private readonly song: readonly SongNote[],
    private readonly beatMs: number,
    private readonly times: SongTimes,
    private readonly lengths: Readonly<Record<string, number>>,
  ) {}

  get state(): PianoState {
    return { phase: this.phase, phrase: 0, step: this.step, target: this.phase === 'convidando' ? this.song[this.step]!.tecla : null, notes: this.notes };
  }

  tick(ms: number): PianoCue[] {
    // A pedra já brilha durante a fala: quem tem pressa de pular pode.
    if (!this.started) {
      this.started = true;
      return [this.line('mus.musica.intro')];
    }
    this.elapsed += ms;
    switch (this.phase) {
      case 'convidando':
        if (this.elapsed < this.times.lembrarMs) return [];
        this.elapsed = 0;
        return [this.line('mus.musica.repetir')];
      case 'respirando':
        return this.elapsed >= this.times.respiroMs ? this.listen() : [];
      case 'falando':
        return this.elapsed >= this.wait ? this.play(0) : [];
      case 'mostrando':
        // O que sobrou do tempo segue para a próxima nota, para o ritmo não atrasar.
        if (this.elapsed < this.wait) return [];
        return this.step + 1 < this.song.length ? this.play(this.elapsed - this.wait, this.step + 1) : this.end();
      default:
        return [];
    }
  }

  /** A pedra que brilha toca a próxima nota da música. As outras tocam o som delas. */
  press(key: number): PianoCue[] {
    if (this.phase === 'fim') return [];
    this.notes++;
    if (this.phase !== 'convidando') return [{ tipo: 'nota', tecla: key, quem: 'crianca' }];
    this.elapsed = 0;
    const next = this.song[this.step]!;
    if (key !== next.tecla) return [{ tipo: 'nota', tecla: key, quem: 'crianca' }];
    if (this.step + 1 < this.song.length) this.step++;
    else this.phase = 'respirando';
    return [{ tipo: 'nota', tecla: key, quem: 'crianca', hz: next.hz }];
  }

  skip(): PianoCue[] {
    return this.phase === 'fim' ? [] : this.end();
  }

  /** Depois de uma pausa, a música continua de onde estava; ouvir recomeça. */
  again(): PianoCue[] {
    if (!this.started || this.phase === 'fim' || this.phase === 'respirando') return [];
    if (this.phase !== 'convidando') return this.listen();
    this.elapsed = 0;
    return [this.line('mus.musica.repetir')];
  }

  private line = (fala: PianoLine): PianoCue => ({ tipo: 'fala', fala });

  private listen(): PianoCue[] {
    this.phase = 'falando';
    this.elapsed = 0;
    this.wait = (this.lengths['mus.musica.ouvir'] ?? 2500) + 300;
    return [this.line('mus.musica.ouvir')];
  }

  private play(late: number, step = 0): PianoCue[] {
    const { tecla, hz, tempos } = this.song[step]!;
    this.phase = 'mostrando';
    this.step = step;
    this.elapsed = late;
    this.wait = tempos * this.beatMs;
    return [{ tipo: 'nota', tecla, quem: 'amigo', hz }];
  }

  private end(): PianoCue[] {
    this.phase = 'fim';
    return [this.line('mus.fim')];
  }
}
