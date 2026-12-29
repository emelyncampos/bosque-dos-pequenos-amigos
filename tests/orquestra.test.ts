import { describe, expect, it } from 'vitest';
import manifest from '../assets/manifest.json';
import data from '../content/activities/orquestra.json';
import lengths from '../content/dialogue/duracoes.json';
import { mix, OrchestraSession, type Instrument, type OrchestraLine, type Together } from '../src/engine/orchestraSession';

const instruments = data.camadas.map((l) => l.instrumento as Instrument);
const make = (together: Together = 1, camera = false) => new OrchestraSession(instruments, together, data.tempos, lengths, camera);
const run = (s: OrchestraSession, ms: number) => {
  const lines: OrchestraLine[] = [];
  for (let t = 0; t < ms; t += 50) lines.push(...s.tick(50));
  return lines;
};

describe('Orquestra do Bosque', () => {
  it('cada camada tem som, amigo e apresentação', () => {
    expect(data.camadas).toHaveLength(4);
    for (const l of data.camadas) {
      expect(lengths).toHaveProperty([`mus.orq.${l.instrumento}`]);
      for (const id of [l.parado, `personagem.${l.amigo}.danca.1`, `personagem.${l.amigo}.danca.2`]) expect(manifest.assets).toHaveProperty([id, 'src']);
    }
  });
  it('começa em silêncio, e um de cada vez: quem chega toca no lugar de quem estava', () => {
    const s = make();
    run(s, 8000);
    expect(s.state.playing).toEqual([]);
    expect(s.call(0)).toEqual(['mus.orq.xilofone']);
    s.call(2);
    expect(s.state.playing).toEqual([2]);
  });
  for (const together of [2, 3] as const) {
    it(`com até ${together} juntos, o que chegou primeiro descansa`, () => {
      const s = make(together);
      for (const i of [0, 1, 2, 3]) s.call(i);
      expect(s.state.playing).toEqual([0, 1, 2, 3].slice(-together));
    });
  }
  it('chamar quem já toca não muda nada', () => {
    const s = make(2);
    s.call(0);
    s.call(1);
    const before = s.state.playing;
    s.call(0);
    expect(s.state.playing).toBe(before);
  });
  it('mais amigos juntos, ou mais pisadas, não aumentam o volume', () => {
    for (const p of [[1], [0, 2], [0, 1, 3]]) {
      const levels = mix(p, 4);
      expect(levels.reduce((sum, v) => sum + v * v, 0)).toBeCloseTo(1);
      expect(levels.filter((v) => v > 0)).toHaveLength(p.length);
    }
    expect(mix([], 4)).toEqual([0, 0, 0, 0]);
  });
  it('silêncio cala todos; sem ninguém tocando, não comenta', () => {
    const s = make(3);
    run(s, 8000);
    expect(s.hush()).toEqual([]);
    s.call(0);
    s.call(1);
    expect(s.hush()).toEqual(['mus.orq.silencio']);
    expect(s.state.playing).toEqual([]);
    s.call(1);
    expect(s.state.playing).toEqual([1]);
  });
  it('cada amigo é apresentado uma vez, sem uma fala cortar a outra', () => {
    const s = make();
    run(s, 100);
    expect(s.call(0)).toEqual([]);
    expect(s.state.playing).toEqual([0]);
    run(s, 8000);
    expect(s.call(1)).toEqual(['mus.orq.tambor']);
    run(s, 5000);
    expect(s.call(0)).toEqual(['mus.orq.xilofone']);
    run(s, 5000);
    expect(s.call(1)).toEqual([]);
  });
  it('só com a câmera ensina a abaixar', () => {
    expect(run(make(1, true), 12_000)).toEqual(['mus.orq.intro', 'mus.orq.abaixar']);
    expect(run(make(1, false), 12_000)).toEqual(['mus.orq.intro']);
  });
  it('sem ninguém brincar, convida de vez em quando e termina sozinha', () => {
    const s = make();
    const lines = run(s, data.tempos.totalMs + 1000);
    expect(lines.filter((l) => l === 'mus.orq.convite').length).toBeLessThanOrEqual(6);
    expect(lines.at(-1)).toBe('mus.orq.fim');
    expect([...s.call(0), ...s.hush(), ...s.again(), ...s.end(), ...s.tick(50)]).toEqual([]);
    expect(s.state).toEqual({ over: true, playing: [] });
  });
  it('a pausa não tira ninguém da roda', () => {
    const s = make(2);
    run(s, 100);
    s.call(0);
    s.call(1);
    expect(s.again()).toEqual(['mus.orq.convite']);
    expect(s.state.playing).toEqual([0, 1]);
  });
});
