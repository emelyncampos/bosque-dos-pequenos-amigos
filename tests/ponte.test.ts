import { describe, expect, it } from 'vitest';
import raw from '../content/activities/ponte.json';
import lengths from '../content/dialogue/duracoes.json';
import dialogue from '../content/dialogue/pt-BR.json';
import { BridgeSession, type BridgePlan } from '../src/engine/bridgeSession';

const PLAN = raw as unknown as BridgePlan;
const make = () => new BridgeSession(PLAN, lengths);
function until(g: BridgeSession, done: () => boolean, max = 300_000) {
  const said: string[] = [];
  for (let t = 0; t < max && !done(); t += 50) said.push(...g.tick(50));
  expect(done()).toBe(true);
  return said;
}
const over = (g: BridgeSession) => () => g.state.phase === 'fim';
const ORDER = ['ponte.oi', 'ponte.ourico', 'ponte.ourico.chegou', 'ponte.coelhinha', 'espelho.lado', 'espelho.outro-lado', 'ponte.coelhinha.chegou',
  'ponte.ursinho', 'ponte.ursinho.balanca', 'ponte.ursinho.chegou', 'ponte.crianca', 'ponte.crianca.balanca', 'ponte.crianca.chegou', 'ponte.fim'];

describe('Ponte do riacho', () => {
  it('com a ajuda da criança, os três amigos atravessam e depois ela', () => {
    const g = make();
    const said: string[] = [];
    const before: number[] = [];
    for (let t = 0; t < 300_000 && g.state.phase !== 'fim'; t += 50) {
      said.push(...g.tick(50), ...g.press());
      if (g.state.phase === 'andando') before.push(g.state.turn + g.state.along);
    }
    expect(said).toEqual(ORDER);
    expect(before).toEqual([...before].sort((a, b) => a - b));
  });
  it('sem reconhecer nada, convida uma vez por passo e todos atravessam do mesmo jeito', () => {
    const g = make();
    const said = until(g, over(g));
    expect(said.filter((l) => l !== 'poses.assim')).toEqual(ORDER);
    expect(said.filter((l) => l === 'poses.assim')).toHaveLength(PLAN.travessias.flatMap((t) => t.passos).filter((p) => p.gestos.length).length);
  });
  it('no balanço do ursinho e da criança, qualquer lado vale', () => {
    for (const side of ['LEAN_LEFT', 'LEAN_RIGHT'] as const) {
      const g = make();
      until(g, () => g.state.who === 'ursinho' && g.state.step === 1 && g.state.phase === 'pedindo');
      g.move(side);
      until(g, () => g.state.phase === 'andando', 5000);
      expect(g.state.made).toBe(side);
    }
  });
  it('gesto que não é o da vez passa em silêncio', () => {
    const g = make();
    until(g, () => g.state.phase === 'pedindo');
    expect(g.move('LEAN_LEFT')).toEqual([]);
    expect(g.state.phase).toBe('pedindo');
  });
  it('as falas nunca falam em cair, errar, direita ou esquerda', () => {
    for (const [id, text] of Object.entries(dialogue.falas)) if (id.startsWith('ponte.')) expect(text).not.toMatch(/direit|esquerd|err|ca[ií]|cuidado/i);
  });
});
