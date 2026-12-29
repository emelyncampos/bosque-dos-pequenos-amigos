import { describe, expect, it } from 'vitest';
import data from '../content/activities/musicas.json';
import lengths from '../content/dialogue/duracoes.json';
import type { PianoCue } from '../src/engine/pianoSession';
import { readSong, SongSession } from '../src/engine/songSession';

const make = (i = 0, keys = 2) => {
  const song = readSong(data.musicas[i]!.trechos, keys);
  return { song, s: new SongSession(song, data.musicas[i]!.batidaMs, data.tempos, lengths) };
};
const run = (s: SongSession, ms: number) => {
  const cues: PianoCue[] = [];
  for (let t = 0; t < ms; t += 50) cues.push(...s.tick(50));
  return cues;
};
const lines = (cues: PianoCue[]) => cues.flatMap((c) => (c.tipo === 'fala' ? [c.fala] : []));

describe('músicas do piano', () => {
  for (const [i, m] of data.musicas.entries()) for (const keys of [2, 3, 4]) {
    it(`${m.nome} usa as ${keys} teclas, e o som sobe da esquerda para a direita`, () => {
      const { song } = make(i, keys);
      expect(new Set(song.map((n) => n.tecla)).size).toBe(keys);
      expect(song.length).toBeLessThanOrEqual(32);
      for (const a of song) for (const b of song) if (a.hz < b.hz) expect(a.tecla).toBeLessThanOrEqual(b.tecla);
    });
  }
  it('lê a altura das notas', () => {
    expect(readSong(['A4 C4:1.5'], 2).map((n) => [Math.round(n.hz), n.tecla, n.tempos])).toEqual([[440, 1, 1], [262, 0, 1.5]]);
    expect(() => readSong(['H4'], 2)).toThrow();
  });
  it('cada pisada na pedra que brilha toca a próxima nota; no fim a música toca inteira, no ritmo', () => {
    const { s, song } = make();
    expect(lines(s.tick(50))).toEqual(['mus.musica.intro']);
    const played = song.map((n) => s.press(n.tecla)[0]);
    expect(played.map((c) => c?.tipo === 'nota' && c.hz)).toEqual(song.map((n) => n.hz));
    expect(s.state.target).toBeNull();
    const cues = run(s, 30_000);
    expect(lines(cues)).toEqual(['mus.musica.ouvir', 'mus.fim']);
    expect(cues.filter((c) => c.tipo === 'nota' && c.quem === 'amigo')).toHaveLength(song.length);
    expect(s.state.phase).toBe('fim');
    expect([...s.press(0), ...s.skip(), ...s.again(), ...s.tick(50)]).toEqual([]);
  });
  it('outra pedra toca o som dela e a música espera quanto for preciso', () => {
    const { s } = make();
    s.tick(50);
    expect(s.press(1)).toEqual([{ tipo: 'nota', tecla: 1, quem: 'crianca' }]);
    expect(new Set(lines(run(s, 120_000)))).toEqual(new Set(['mus.musica.repetir']));
    expect(s.state).toMatchObject({ phase: 'convidando', step: 0, target: 0 });
  });
  it('a pausa não perde o que já foi tocado, e o adulto pode terminar', () => {
    const { s, song } = make(1);
    s.tick(50);
    for (const n of song.slice(0, 5)) s.press(n.tecla);
    expect(lines(s.again())).toEqual(['mus.musica.repetir']);
    expect(s.state.step).toBe(5);
    expect(lines(s.skip())).toEqual(['mus.fim']);
  });
});
