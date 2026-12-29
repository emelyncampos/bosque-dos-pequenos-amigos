import { describe, expect, it } from 'vitest';
import plan from '../content/activities/poses.json';
import lengths from '../content/dialogue/duracoes.json';
import { poseLevel, PoseSession, type PosePlan } from '../src/engine/poseSession';
import { packStance, parseMessage, unpackStance } from '../src/link/protocol';
import { emptyProgress } from '../src/motion/types';

const PLAN = plan as PosePlan;
const start = () => new PoseSession(PLAN, lengths);
/** Passa o tempo com o corpo em `level` até `until`, e devolve as falas. */
function run(g: PoseSession, level: number, until: (g: PoseSession) => boolean, max = 60_000) {
  const said: string[] = [];
  for (let t = 0; t < max && !until(g); t += 50) said.push(...g.tick(50, level));
  expect(until(g)).toBe(true);
  return said;
}
const phase = (p: string) => (g: PoseSession) => g.state.phase === p;
const ms = (g: PoseSession, time: number, level: number) => { for (let t = 0; t < time; t += 50) g.tick(50, level); };

describe('Poses do bosque', () => {
  it('as cinco poses acontecem na ordem, e cada uma tem a sua resposta', () => {
    const g = start();
    const said: string[] = [];
    for (let i = 0; i < 5; i++) {
      said.push(...run(g, 0, (s) => s.state.phase === 'fazendo' && s.state.pose === i));
      said.push(...run(g, 0, () => g.state.phase === 'fazendo' && (ms(g, 6000, 0), true)));
      said.push(...run(g, 1, phase('olhando')));
    }
    said.push(...run(g, 0, phase('fim')));
    expect(said).toEqual(['poses.oi', ...PLAN.poses.flatMap((p) => [p.convite, p.resposta]), 'poses.fim']);
  });
  it('sair da pose e voltar continua de onde estava', () => {
    const g = start();
    run(g, 0, phase('fazendo'));
    ms(g, 5000, 0);
    ms(g, 2000, 1);
    const before = g.state.bloom;
    ms(g, 4000, 0);
    expect(g.state.bloom).toBe(before);
    ms(g, 1100, 1);
    expect(g.state.phase).toBe('olhando');
  });
  it('sem reconhecer nada, ajuda uma vez por pose e o bosque responde do mesmo jeito', () => {
    const g = start();
    const said = run(g, 0, phase('fim'), 300_000);
    for (const p of PLAN.poses) expect(said).toContain(p.resposta);
    expect(said.filter((l) => l === 'poses.apoio')).toHaveLength(2);
    expect(said.filter((l) => l === 'poses.assim')).toHaveLength(3);
  });
  it('braços que ficaram para cima não terminam a próxima pose durante o convite', () => {
    const g = start();
    run(g, 0, phase('fazendo'));
    run(g, 1, (s) => s.state.phase === 'fazendo' && s.state.pose === 1);
    ms(g, 4000, 1);
    expect(g.state.bloom).toBe(0);
    ms(g, 4000, 1);
    expect(g.state.phase).toBe('olhando');
  });
  it('o OK faz a pose, e fora da hora não faz nada', () => {
    const g = start();
    g.tick(50, 0);
    expect(g.press()).toEqual([]);
    run(g, 0, phase('fazendo'));
    expect(g.press()).toEqual(['poses.montanha.sol']);
    expect(g.press()).toEqual([]);
  });
  it('só os braços ou só o pé valem', () => {
    const none = { footUp: 0, legsWide: 0, handsTogether: 0 };
    const tree = PLAN.poses[1]!.vale;
    expect(poseLevel(tree, { ...emptyProgress(), ARMS_RAISED: 1 }, none)).toBe(1);
    expect(poseLevel(tree, emptyProgress(), { ...none, footUp: 0.9 })).toBe(0.9);
    expect(poseLevel(tree, emptyProgress(), null)).toBe(0);
    expect(poseLevel(PLAN.poses[4]!.vale, emptyProgress(), { ...none, legsWide: 1 })).toBe(1);
  });
  it('a ponte leva só três números da pose, e recusa o que vier fora disso', () => {
    const s = { footUp: 0.5, legsWide: 1, handsTogether: 0 };
    const send = (postura: unknown) => parseMessage(JSON.stringify({ t: 'progresso', vez: 1, alguem: true, p: [], lugar: null, postura }));
    const got = send(packStance(s));
    expect(got?.t === 'progresso' && unpackStance(got.postura)).toEqual(s);
    for (const bad of [undefined, [1, 2], 'x', [1, 0, 0, 0]]) expect(send(bad)).toMatchObject({ postura: null });
    expect(send([9, -4, 'a'])).toMatchObject({ postura: [1, 0, 0] });
  });
});
