import { describe, expect, it } from 'vitest';
import data from '../content/activities/maestro.json';
import lengths from '../content/dialogue/duracoes.json';
import { MaestroSession, type MaestroLine } from '../src/engine/maestroSession';

const make = () => new MaestroSession(4, data.tempos, lengths);
const run = (s: MaestroSession, ms: number) => {
  const lines: MaestroLine[] = [];
  for (let t = 0; t < ms; t += 50) lines.push(...s.tick(50));
  return lines;
};
const { suaveMs, soltaMs, totalMs } = data.tempos;

describe('Maestro Mirim', () => {
  it('começa em silêncio; levantar os braços chama a música, mesmo durante a fala', () => {
    const s = make();
    expect(run(s, 100)).toEqual(['mus.maestro.intro']);
    expect(s.state).toEqual({ over: false, volume: 'silencio', playing: [] });
    expect(s.raise(true)).toEqual([]);
    expect(s.state).toMatchObject({ volume: 'cheio', playing: [0] });
  });
  it('abaixar deixa baixinho e só depois para; levantar antes disso traz a música de volta com mais um amigo', () => {
    const s = make();
    run(s, 100);
    s.raise(true);
    s.lower();
    expect(s.state).toMatchObject({ volume: 'suave', playing: [0] });
    run(s, suaveMs - 200);
    expect(s.state.volume).toBe('suave');
    s.raise(true);
    expect(s.state).toMatchObject({ volume: 'cheio', playing: [0, 1] });
    s.lower();
    run(s, suaveMs + 100);
    expect(s.state).toMatchObject({ volume: 'silencio', playing: [] });
  });
  it('quatro vezes juntam todos, com um agrado só; dali em diante ninguém sai nem entra', () => {
    const s = make();
    run(s, 9000);
    const lines = Array.from({ length: 7 }, () => [...s.raise(true), ...s.lower()]).flat();
    expect(s.state.playing).toEqual([0, 1, 2, 3]);
    expect(lines).toEqual(['mus.maestro.todos']);
  });
  it('com a câmera, os braços no alto seguram a música; sem ela, o gesto se solta sozinho', () => {
    const held = make();
    run(held, 100);
    held.raise(true);
    run(held, soltaMs * 3);
    expect(held.state.volume).toBe('cheio');
    const pressed = make();
    run(pressed, 100);
    pressed.raise(false);
    run(pressed, soltaMs + 100);
    expect(pressed.state.volume).toBe('suave');
  });
  it('abaixar duas vezes faz silêncio, e depois dele outro amigo começa', () => {
    const s = make();
    run(s, 100);
    s.raise(false);
    s.lower();
    s.lower();
    expect(s.state).toMatchObject({ volume: 'silencio', playing: [] });
    expect(s.lower()).toEqual([]);
    s.raise(false);
    expect(s.state.playing).toEqual([1]);
  });
  it('a dica de abaixar vem uma vez, e só para quem ainda não abaixou', () => {
    const s = make();
    run(s, 9000);
    s.raise(true);
    expect(run(s, 10_000)).toEqual(['mus.maestro.abaixar']);
    const t = make();
    run(t, 9000);
    t.raise(true);
    t.lower();
    t.raise(true);
    expect(run(t, 10_000)).toEqual([]);
  });
  it('a pausa solta os braços e guarda quem estava tocando', () => {
    const s = make();
    run(s, 100);
    s.raise(true);
    s.raise(true);
    expect(s.again()).toEqual(['mus.maestro.convite']);
    expect(s.state).toMatchObject({ volume: 'suave', playing: [0, 1] });
  });
  it('sem gesto nenhum, só convida e termina sozinha', () => {
    const s = make();
    const lines = run(s, totalMs + 1000);
    expect(new Set(lines)).toEqual(new Set(['mus.maestro.intro', 'mus.maestro.convite', 'mus.maestro.fim']));
    expect(lines.length).toBeLessThan(10);
    expect([...s.raise(true), ...s.lower(), ...s.again(), ...s.end(), ...s.tick(50)]).toEqual([]);
    expect(s.state).toEqual({ over: true, volume: 'silencio', playing: [] });
  });
});
