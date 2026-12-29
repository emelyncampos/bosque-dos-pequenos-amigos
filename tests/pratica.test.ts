import { describe, expect, it } from 'vitest';
import { PracticeSession, PRACTICE_STEPS, type Cue } from '../src/engine/practiceSession';
import { motionConfig } from '../src/motion/config';
import type { MotionEvent, MotionType } from '../src/motion/types';

const start = (type: MotionType): MotionEvent => ({ type, phase: 'start', at: 0, confidence: 1, assist: 0 });
const run = (s: PracticeSession, ms: number, tracking = true) => {
  const cues: Cue[] = [];
  for (let t = 0; t < ms; t += 100) cues.push(...s.tick(100, tracking));
  return cues.map((c) => c.kind);
};

describe('teste guiado dos movimentos', () => {
  it('sem resposta: convida, repete, demonstra, facilita e segue, sem nunca travar', () => {
    const s = new PracticeSession(motionConfig.practice, ['ARMS_RAISED']);
    expect(run(s, 60000)).toEqual(['convite', 'repetir', 'demonstrar', 'facilitar', 'seguir', 'fim']);
    expect(s.state.results[0]).toMatchObject({ outcome: 'seguimos-juntos' });
  });

  it('completa os movimentos na ordem', () => {
    const s = new PracticeSession(motionConfig.practice);
    run(s, 200);
    for (const type of PRACTICE_STEPS) {
      expect(s.state.type).toBe(type);
      expect(s.onMotion(start(type))).toEqual([{ kind: 'celebrar', type }]);
      run(s, motionConfig.practice.celebrateMs + 200);
    }
    expect(s.state.phase).toBe('fim');
    expect(s.state.results.every((r) => r.outcome === 'sem-ajuda')).toBe(true);
  });

  it('outro movimento é ignorado e o mesmo evento não conta duas vezes', () => {
    const s = new PracticeSession(motionConfig.practice);
    run(s, 200);
    expect(s.onMotion(start('ARMS_OPEN'))).toEqual([]);
    s.onMotion(start('ARMS_RAISED'));
    expect(s.onMotion(start('ARMS_RAISED'))).toEqual([]);
    expect(s.state.results).toHaveLength(1);
  });

  it('com a criança fora da câmera, o tempo não anda', () => {
    const s = new PracticeSession(motionConfig.practice);
    run(s, 200);
    expect(run(s, 120000, false)).toEqual([]);
    expect(s.state).toMatchObject({ index: 0, level: 0 });
  });

  it('o adulto pode seguir mesmo antes da primeira fala', () => {
    const s = new PracticeSession(motionConfig.practice);
    expect(s.skip()).toEqual([{ kind: 'seguir', type: 'ARMS_RAISED' }]);
    run(s, motionConfig.practice.celebrateMs + 300);
    expect(s.state.type).toBe('BODY_CROUCHED');
  });
  it('o adulto pode seguir', () => {
    const s = new PracticeSession(motionConfig.practice);
    run(s, 200);
    expect(s.skip()).toEqual([{ kind: 'seguir', type: 'ARMS_RAISED' }]);
  });
});
