import lengths from '../../content/dialogue/duracoes.json';
import dialogue from '../../content/dialogue/pt-BR.json';
import type { Nature } from '../engine/calmSession';
import type { Instrument } from '../engine/orchestraSession';
import { SoundPlayer } from './player';

export type LineId = keyof typeof dialogue.falas;

export const lineText = (id: LineId): string => dialogue.falas[id];

/** Todo som é opcional: sem o arquivo, a fala fica só escrita na tela e a brincadeira segue no mesmo tempo. */
const FILES = import.meta.glob<string>('../../assets/audio/*/*.mp3', { eager: true, import: 'default', query: '?url' });
const recording = (id: LineId): string | undefined => FILES[`../../assets/audio/falas/${id}.mp3`];
const sound = (name: string): string | undefined => FILES[`../../assets/audio/sons/${name}.mp3`];

const celebrateUrl = sound('comemorar');
const forestUrl = sound('bosque');
const danceUrl = sound('musica-danca');
const calmDanceUrl = sound('musica-danca-calma');
const musicUrl = sound('musica-suave');
const hopUrl = sound('pulo');
const fluteUrl = sound('orquestra-flauta');
const drumUrl = sound('orquestra-tambor');
const guitarUrl = sound('orquestra-violao');
const xylophoneUrl = sound('orquestra-xilofone');
const birdsUrl = sound('natureza-passaros');
const rainUrl = sound('natureza-chuva');
const brookUrl = sound('natureza-riacho');
const windUrl = sound('natureza-vento');
const marchaUrl = sound('baile-marcha');
const cirandaUrl = sound('baile-ciranda');
const sapoUrl = sound('baile-sapo');
const caranguejoUrl = sound('baile-caranguejo');
const peixeUrl = sound('baile-peixe');

/** Quanto cada som toca em relação ao volume escolhido pelo adulto. A fala fica sempre na frente. */
const FOREST = 0.35;
const CELEBRATE = 0.5;
const HOP = 0.35;
const MUSIC = 0.2;
const DANCE = 0.55;
const NOTE = 0.45;
const ORCHESTRA = 0.7;
/** Enquanto alguém fala, a orquestra abaixa. */
const UNDER_VOICE = 0.35;

const INSTRUMENTS: Record<Instrument, string | undefined> = { xilofone: xylophoneUrl, tambor: drumUrl, flauta: fluteUrl, violao: guitarUrl };

const BALL = 0.8;
const BALL_SONGS: Record<string, string | undefined> = { marcha: marchaUrl, ciranda: cirandaUrl, sapo: sapoUrl, caranguejo: caranguejoUrl, peixe: peixeUrl };

const NATURE = 0.5;
const NATURE_URLS: Record<Nature, string | undefined> = { chuva: rainUrl, vento: windUrl, passaros: birdsUrl, riacho: brookUrl };
const NATURE_ORDER = Object.keys(NATURE_URLS) as Nature[];
/** Um som se despede enquanto o outro chega, sem susto. */
const NATURE_FADE = 0.8;

type Loop = { url: string | undefined; level: number; sound: { stop(): void; setVolume(v: number): void } };

/**
 * Falas gravadas e sons do bosque. PROVISÓRIOS até a direção aprovar a voz e os textos.
 * Trocar a voz é só trocar os arquivos de assets/audio/falas.
 */
export class Narrator {
  private readonly player = new SoundPlayer();
  private enabled = true;
  private volume = 0.9;
  private speaking: { stop(): void } | null = null;
  private forest: { stop(): void; setVolume(v: number): void } | null = null;
  private wantsForest = false;
  private until = 0;
  private birds = true;
  private music: Loop | null = null;
  private dancing: 'animada' | 'calma' | null = null;
  private wantsMusic = true;
  private orchestra: { stop(): void; setLevels(v: readonly number[], fade?: number): void } | null = null;
  private mixed: readonly number[] = [];
  private nature: { stop(): void; setLevels(v: readonly number[], fade?: number): void } | null = null;
  private natural: Nature | null = null;
  private song: { stop(): void; setVolume(v: number): void } | null = null;
  private voiceEnds: ReturnType<typeof setTimeout> | null = null;

  configure(o: { enabled: boolean; volume: number }) {
    this.enabled = o.enabled;
    this.volume = o.volume;
    if (!o.enabled) this.stop();
    this.forest?.setVolume(o.volume * FOREST);
    this.music?.sound.setVolume(o.volume * this.music.level);
    this.updateForest();
    this.updateOrchestra();
  }

  /** Baixa as falas antes, para nenhuma atrasar no meio da brincadeira. */
  prepare() {
    if (this.enabled) for (const id of Object.keys(dialogue.falas)) void this.player.load(recording(id as LineId))?.catch(() => {});
    if (this.enabled) for (const url of [musicUrl, danceUrl, calmDanceUrl, hopUrl]) void this.player.load(url)?.catch(() => {});
  }

  /** Alguém está falando agora, mesmo com a voz desligada: a legenda está na tela. */
  get talking() {
    return performance.now() < this.until;
  }

  say(id: LineId) {
    this.stop();
    this.until = performance.now() + lengths[id];
    if (!this.enabled) return;
    this.speaking = this.player.play(recording(id), this.volume);
    this.voiceEnds = setTimeout(() => {
      this.voiceEnds = null;
      this.updateOrchestra();
    }, lengths[id] + 200);
    this.updateOrchestra();
  }

  stop() {
    this.speaking?.stop();
    this.speaking = null;
    if (this.voiceEnds) clearTimeout(this.voiceEnds);
    this.voiceEnds = null;
    this.updateOrchestra();
  }

  celebrate() {
    if (!this.enabled) return;
    if (celebrateUrl) this.player.play(celebrateUrl, this.volume * CELEBRATE);
    else for (const [i, hz] of [523, 659, 784].entries()) this.player.note(hz, this.volume * NOTE * CELEBRATE, i * 0.12);
  }

  /** Um som curtinho a cada pulo ou passo. */
  hop() {
    if (!this.enabled) return;
    if (hopUrl) this.player.play(hopUrl, this.volume * HOP);
    else this.player.note(392, this.volume * NOTE * HOP);
  }

  /** Nota do Piano do Bosque. */
  note(hz: number) {
    if (this.enabled) this.player.note(hz, this.volume * NOTE);
  }

  /** Orquestra do Bosque: todas as camadas começam juntas e mudas. */
  openOrchestra(instruments: readonly Instrument[]) {
    this.closeOrchestra();
    this.orchestra = this.player.layers(instruments.map((i) => INSTRUMENTS[i]));
  }

  /** Quanto se ouve de cada camada, de 0 a 1. */
  mixOrchestra(levels: readonly number[], pace: 'depressa' | 'devagar' = 'depressa') {
    this.mixed = levels;
    this.updateOrchestra(pace === 'devagar' ? 0.6 : undefined);
  }

  closeOrchestra() {
    this.orchestra?.stop();
    this.orchestra = null;
    this.mixed = [];
  }

  /** Baile do Bosque: baixa só a próxima, para não encher a memória da TV. */
  prepareSong(id: string | undefined) {
    for (const [other, url] of Object.entries(BALL_SONGS)) if (other !== id) this.player.forget(url);
    if (id && this.enabled) void this.player.load(BALL_SONGS[id])?.catch(() => {});
  }

  /** Toca uma música do Baile a partir de um ponto. `started` avisa quando ela começou a soar, ou que não vai soar. */
  playSong(id: string, fromMs: number, started: () => void) {
    this.stopSong();
    if (!this.enabled) return started();
    this.song = this.player.play(BALL_SONGS[id], this.volume * BALL, { from: fromMs / 1000, fade: fromMs ? 0.3 : 0.02, started });
    this.updateOrchestra();
  }

  stopSong() {
    this.song?.stop();
    this.song = null;
  }

  /** Sons da natureza: um por vez, com troca bem suave. */
  setNature(sound: Nature | null) {
    this.natural = sound;
    if (sound) this.nature ??= this.player.layers(NATURE_ORDER.map((n) => NATURE_URLS[n]));
    this.updateNature();
    if (sound) return;
    this.nature?.stop();
    this.nature = null;
  }

  private updateNature() {
    const level = this.enabled ? this.volume * NATURE * (this.voiceEnds ? UNDER_VOICE : 1) : 0;
    this.nature?.setLevels(NATURE_ORDER.map((n) => (n === this.natural ? level : 0)), NATURE_FADE);
  }

  /** Quem está tocando abaixa enquanto alguém fala. */
  private updateOrchestra(fade?: number) {
    this.updateNature();
    this.song?.setVolume(this.enabled ? this.volume * BALL * (this.voiceEnds ? UNDER_VOICE : 1) : 0);
    const level = this.enabled ? this.volume * ORCHESTRA * (this.voiceEnds ? UNDER_VOICE : 1) : 0;
    this.orchestra?.setLevels(this.mixed.map((m) => m * level), fade);
  }

  /** Na dança, a música suave de fundo dá lugar à de dançar. */
  setDance(music: 'animada' | 'calma' | null) {
    this.dancing = music;
    this.updateForest();
  }

  /** Passarinhos e folhas ao fundo, durante a brincadeira. */
  setForest(on: boolean) {
    this.wantsForest = on;
    this.updateForest();
  }

  /** À noite os passarinhos dormem e fica só a música suave. */
  setBirds(on: boolean) {
    this.birds = on;
    this.updateForest();
  }

  /** No piano, quem faz a música é a criança: a de fundo sai e ficam os passarinhos. */
  setMusic(on: boolean) {
    this.wantsMusic = on;
    this.updateForest();
  }

  private updateForest() {
    const on = this.wantsForest && this.enabled;
    if (on && this.birds) this.forest ??= this.player.play(forestUrl, this.volume * FOREST, { loop: true, fade: 1 });
    else {
      this.forest?.stop();
      this.forest = null;
    }
    const url = !on || !this.wantsMusic ? undefined : this.dancing ? (this.dancing === 'calma' ? calmDanceUrl : danceUrl) : musicUrl;
    if (this.music?.url === url) return;
    this.music?.sound.stop();
    const level = this.dancing ? DANCE : MUSIC;
    this.music = url ? { url, level, sound: this.player.play(url, this.volume * level, { loop: true, fade: this.dancing ? 0.05 : 1.5 }) } : null;
  }
}

export const narrator = new Narrator();
