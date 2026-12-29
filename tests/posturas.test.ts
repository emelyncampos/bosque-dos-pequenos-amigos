import { describe, expect, it } from 'vitest';
import { motionConfig } from '../src/motion/config';
import { measureStance } from '../src/motion/stance';
import { syntheticPose, type BodyParams } from '../src/pose/syntheticBody';
import type { BodyPose } from '../src/pose/types';
import { ASPECT, jitter, noise } from './helpers';

const read = (p: BodyPose) => measureStance(p, ASPECT, motionConfig);
/** Move pontos do corpo simulado, em metros: x para a direita da imagem, y para baixo. */
const move = (p: BodyPose, by: Record<number, [number, number]>, viewHeight = 1.7): BodyPose =>
  ({ ...p, image: p.image.map((l, i) => (by[i] ? { ...l, x: l.x + by[i][0] / (viewHeight * ASPECT), y: l.y + by[i][1] / viewHeight } : l)) });
const hide = (p: BodyPose, from: number): BodyPose =>
  ({ ...p, image: p.image.map((l, i) => (i >= from ? { ...l, visibility: 0.1 } : l)) });

const tree = move(syntheticPose({ raise: 1 }), { 26: [-0.06, -0.03], 28: [0.08, -0.16] });
const flamingo = move(syntheticPose({ open: 1 }), { 25: [0, -0.13], 27: [0, -0.12] });
const star = move(syntheticPose({ open: 1 }), { 25: [0.09, 0], 26: [-0.09, 0], 27: [0.16, 0], 28: [-0.16, 0] });
const raised = syntheticPose({ raise: 1 });
const [l, r] = [raised.image[15]!, raised.image[16]!];
const mountain: BodyPose = { ...raised, image: raised.image.map((p, i) => (i === 15 || i === 16 ? { ...p, x: (l.x + r.x) / 2 + (i === 15 ? 0.01 : -0.01) } : p)) };

describe('poses de equilíbrio', () => {
  it('árvore e flamingo: um pé no alto, qualquer que seja', () => {
    expect(read(tree).footUp).toBeGreaterThan(0.8);
    expect(read(flamingo).footUp).toBeGreaterThan(0.8);
    expect(read(syntheticPose({ step: -1 })).footUp).toBeCloseTo(read(syntheticPose({ step: 1 })).footUp);
  });
  it('sem ver os pés, o joelho responde', () => {
    expect(read(hide(flamingo, 27)).footUp).toBeGreaterThan(0.8);
    expect(read(hide(star, 27)).legsWide).toBeGreaterThan(0.6);
  });
  it('estrela: pernas abertas', () => {
    expect(read(star).legsWide).toBeGreaterThan(0.8);
    expect(read(star).footUp).toBe(0);
  });
  it('montanha: mãos juntas só contam lá no alto, e braços abertos para cima não são mãos juntas', () => {
    expect(read(mountain).handsTogether).toBeGreaterThan(0.9);
    expect(read(raised).handsTogether).toBeLessThan(0.1);
    expect(read(syntheticPose({ forward: 1 })).handsTogether).toBe(0);
  });
  it('parada, agachada ou com um pé um pouco à frente, com tremor, nada disso aparece', () => {
    const rnd = noise(5);
    const calm: Partial<BodyParams>[] = [{}, { crouch: 1 }, { side: 1 }, { raise: 1 }];
    for (const p of calm) for (let i = 0; i < 100; i++) {
      const s = read(jitter(move(syntheticPose(p), { 27: [0, 0.025] }), rnd, 0.004));
      expect(Math.max(s.footUp, s.legsWide, s.handsTogether)).toBeLessThan(0.3);
    }
  });
  it('corpo fora da imagem não vira pose', () => {
    expect(read(hide(star, 0))).toEqual({ footUp: 0, legsWide: 0, handsTogether: 0 });
  });
});
