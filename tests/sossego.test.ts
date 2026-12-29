import { expect, test } from 'vitest';
import data from '../content/activities/sossego.json';
import dialogue from '../content/dialogue/pt-BR.json';
import lengths from '../content/dialogue/duracoes.json';
import { LeafSession, StorySession, SoundSession } from '../src/engine/calmSession';

const run = (g: { tick(ms: number): string[] }, ms: number) => {
  const lines: string[] = [];
  for (let t = 0; t < ms; t += 50) lines.push(...g.tick(50));
  return lines;
};

test('a folhinha sobe e desce sozinha, devagar, e pousa no fim', () => {
  const g = new LeafSession(data.folhinha, 1000);
  expect(run(g, 1000)).toEqual(['sos.folha.intro']);
  expect(g.state.height).toBeLessThan(0.01);
  let last = g.state.height;
  let top = 0;
  const lines: string[] = [];
  while (!g.state.over) {
    lines.push(...g.tick(50));
    if (!g.state.over) expect(Math.abs(g.state.height - last)).toBeLessThan(0.02);
    last = g.state.height;
    top = Math.max(top, last);
  }
  expect(top).toBeGreaterThan(0.99);
  expect(g.state.height).toBe(0);
  expect(lines).toEqual(['sos.folha.sobe', 'sos.folha.desce', 'sos.folha.maos', 'sos.folha.sobe', 'sos.folha.desce', 'sos.folha.olhar', 'sos.folha.fim']);
  expect(g.end()).toEqual([]);
});

test('sons: um por vez, repetir não refaz, e quem não escolhe também ouve', () => {
  const g = new SoundSession(data.sons);
  expect(g.tick(50)).toEqual(['sos.sons.intro']);
  expect(g.choose('chuva')).toEqual(['sos.sons.chuva']);
  expect(g.choose('chuva')).toEqual([]);
  expect(g.choose('riacho')).toEqual(['sos.sons.riacho']);
  expect(g.state.playing).toBe('riacho');
  expect(run(g, data.sons.totalMs)).toEqual(['sos.sons.outro', 'sos.sons.fim']);
  expect(g.state).toEqual({ over: true, playing: null });
  expect(g.choose('vento')).toEqual([]);

  const quiet = new SoundSession(data.sons);
  expect(run(quiet, data.sons.sozinhoMs + 100)).toEqual(['sos.sons.intro', 'sos.sons.passaros']);
});

test('no sossego ninguém manda respirar, fechar os olhos, ficar parado nem conta', () => {
  const words = Object.entries(dialogue.falas).filter(([k]) => k.startsWith('sos.')).map(([, v]) => v).join(' ');
  expect(words).not.toMatch(/respir|olhos|parad|quiet|conta|precisa|tenta/i);
});

test('boa noite: a história se conta sozinha, na ordem, e todos dormem', () => {
  const g = new StorySession(data.noite, lengths);
  expect(g.tick(50)).toEqual(['sos.noite.ceu']);
  g.putOut('ursinho');
  expect(g.state.out).toEqual([]);
  const lines = ['sos.noite.ceu'];
  let ms = 0;
  while (!g.state.over) {
    lines.push(...g.tick(50));
    ms += 50;
  }
  expect(lines).toEqual(data.noite.passos.map((p) => p.fala));
  expect(g.state.asleep).toEqual(['ursinho', 'coelhinha', 'ourico', 'raposa']);
  expect(ms).toBeGreaterThan(60_000);
  expect(ms).toBeLessThan(150_000);
});

test('boa noite: apagar a lanterna antes não apressa a história', () => {
  const g = new StorySession(data.noite, lengths);
  while (!g.state.night) g.tick(50);
  g.putOut('ourico');
  expect(g.state.out).toEqual(['ourico']);
  expect(g.state.asleep).toEqual([]);
  g.end();
  expect(g.state).toMatchObject({ over: true, night: true });
  expect(g.tick(50)).toEqual([]);
});

test('alongamento: anda sozinho, na ordem, em um a dois minutos', () => {
  const g = new StorySession(data.alongar, lengths);
  const lines: string[] = [];
  let ms = 0;
  while (!g.state.over) {
    lines.push(...g.tick(50));
    ms += 50;
  }
  expect(lines).toEqual(data.alongar.passos.map((p) => p.fala));
  expect(ms).toBeGreaterThan(60_000);
  expect(ms).toBeLessThan(120_000);
});

test('luzes: passo sem fala é só para olhar, e a cena acaba em cerca de um minuto', () => {
  const g = new StorySession({ respiroMs: data.luzes.respiroMs, passos: data.luzes.passos }, lengths);
  const lines: string[] = [];
  let ms = 0;
  while (!g.state.over) {
    lines.push(...g.tick(50));
    ms += 50;
  }
  expect(lines).toEqual(data.luzes.passos.flatMap((p) => (p.fala ? [p.fala] : [])));
  expect(data.luzes.passos.flatMap((p) => (p.acende ? [p.acende] : []))).toEqual(data.luzes.lanternas.map((l) => l.id));
  expect(ms).toBeGreaterThan(45_000);
  expect(ms).toBeLessThan(80_000);
});
