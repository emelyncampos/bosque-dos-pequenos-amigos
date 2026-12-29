/** Toca os sons do jogo pelo Web Audio. Tudo vem do próprio endereço do jogo e funciona sem internet. */
export class SoundPlayer {
  private ctx: AudioContext | null = null;
  private notes: DynamicsCompressorNode | null = null;
  private readonly loaded = new Map<string, Promise<AudioBuffer>>();

  private context(): AudioContext | null {
    if (!('AudioContext' in window)) return null;
    this.ctx ??= new AudioContext();
    // O navegador só libera o som depois do primeiro clique ou OK.
    if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  /** Nota de madeira, feita na hora: sem arquivo para baixar e sem atraso de decodificação. */
  note(hz: number, volume: number, wait = 0) {
    const ctx = this.context();
    if (!ctx) return;
    // Muitas notas juntas não estouram o som.
    if (!this.notes) {
      this.notes = ctx.createDynamicsCompressor();
      this.notes.threshold.value = -14;
      this.notes.connect(ctx.destination);
    }
    const now = ctx.currentTime + wait;
    for (const [part, level, length] of [[1, 1, 1.4], [2, 0.18, 0.7], [3.93, 0.12, 0.18]] as const) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = hz * part;
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(volume * level, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + length);
      osc.connect(gain).connect(this.notes);
      osc.start(now);
      osc.stop(now + length + 0.02);
    }
  }

  load(url: string | undefined): Promise<AudioBuffer> | null {
    const ctx = this.context();
    if (!ctx || !url) return null;
    let sound = this.loaded.get(url);
    if (!sound) {
      sound = fetch(url).then((r) => r.arrayBuffer()).then((data) => ctx.decodeAudioData(data));
      // Se falhar, tenta de novo da próxima vez.
      sound.catch(() => this.loaded.delete(url));
      this.loaded.set(url, sound);
    }
    return sound;
  }

  /** Libera a memória de um som comprido que não vai tocar mais. */
  forget(url: string | undefined) {
    if (url) this.loaded.delete(url);
  }

  /** Várias camadas em roda, começando no mesmo instante e mudas. Só se ouve quem `setLevels` acende. */
  layers(urls: readonly (string | undefined)[]): { stop(): void; setLevels(levels: readonly number[], fade?: number): void } {
    let wanted: readonly number[] = urls.map(() => 0);
    let stopped = false;
    let playing: { source: AudioBufferSourceNode; gain: GainNode; layer: number }[] = [];
    const update = (fade = 0.15) => playing.forEach(({ gain, layer }) => gain.gain.setTargetAtTime(wanted[layer] ?? 0, this.ctx!.currentTime, fade));
    void Promise.all(urls.map((url) => this.load(url))).then((buffers) => {
      const ctx = this.ctx;
      if (stopped || !ctx) return;
      const at = ctx.currentTime + 0.05;
      playing = buffers.flatMap((buffer, layer) => {
        if (!buffer) return [];
        const gain = ctx.createGain();
        gain.gain.value = 0;
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.loop = true;
        source.connect(gain).connect(ctx.destination);
        source.start(at);
        return [{ source, gain, layer }];
      });
      update();
    }).catch(() => {});
    return {
      setLevels: (levels, fade) => {
        wanted = levels;
        update(fade);
      },
      stop: () => {
        stopped = true;
        wanted = [];
        update();
        for (const { source } of playing) source.stop(this.ctx!.currentTime + 1);
        playing = [];
      },
    };
  }

  /** Começa a tocar e devolve como parar. Parar antes de carregar também vale. */
  play(url: string | undefined, volume: number, options: { loop?: boolean; fade?: number; from?: number; started?: () => void } = {}): { stop(): void; setVolume(v: number): void } {
    const fade = options.fade ?? 0.05;
    let level = volume;
    let stopped = false;
    let source: AudioBufferSourceNode | null = null;
    let gain: GainNode | null = null;
    const loading = this.load(url);
    if (!loading) options.started?.();
    void loading?.then((buffer) => {
      const ctx = this.ctx!;
      if (stopped) return;
      gain = ctx.createGain();
      gain.gain.setValueAtTime(0, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(level, ctx.currentTime + fade);
      source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = options.loop ?? false;
      source.connect(gain).connect(ctx.destination);
      source.start(0, options.from ?? 0);
    }).catch(() => {}).finally(() => options.started?.());
    return {
      setVolume: (v) => {
        level = v;
        if (gain && this.ctx) gain.gain.setTargetAtTime(v, this.ctx.currentTime, 0.1);
      },
      stop: () => {
        stopped = true;
        if (!source || !gain || !this.ctx) return;
        gain.gain.cancelScheduledValues(this.ctx.currentTime);
        gain.gain.setTargetAtTime(0, this.ctx.currentTime, fade / 3);
        source.stop(this.ctx.currentTime + fade * 2);
        source = null;
      },
    };
  }
}
