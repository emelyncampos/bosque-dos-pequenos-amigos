import { describe, expect, it } from 'vitest';
import { MovementDetector } from '../src/motion/detector';
import { PRACTICE_STEPS } from '../src/engine/practiceSession';
import { syntheticPose } from '../src/pose/syntheticBody';
import { jitter, noise, Player, POSES } from './helpers';

describe('reconhecimento dos movimentos', () => {
  for (const type of PRACTICE_STEPS) {
    it(`${type}: uma ação gera um começo e um fim, e nada mais`, () => {
      const p = new Player().move({}).move(POSES[type]).move({}, 900);
      expect(p.poses.map((e) => `${e.type}:${e.phase}`)).toEqual([`${type}:start`, `${type}:end`]);
    });

    it(`${type}: funciona com ruído, de perto e de longe`, () => {
      for (const viewHeight of [1.35, 1.7, 2.6]) {
        const rnd = noise(7);
        const p = new Player({ viewHeight }, (b) => jitter(b, rnd)).move({}).move(POSES[type], 900).move({}, 900);
        expect(p.poseStarts, `distância ${viewHeight}`).toEqual([type]);
      }
    });

    it(`${type}: manter a pose por muito tempo não repete o comando`, () => {
      const p = new Player().move({}).move(POSES[type], 4000);
      expect(p.poseStarts).toEqual([type]);
    });
  }

  it('parada com ruído por 30 segundos não aciona nada', () => {
    const rnd = noise(3);
    const p = new Player({}, (b) => jitter(b, rnd)).move({}, 30000);
    expect(p.events).toEqual([]);
  });

  it('levantar os braços devagar passa por braços abertos sem confundir', () => {
    const p = new Player();
    p.interp.expect('ARMS_RAISED');
    p.move({}).move({ raise: 1 }, 600, 900);
    expect(p.poseStarts).toEqual(['ARMS_RAISED']);
  });

  it('gesto pela metade não vale sem ajuda, mas vale com ajuda', () => {
    const half = { crouch: 0.42 };
    const alone = new Player().move({}).move(half);
    expect(alone.poseStarts).toEqual([]);
    const helped = new Player();
    helped.interp.setAssist(3);
    helped.move({}).move(half);
    expect(helped.poseStarts).toEqual(['BODY_CROUCHED']);
  });

  it('com ajuda máxima, um braço só já conta', () => {
    const oneArm = (assist: number) => {
      const p = new Player();
      p.interp.setAssist(assist);
      p.move({});
      const rest = syntheticPose({});
      const up = syntheticPose({ raise: 1 });
      const mix = (k: 'image' | 'world') => rest[k].map((l, i) => ([13, 15, 17, 19, 21].includes(i) ? up[k][i]! : l));
      for (let i = 0; i < 25; i++) p.frame({ image: mix('image'), world: mix('world') });
      return p.poseStarts;
    };
    expect(oneArm(0)).toEqual([]);
    expect(oneArm(3)).toEqual(['ARMS_RAISED']);
  });

  it('mãos fora da imagem por cima ainda contam como braços levantados', () => {
    const p = new Player().move({});
    const up = syntheticPose({ raise: 1 });
    for (const i of [15, 16]) up.image[i] = { ...up.image[i]!, visibility: 0.1 };
    for (let i = 0; i < 25; i++) p.frame(up);
    expect(p.poseStarts).toEqual(['ARMS_RAISED']);
  });

  it('pose já mantida quando a história pede é reconhecida', () => {
    const p = new Player().move({}).move({ open: 1 }, 800);
    expect(p.poseStarts).toEqual(['ARMS_OPEN']);
    p.interp.expect('ARMS_OPEN');
    p.move({ open: 1 }, 800);
    expect(p.poseStarts).toEqual(['ARMS_OPEN', 'ARMS_OPEN']);
  });

  it('se a criança muda de lugar e fica, o novo lugar vira o centro', () => {
    const p = new Player().move({});
    p.view = { footX: 0.38 };
    p.move({}, 15000);
    expect(p.poseStarts).toEqual(['LEAN_RIGHT']);
    expect(p.poses.at(-1)).toMatchObject({ type: 'LEAN_RIGHT', phase: 'end' });
  });
});

describe('perda da criança', () => {
  it('falha curta não interrompe; falha longa pausa e volta sem inventar ação', () => {
    const p = new Player().move({});
    p.absent(400);
    expect(p.tracking).toBe('ok');
    p.absent(800);
    expect(p.tracking).toBe('perdida');
    p.move({}, 1500, 33);
    expect(p.tracking).toBe('ok');
    expect(p.events).toEqual([]);
  });
});

describe('detector no tempo', () => {
  const cfg = { enter: 0.6, exit: 0.35, confirmMs: 220, releaseMs: 300, cooldownMs: 700, graceMs: 180 };
  const run = (values: number[], step = 33) => {
    const d = new MovementDetector(cfg, 3, 400);
    return values.map((v, i) => d.update(v, i * step)).filter(Boolean);
  };

  it('ignora picos curtos', () => {
    expect(run([0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0])).toEqual([]);
  });

  it('tolera um quadro ruim no meio da confirmação', () => {
    expect(run([1, 1, 1, 0, 1, 1, 1, 1, 1])).toEqual(['start']);
  });

  it('dois quadros separados por uma travada não confirmam', () => {
    expect(run([1, 1], 2000)).toEqual([]);
  });

  it('respeita o intervalo entre ativações', () => {
    const d = new MovementDetector(cfg, 3, 400);
    const out: string[] = [];
    for (let t = 0; t < 1500; t += 33) {
      const on = t < 400 || t > 800;
      const r = d.update(on ? 1 : 0, t);
      if (r) out.push(`${r}@${t}`);
    }
    expect(out.map((o) => o.split('@')[0])).toEqual(['start', 'end']);
  });
});
