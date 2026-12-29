import { describe, expect, it } from 'vitest';
import raw from '../content/activities/baile.json';
import dance from '../content/activities/danca.json';
import dialogue from '../content/dialogue/pt-BR.json';
import lengths from '../content/dialogue/duracoes.json';
import { BaileSession, type BaileCue, type BailePlan } from '../src/engine/baileSession';
import type { MotionType } from '../src/motion/types';

const PLAN = raw as unknown as BailePlan;
const MOVES = Object.fromEntries(Object.entries(dance.passos).map(([id, p]) => [id, p.movimentos as MotionType[]]));
const create = (seated = false) => new BaileSession(PLAN, MOVES, lengths, { seated });
const act = (s: BaileSession, type: MotionType, phase: 'start' | 'end' = 'start') => s.onMotion({ type, phase, at: 0, confidence: 1, assist: 0 });
function run(s: BaileSession, until: (s: BaileSession) => boolean = () => false) {
  const cues: BaileCue[] = [];
  const steps: string[] = [];
  let ms = 0;
  while (s.state.phase !== 'fim' && !until(s) && ms < 600_000) {
    cues.push(...s.tick(50));
    ms += 50;
    const { phase, step, song } = s.state;
    const now = `${song} ${phase} ${step}`;
    if (steps.at(-1) !== now) steps.push(now);
  }
  return { cues, steps, ms };
}

describe('Baile do Bosque', () => {
  it('cada música tem arquivo, falas que existem e versos inteiros', () => {
    for (const m of PLAN.musicas) {
      for (const f of [m.antes, m.solta, PLAN.fim]) if (f) expect(dialogue.falas).toHaveProperty([f]);
      expect(m.partes.reduce((n, p) => n + p.tempos, 0) % m.verso).toBe(0);
      expect(m.livre % m.verso).toBe(0);
      for (const p of m.partes) for (const step of [p.passo, p.sentado]) if (step) expect(dance.passos).toHaveProperty(step);
      expect(m.letra[0]![0]).toBe(0);
    }
  });
  it('sem ninguém se mexer, toca as cinco em uns cinco minutos, sem elogio inventado', () => {
    const { cues, ms } = run(create());
    expect(cues.flatMap((c) => (c.tipo === 'musica' ? [c.musica] : []))).toEqual(['marcha', 'ciranda', 'sapo', 'caranguejo', 'peixe']);
    expect(cues.some((c) => c.tipo === 'gostou')).toBe(false);
    expect(cues.at(-1)).toEqual({ tipo: 'silencio' });
    expect(ms).toBeGreaterThan(270_000);
    expect(ms).toBeLessThan(330_000);
  });
  it('a dança fica no tempo da música, mesmo com passos de relógio irregulares', () => {
    const s = create();
    run(s, (x) => x.state.phase === 'cantada');
    const m = PLAN.musicas[0]!;
    const before = (PLAN.entrada + m.partes.slice(0, 5).reduce((n, p) => n + p.tempos, 0)) * m.batidaMs;
    let ms = 0;
    while (ms + 733 < before) { s.tick(733); ms += 733; }
    expect(s.state).toMatchObject({ step: 'marcha', phase: 'cantada' });
    s.tick(before - ms);
    expect(s.state).toMatchObject({ step: 'pulinhos', phase: 'cantada' });
  });
  it('o movimento da vez comemora uma vez e acende tudo; outro só dança junto', () => {
    const s = create();
    run(s, (x) => x.state.phase === 'cantada');
    act(s, 'ARMS_OPEN');
    expect(s.tick(50)).toEqual([]);
    expect(s.state.liked).toBe(false);
    act(s, 'STEP');
    act(s, 'STEP');
    expect(s.tick(50)).toEqual([{ tipo: 'gostou' }]);
    expect(s.state).toMatchObject({ liked: true, lights: 3 });
    expect(s.tick(50)).toEqual([]);
    run(s, (x) => x.state.step === 'pulinhos');
    expect(s.state.liked).toBe(false);
  });
  it('na parte livre, quanto mais ela dança mais luz; parada, as luzes baixam mas não apagam', () => {
    const s = create();
    run(s, (x) => x.state.phase === 'livre');
    expect(s.state.lights).toBe(1);
    act(s, 'DANCE');
    s.tick(50);
    expect(s.state.lights).toBe(2);
    for (let t = 0; t < 2000; t += 50) s.tick(50);
    expect(s.state.lights).toBe(3);
    act(s, 'DANCE', 'end');
    for (let t = 0; t < 8000; t += 50) s.tick(50);
    expect(s.state).toMatchObject({ lights: 1, phase: 'livre' });
  });
  it('sentada, nem pulo, nem passo, nem abaixar', () => {
    expect(run(create(true)).steps.join()).not.toMatch(/marcha|pulinhos|bolinha/);
  });
  it('a pausa volta à mesma parte com a música no ponto certo; o adulto passa de música', () => {
    const s = create();
    run(s, (x) => x.state.step === 'pulinhos');
    const part = s.state.part;
    s.tick(500);
    const m = PLAN.musicas[0]!;
    expect(s.again()).toEqual([{ tipo: 'musica', musica: 'marcha', deMs: (4 + 12) * m.batidaMs }]);
    expect(s.state.part).toBe(part);
    s.skip();
    expect(s.state).toMatchObject({ song: 1, phase: 'fala' });
    expect(s.again()).toEqual([{ tipo: 'silencio' }, { tipo: 'fala', fala: 'baile.outra' }]);
    for (let i = 0; i < 4; i++) s.skip();
    expect(s.again()).toContainEqual({ tipo: 'fala', fala: 'baile.fim' });
    run(s);
    expect(s.state.phase).toBe('fim');
    s.skip();
    expect([...s.tick(50), ...s.again()]).toEqual([]);
  });
  it('a legenda acompanha o verso, e as falas não apontam erro', () => {
    const s = create();
    run(s, (x) => x.state.verse !== null);
    expect(s.state.verse).toContain('cabeça de papel');
    for (const [id, text] of Object.entries(dialogue.falas)) if (id.startsWith('baile.')) expect(text).not.toMatch(/direit|errad|errou|preso/i);
  });
});
