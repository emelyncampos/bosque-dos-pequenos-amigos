import { describe, expect, it } from 'vitest';
import { Calibrator } from '../src/motion/calibration';
import { motionConfig } from '../src/motion/config';
import { MotionInterpreter } from '../src/motion/interpreter';
import { PlayerSelector } from '../src/pose/playerSelector';
import { syntheticPose } from '../src/pose/syntheticBody';
import type { BodyPose } from '../src/pose/types';
import { PRACTICE_STEPS } from '../src/engine/practiceSession';
import { ASPECT, jitter, noise, Player, POSES, STEP } from './helpers';

const hint = (view: Parameters<typeof syntheticPose>[1]) =>
  new Calibrator(motionConfig).update(syntheticPose({}, view), ASPECT, 0).hint;

describe('calibração', () => {
  it('orienta a posição', () => {
    expect(new Calibrator(motionConfig).update(null, ASPECT, 0).hint).toBe('SEM_NINGUEM');
    expect(hint({ footY: 1.3 })).toBe('CHEGUE_PARA_TRAS');
    expect(hint({ viewHeight: 4.5 })).toBe('CHEGUE_MAIS_PERTO');
    expect(hint({ footX: 0.12 })).toBe('VENHA_PARA_O_MEIO');
    expect(hint({})).toBe('MUITO_BEM');
  });

  it('termina em cerca de 2 segundos com a criança parada', () => {
    const c = new Calibrator(motionConfig);
    let t = 0;
    while (!c.update(syntheticPose({}), ASPECT, t).baseline) t += STEP;
    expect(t).toBeGreaterThan(1500);
    expect(t).toBeLessThan(2500);
  });

  it('sem ver os pés, aceita o que tem depois de um tempo em vez de prender a criança', () => {
    const c = new Calibrator(motionConfig);
    let t = 0;
    let r = c.update(syntheticPose({}, { footY: 1.2 }), ASPECT, t);
    while (!r.baseline && t < 30000) r = c.update(syntheticPose({}, { footY: 1.2 }), ASPECT, (t += STEP));
    expect(r.partial).toBe(true);
    expect(r.baseline?.legsVisible).toBe(false);
    expect(t).toBeLessThan(18000);
  });

  it('pede calma quando a criança está correndo', () => {
    const c = new Calibrator(motionConfig);
    c.update(syntheticPose({}, { footX: 0.4 }), ASPECT, 0);
    expect(c.update(syntheticPose({}, { footX: 0.45 }), ASPECT, 33).hint).toBe('FIQUE_PARADINHO');
  });
});

describe('criança que não para quieta', () => {
  /** Tempo até sair da preparação; Infinity se ficou presa por um minuto. */
  const run = (poseAt: (t: number) => BodyPose | null) => {
    const c = new Calibrator(motionConfig);
    for (let t = 0; t < 60000; t += STEP) {
      const { baseline } = c.update(poseAt(t), ASPECT, t);
      if (baseline) return { t, baseline };
    }
    return { t: Infinity, baseline: null };
  };
  const sway = (t: number) => syntheticPose({}, { footX: 0.5 + 0.1 * Math.sin(t / 250) });
  const doingMoves = (t: number) =>
    syntheticPose(Math.floor(t / 900) % 2 ? POSES[PRACTICE_STEPS[Math.floor(t / 1800) % PRACTICE_STEPS.length]!] : {});

  it('o tremor da leitura não é confundido com correria', () => {
    const rnd = noise(3);
    expect(run(() => jitter(syntheticPose({}), rnd)).t).toBeLessThan(4000);
  });

  it('sai da preparação balançando, fazendo os movimentos ou com a leitura falhando', () => {
    expect(run(sway).t).toBeLessThan(8000);
    expect(run(doingMoves).t).toBeLessThan(8000);
    const rnd = noise(5);
    expect(run((t) => (rnd() > 0.2 ? null : sway(t))).t).toBeLessThan(15000);
    expect(run((t) => syntheticPose({}, { footY: 1.2, footX: 0.5 + 0.1 * Math.sin(t / 250) })).t).toBeLessThan(18000);
  });

  it('depois de sair assim, o jogo reconhece os movimentos', () => {
    for (const poseAt of [sway, doingMoves]) {
      for (const type of PRACTICE_STEPS) {
        const p = new Player();
        p.interp = new MotionInterpreter(motionConfig, run(poseAt).baseline!);
        p.interp.expect(type);
        p.move({}).move(POSES[type]);
        expect(p.starts).toContain(type);
      }
    }
  });
});

describe('outra pessoa na sala', () => {
  const child = syntheticPose({});
  const adult = syntheticPose({}, { viewHeight: 1.05, footX: 0.8, footY: 0.98 });

  it('continua com a criança, mesmo se a ordem mudar', () => {
    const s = new PlayerSelector();
    expect(s.pick([child], ASPECT, 0)).toBe(child);
    expect(s.pick([adult, child], ASPECT, 33)).toBe(child);
  });

  it('não troca pelo adulto quando a criança some por um instante', () => {
    const s = new PlayerSelector();
    s.pick([child], ASPECT, 0);
    expect(s.pick([adult], ASPECT, 500)).toBeNull();
    expect(s.pick([adult], ASPECT, 5000)).toBe(adult);
  });
});
