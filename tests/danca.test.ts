import { describe, expect, it } from 'vitest';
import data from '../content/activities/danca.json';
import dialogue from '../content/dialogue/pt-BR.json';
import lengths from '../content/dialogue/duracoes.json';
import manifest from '../assets/manifest.json';
import { DanceSession, type DanceCue, type DancePart, type DancePhase } from '../src/engine/danceSession';
import type { MotionType } from '../src/motion/types';

const moves = Object.fromEntries(Object.entries(data.passos).map(([id, p]) => [id, p.movimentos as MotionType[]]));
type Id = keyof typeof data.roteiros;
const create = (id: Id, o: { camera?: boolean; seated?: boolean; learn?: boolean } = {}) => {
  const r = data.roteiros[id];
  const parts = [...(o.learn === false ? [] : r.aprender), ...r.dancar] as DancePart[];
  return new DanceSession(parts, moves, data.tempos, lengths, { camera: o.camera ?? false, seated: o.seated ?? false });
};
/** Deixa o tempo correr, sem ninguém se mexer. */
function run(s: DanceSession, until: (s: DanceSession) => boolean = () => false, max = 400_000) {
  const cues: DanceCue[] = [];
  const phases: { phase: DancePhase; step: string | null; ms: number }[] = [];
  let ms = 0;
  while (ms < max && s.state.phase !== 'fim' && !until(s)) {
    cues.push(...s.tick(50));
    ms += 50;
    const { phase, step } = s.state;
    const last = phases.at(-1);
    if (last?.phase === phase && last.step === step) last.ms += 50;
    else phases.push({ phase, step, ms: 50 });
  }
  return { cues, phases, ms };
}
const act = (s: DanceSession, type: MotionType) => s.onMotion({ type, phase: 'start', at: 0, confidence: 1, assist: 0 });

describe('dança e estátua', () => {
  it('todo passo tem dois desenhos, e toda fala existe', () => {
    for (const p of Object.values(data.passos)) {
      expect(p.quadros).toHaveLength(2);
      for (const q of p.quadros) expect(manifest.assets).toHaveProperty([q]);
    }
    for (const r of Object.values(data.roteiros)) for (const part of [...r.aprender, ...r.dancar] as DancePart[]) {
      if (part.fala) expect(dialogue.falas).toHaveProperty([part.fala]);
      if (part.passo) expect(data.passos).toHaveProperty(part.passo);
      if (part.gostou) expect(dialogue.falas).toHaveProperty([part.gostou]);
      if (part.sentado) expect(dialogue.falas).toHaveProperty([part.sentado.fala]);
    }
  });
  for (const id of ['danca', 'estatua', 'bichinhos'] as const) for (const camera of [true, false]) {
    it(`${id} chega ao fim sozinha, ${camera ? 'com' : 'sem'} câmera, sem ninguém se mexer e sem elogio inventado`, () => {
      const s = create(id, { camera });
      const { cues, ms } = run(s);
      expect(s.state.phase).toBe('fim');
      expect(ms).toBeLessThan(230_000);
      expect(cues.some((c) => c.tipo === 'gostou')).toBe(false);
    });
  }
  it('a música da dança dura de 1 a 2 minutos', () => {
    const { ms } = run(create('danca', { learn: false }));
    expect(ms).toBeGreaterThan(60_000);
    expect(ms).toBeLessThan(120_000);
  });
  it('ao aprender, duas vezes o gesto bastam, mas a fala termina antes', () => {
    const s = create('danca', { camera: true });
    run(s, (x) => x.state.phase === 'aprender');
    act(s, 'STEP');
    act(s, 'ARMS_RAISED');
    expect(s.state.count).toBe(1);
    act(s, 'ARMS_RAISED');
    expect(s.tick(50)).toEqual([]);
    const { cues, ms } = run(s, (x) => x.state.phase === 'respirando');
    expect(ms).toBeGreaterThan(lengths['danca.bracos.aprender'] - 100);
    expect(cues).toEqual([{ tipo: 'gostou' }, { tipo: 'fala', fala: 'danca.isso' }]);
    run(s, (x) => x.state.phase === 'aprender');
    expect(s.state.step).toBe('balanco');
    expect(s.state.count).toBe(0);
  });
  it('sentada não há marcha nem pulinho', () => {
    const { phases, cues } = run(create('danca', { seated: true }));
    expect(phases.some((p) => p.step === 'marcha' || p.step === 'pulinhos')).toBe(false);
    expect(cues.some((c) => c.tipo === 'fala' && /marcha|pulinhos/.test(c.fala))).toBe(false);
  });
  it('bichinhos: cada um vem para a frente com o seu elogio; sentada, ninguém pula, abaixa nem marcha', () => {
    const s = create('bichinhos', { camera: true });
    run(s, (x) => x.state.phase === 'aprender');
    expect(s.state.animal).toBe('passarinho');
    act(s, 'ARMS_OPEN');
    act(s, 'ARMS_OPEN');
    expect(run(s, (x) => x.state.phase === 'respirando').cues).toContainEqual({ tipo: 'fala', fala: 'bichos.passarinho.isso' });
    const seen = new Set<string | null>();
    run(create('bichinhos'), (x) => { seen.add(x.state.animal); return false; });
    expect(seen).toEqual(new Set([null, 'passarinho', 'coelhinha', 'ourico', 'ursinho', 'raposa']));
    const { phases } = run(create('bichinhos', { seated: true }));
    expect(new Set(phases.map((p) => p.step))).toEqual(new Set([null, 'asas', 'bracos', 'balanco', 'livre']));
  });
  it('a estátua para três vezes, sempre avisando antes', () => {
    const { phases, cues } = run(create('estatua'));
    expect(phases.filter((p) => p.phase === 'estatua').map((p) => p.ms)).toEqual([5000, 5000, 6000]);
    expect(cues.filter((c) => c.tipo === 'fala' && c.fala === 'estatua.aviso')).toHaveLength(3);
  });
  it('depois da pausa, a mesma parte recomeça; pular vai para a próxima; no fim, nada muda', () => {
    const s = create('danca', { learn: false });
    run(s, (x) => x.state.step === 'bracos');
    run(s, undefined, 9000);
    expect(s.again()).toEqual([{ tipo: 'fala', fala: 'danca.bracos' }]);
    expect(run(s, (x) => x.state.step === 'balanco').ms).toBeGreaterThanOrEqual(14_250);
    s.skip();
    expect(s.state.step).toBe('marcha');
    run(s);
    expect([...s.skip(), ...s.again(), ...s.tick(50)]).toEqual([]);
    expect(s.state.phase).toBe('fim');
  });
});
