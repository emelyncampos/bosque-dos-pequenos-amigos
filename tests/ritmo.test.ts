import { describe, expect, it } from 'vitest';
import { jitter, noise, Player } from './helpers';

const count = (p: Player, type: string) => p.starts.filter((t) => t === type).length;

describe('pular, andar e dançar', () => {
  for (const viewHeight of [1.35, 1.7, 2.6]) {
    it(`conta cada pulo, a ${viewHeight} m de altura de imagem`, () => {
      const rnd = noise(11);
      const p = new Player({ viewHeight }, (b) => jitter(b, rnd, 0.003)).move({});
      for (let i = 0; i < 5; i++) p.move({ crouch: 0.2 }, 60, 160).move({ lift: 1 }, 40, 170).move({}, 200, 170);
      expect(count(p, 'JUMP')).toBe(5);
    });
  }
  it('pulo baixinho, de criança pequena, também conta', () => {
    const p = new Player().move({});
    for (let i = 0; i < 3; i++) p.move({ lift: 0.55 }, 60, 150).move({}, 300, 150);
    expect(count(p, 'JUMP')).toBe(3);
  });
  it('agachar e levantar não é pulo; levantar os braços também não', () => {
    const p = new Player().move({});
    for (let i = 0; i < 3; i++) p.move({ crouch: 1 }, 600).move({}, 600).move({ raise: 1 }, 500).move({}, 500);
    expect(count(p, 'JUMP')).toBe(0);
  });
  it('com ajuda, a ponta do pé com os braços para cima vale como pulo', () => {
    const p = new Player();
    p.interp.setAssist(2);
    p.move({}).move({ raise: 1 }).move({}, 600).move({ raise: 1 });
    expect(count(p, 'JUMP')).toBe(2);
  });
  it('andar normal: cada passo conta, e mudar de lugar também', () => {
    const p = new Player().move({}).move({ step: 1 }, 80, 200).move({ step: -1 }, 80, 400).move({}, 400, 200);
    expect(count(p, 'STEP')).toBe(2);
    const q = new Player().move({});
    q.view = { footX: 0.42 };
    q.move({}, 600);
    expect(count(q, 'STEP')).toBeGreaterThan(0);
  });
  it('parada, nada disso acontece; dançando, a energia sobe', () => {
    const rnd = noise(3);
    const p = new Player({}, (b) => jitter(b, rnd, 0.004)).move({}, 20000);
    expect(p.events).toEqual([]);
    for (let i = 0; i < 6; i++) p.move({ raise: 1 }, 0, 300).move({ open: 1 }, 0, 300);
    expect(p.starts).toContain('DANCE');
  });
});
