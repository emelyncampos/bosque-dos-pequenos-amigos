import { describe, expect, it } from 'vitest';
import manifest from '../assets/manifest.json';
import dialogue from '../content/dialogue/pt-BR.json';
import lengths from '../content/dialogue/duracoes.json';
import picnic from '../content/episodes/guardadas/piquenique.json';
import { EPISODES } from '../src/app/episodes';
import { StorySession, sceneryAt, stageAt, type Episode, type StoryCue } from '../src/engine/storySession';
import { motionConfig } from '../src/motion/config';
import type { MotionEvent, MotionType } from '../src/motion/types';

const episode = EPISODES['a-cesta-de-macas'];
const party = EPISODES['festa-na-clareira'];
const MOVES = 16;
const make = (tale: Episode = episode) => new StorySession(tale, motionConfig.practice, lengths);
const start = (type: MotionType): MotionEvent => ({ type, phase: 'start', at: 0, confidence: 1, assist: 0 });

/** Joga até o fim. `answer` diz quanto depois do convite a criança responde; nulo é nunca. */
function play(answer: number | null, tale = episode) {
  const s = make(tale);
  const cues: StoryCue[] = [];
  let ms = 0;
  let waiting = 0;
  while (s.state.phase !== 'fim' && ms < 30 * 60_000) {
    cues.push(...s.tick(100, true));
    ms += 100;
    waiting = s.state.phase === 'tentando' ? waiting + 100 : 0;
    if (answer !== null && waiting >= answer && (waiting - answer) % 800 === 0) cues.push(...s.onMotion(start(s.state.beat!.movimento!)));
  }
  return { s, cues, ms };
}

describe('história', () => {
  it('chega ao fim com a criança respondendo, em um tempo de piloto', () => {
    const { s, ms } = play(5000);
    expect(s.state.phase).toBe('fim');
    expect(s.state.results).toHaveLength(MOVES);
    expect(s.state.results.every((r) => r.outcome === 'sem-ajuda')).toBe(true);
    expect(ms / 60_000).toBeGreaterThan(2.5);
    expect(ms / 60_000).toBeLessThan(6.5);
  });
  it('sem nenhum movimento reconhecido, a história também chega ao fim', () => {
    const { s, cues } = play(null);
    expect(s.state.phase).toBe('fim');
    expect(cues.filter((c) => c.tipo === 'seguir')).toHaveLength(MOVES);
  });
  it('o passeio vale inclinando para os lados, e uma inclinação conta uma vez só', () => {
    const s = make();
    while (s.state.beat?.movimento !== 'STEP') s.skip().concat(s.tick(100, true));
    for (let i = 0; i < 20; i++) s.tick(100, true);
    expect(s.onMotion(start('LEAN_LEFT')).map((c) => c.tipo)).toEqual(['contar']);
    expect(s.onMotion(start('STEP'))).toEqual([]);
    for (let i = 0; i < 8; i++) s.tick(100, true);
    expect(s.onMotion(start('LEAN_RIGHT')).map((c) => c.tipo)).toEqual(['celebrar']);
  });
  it('pede para passear, pular, agachar e usar os braços', () => {
    const used = new Set(episode.cenas.flatMap((c) => c.passos.map((p) => p.movimento)).filter(Boolean));
    expect(used).toEqual(new Set(['STEP', 'JUMP', 'BODY_CROUCHED', 'ARMS_EXTENDED', 'ARMS_OPEN', 'ARMS_RAISED']));
  });
  it('cada pulo pega uma maçã, e só o último fecha o passo', () => {
    const s = make();
    while (s.state.beat?.movimento !== 'JUMP') s.skip().concat(s.tick(100, true));
    for (let i = 0; i < 20; i++) s.tick(100, true);
    expect(s.onMotion(start('JUMP')).map((c) => c.tipo)).toEqual(['contar']);
    expect(s.state).toMatchObject({ phase: 'tentando', count: 1, stage: { maca1: { x: 34 }, maca2: { y: 80 } } });
    expect(s.onMotion(start('JUMP')).map((c) => c.tipo)).toEqual(['contar']);
    expect(s.onMotion(start('JUMP')).map((c) => c.tipo)).toEqual(['celebrar']);
    expect(s.state.stage.cesta!.arte).toBe('objeto.cesta-cheia');
  });
  it('a dança acaba sozinha, sem cobrar nada', () => {
    const s = make();
    while (s.state.phase !== 'dancando') s.skip().concat(s.tick(100, true));
    let ms = 0;
    while (s.state.phase === 'dancando') { s.tick(100, false); ms += 100; }
    expect(ms).toBeGreaterThan(15_000);
    expect(ms).toBeLessThan(18_000);
  });
  it('a história termina na festa, e a festa também se brinca sozinha', () => {
    expect(episode.cenas.at(-1)).toEqual(party.cenas[0]);
    for (const answer of [3000, null]) {
      const { s } = play(answer, party);
      expect(s.state.phase).toBe('fim');
      expect(s.state.results).toHaveLength(5);
    }
  });
  it('cada pulo da festa pendura um varal, as lanternas trazem a tarde e a dança é de noite', () => {
    const s = make(party);
    while (s.state.beat?.movimento !== 'JUMP') s.skip().concat(s.tick(100, true));
    for (let i = 0; i < 50 && s.state.phase !== 'tentando'; i++) s.tick(100, true);
    const hung = () => Object.keys(s.state.stage).filter((id) => id.startsWith('varal')).length;
    expect(hung()).toBe(0);
    for (const n of [1, 2, 3]) {
      for (let i = 0; i < 20; i++) s.tick(100, true);
      s.onMotion(start('JUMP'));
      expect(hung()).toBe(n);
    }
    const scene = party.cenas[0]!;
    const lights = scene.passos.findIndex((b) => b.movimento === 'ARMS_RAISED');
    expect(sceneryAt(scene, lights, false)).toBe('cenario.clareira');
    expect(sceneryAt(scene, lights, true)).toBe('cenario.clareira-tarde');
    expect(stageAt(scene, lights, true).lanterna1!.arte).toBe('objeto.lanterna-acesa');
    expect(sceneryAt(scene, scene.passos.findIndex((b) => b.danca), false)).toBe('cenario.clareira-noite');
  });
  it('todas as falas do episódio existem, e nenhuma ficou sem uso', () => {
    const said = new Set([...play(5000).cues, ...play(null).cues].filter((c) => c.tipo !== 'contar').map((c) => c.fala));
    // O piquenique está guardado: as falas dele continuam gravadas.
    for (const c of play(5000, picnic as unknown as Episode).cues) if (c.tipo !== 'contar') said.add(c.fala);
    for (const id of said) expect(dialogue.falas, id).toHaveProperty([id]);
    expect(Object.keys(dialogue.falas).filter((id) => /^(ep1|festa)\./.test(id) && !said.has(id))).toEqual([]);
    expect(Object.keys(lengths)).toEqual(Object.keys(dialogue.falas));
  });
  it('todo item e cenário tem arte, e quem fala está em cena', () => {
    const arts = manifest.assets as Record<string, { src: string | null }>;
    for (const scene of episode.cenas) {
      for (const id of [scene.cenario, ...scene.passos.flatMap((b) => b.luz ?? [])]) expect(arts[id]?.src, id).toBeTruthy();
      scene.passos.forEach((b, i) => {
        for (const done of [false, true]) {
          const stage = stageAt(scene, i, done);
          expect(stage).toHaveProperty(b.quem ?? 'raposa');
          expect(stage).toHaveProperty(b.celebra ?? 'raposa');
          expect(stage).toHaveProperty('crianca');
          for (const [id, item] of Object.entries(stage)) {
            const own = id === 'crianca' || id === 'raposa' || arts[`personagem.${id}.tres-quartos`]?.src;
            expect(item.arte ? arts[item.arte]?.src : own, id).toBeTruthy();
            expect([item.x, item.y, item.h].every(Number.isFinite), id).toBe(true);
          }
        }
      });
    }
  });
  it('a criança sumiu: o movimento espera; na volta da pausa, repete a última fala', () => {
    const s = make();
    while (s.state.phase !== 'tentando') s.tick(100, true);
    for (let i = 0; i < 600; i++) expect(s.tick(100, false)).toEqual([]);
    expect(s.state.level).toBe(0);
    expect(s.again()).toMatchObject([{ fala: 'ep1.vem.convite' }]);
  });
  it('pose feita cedo demais espera o convite, e movimento errado é ignorado', () => {
    const s = make();
    while (s.state.beat?.movimento !== 'BODY_CROUCHED') s.skip().concat(s.tick(100, true));
    expect(s.onMotion(start('ARMS_OPEN'))).toEqual([]);
    expect(s.onMotion(start('BODY_CROUCHED'))).toEqual([]);
    const cues: StoryCue[] = [];
    for (let i = 0; i < 20; i++) cues.push(...s.tick(100, true));
    expect(cues.map((c) => c.tipo)).toEqual(['celebrar']);
  });
});
