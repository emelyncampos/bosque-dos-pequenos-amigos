import { describe, expect, it } from 'vitest';
import raw from '../content/activities/espelho.json';
import lengths from '../content/dialogue/duracoes.json';
import { MirrorSession, type MirrorGesture, type MirrorPlan } from '../src/engine/mirrorSession';

const PLAN = raw as unknown as MirrorPlan;
function until(g: MirrorSession, done: () => boolean, max = 60_000) {
  const said: string[] = [];
  for (let t = 0; t < max && !done(); t += 50) said.push(...g.tick(50));
  expect(done()).toBe(true);
  return said;
}
/** Espera a coelhinha acabar de falar antes de fazer o gesto. */
const calm = (g: MirrorSession) => { for (let t = 0; t < 5000; t += 50) g.tick(50); };

describe('Espelho dos Amigos', () => {
  it('ela copia cinco gestos, inventa quatro, e as duas dançam', () => {
    const g = new MirrorSession(PLAN, lengths);
    const said: string[] = [];
    for (let i = 0; i < 5; i++) {
      said.push(...until(g, () => g.state.phase === 'mostrando' && g.state.step === i));
      calm(g);
      said.push(...g.move(g.wanted!));
      expect(g.state.child).toBe(g.state.friend);
    }
    const mine: MirrorGesture[] = ['LEAN_LEFT', 'LEAN_LEFT', 'BODY_CROUCHED', 'ARMS_OPEN'];
    for (const [i, m] of mine.entries()) {
      said.push(...until(g, () => g.state.phase === 'inventando' && g.state.step === i));
      calm(g);
      said.push(...g.move(m));
      expect(g.state.friend).toBe(m);
    }
    said.push(...until(g, () => g.state.phase === 'fim'));
    expect(said).toEqual(['espelho.oi', 'espelho.cima', 'espelho.isso-1', 'espelho.abertos', 'espelho.isso-2', 'espelho.lado', 'espelho.isso-1',
      'espelho.outro-lado', 'espelho.isso-2', 'espelho.abaixa', 'espelho.isso-1', 'espelho.inventa', 'espelho.copia-lado', 'espelho.copia-lado',
      'espelho.copia-abaixa', 'espelho.copia-abertos', 'espelho.danca', 'espelho.fim']);
  });
  it('sem reconhecer nada, convida uma vez por gesto, não elogia o que não houve, e chega ao fim', () => {
    const g = new MirrorSession(PLAN, lengths);
    const said = until(g, () => g.state.phase === 'fim', 300_000);
    expect(said.filter((l) => l === 'espelho.juntinho')).toHaveLength(5);
    expect(said.filter((l) => l === 'espelho.qualquer')).toHaveLength(1);
    expect(said.some((l) => l.startsWith('espelho.isso') || l.startsWith('espelho.copia'))).toBe(false);
  });
  it('outro gesto na hora de copiar passa em silêncio, e fazer junto com a fala vale', () => {
    const g = new MirrorSession(PLAN, lengths);
    until(g, () => g.state.phase === 'mostrando');
    expect(g.move('LEAN_LEFT')).toEqual([]);
    expect(g.move('ARMS_RAISED')).toEqual([]);
    expect(until(g, () => g.state.phase === 'juntas')).toEqual(['espelho.isso-1']);
  });
  it('sentada, ninguém pede para abaixar', () => {
    const g = new MirrorSession(PLAN, lengths, true);
    expect(until(g, () => g.state.phase === 'fim', 300_000)).not.toContain('espelho.abaixa');
  });
  it('as falas nunca dizem direita, esquerda ou que ela errou', async () => {
    const { falas } = (await import('../content/dialogue/pt-BR.json')).default;
    for (const [id, text] of Object.entries(falas)) if (id.startsWith('espelho.')) expect(text).not.toMatch(/direit|esquerd|errad|errou/i);
  });
});
