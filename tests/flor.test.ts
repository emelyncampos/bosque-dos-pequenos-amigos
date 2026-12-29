import { describe, expect, it } from 'vitest';
import raw from '../content/activities/flor.json';
import lengths from '../content/dialogue/duracoes.json';
import dialogue from '../content/dialogue/pt-BR.json';
import { FlowerSession, type FlowerPlan } from '../src/engine/flowerSession';

const PLAN = raw as unknown as FlowerPlan;
const make = () => new FlowerSession(PLAN, lengths);
const ORDER = ['flor.oi', 'flor.coelhinha', 'flor.coelhinha.abriu', 'flor.ourico', 'flor.ourico.abriu', 'flor.ursinho', 'flor.ursinho.abriu', 'flor.livre', 'flor.fim'];
function until(g: FlowerSession, done: () => boolean, each: () => string[] = () => []) {
  const said: string[] = [];
  for (let t = 0; t < 200_000 && !done(); t += 50) said.push(...g.tick(50), ...each());
  expect(done()).toBe(true);
  return said;
}

describe('Alcance a flor', () => {
  it('cada botãozinho do caramanchão pertence a um só momento', () => {
    const used = [...PLAN.passos.flatMap((p) => p.flores), ...PLAN.livre.flores];
    expect([...used].sort((a, b) => a - b)).toEqual(raw.lugares.map((_, i) => i));
  });
  it('com os gestos, abre as flores de cada amigo e depois as da parte livre, uma por vez', () => {
    const g = make();
    const counts: number[] = [];
    const said = until(g, () => g.state.phase === 'fim', () => {
      counts.push(g.state.open.length);
      return g.press();
    });
    expect(said).toEqual(ORDER);
    expect([...new Set(counts)]).toEqual([0, 1, 3, 4, 5, 6, 7, 8, 9]);
  });
  it('sem reconhecer nada, convida uma vez por momento e tudo floresce do mesmo jeito', () => {
    const g = make();
    const said = until(g, () => g.state.phase === 'fim');
    expect(said.filter((l) => l !== 'poses.assim')).toEqual(ORDER);
    expect(said.filter((l) => l === 'poses.assim')).toHaveLength(4);
    expect(g.state.open).toHaveLength(raw.lugares.length);
  });
  it('na parte livre, repetir o mesmo gesto vale', () => {
    const g = make();
    until(g, () => g.state.phase === 'livre', () => g.press());
    until(g, () => g.state.open.length === raw.lugares.length, () => g.move('ARMS_OPEN'));
    expect(g.state.made).toBe('ARMS_OPEN');
  });
  it('gesto que não é o da vez passa em silêncio', () => {
    const g = make();
    until(g, () => g.state.phase === 'pedindo');
    expect(g.move('ARMS_RAISED')).toEqual([]);
    expect(g.state.open).toEqual([]);
  });
  it('as falas nunca falam em errar, arrancar, direita ou esquerda', () => {
    for (const [id, text] of Object.entries(dialogue.falas)) if (id.startsWith('flor.')) expect(text).not.toMatch(/direit|esquerd|err|arranc|peg/i);
  });
});
