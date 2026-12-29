import { describe, expect, it } from 'vitest';
import data from '../content/activities/eco.json';
import lengths from '../content/dialogue/duracoes.json';
import { EcoSession, type EcoCue } from '../src/engine/ecoSession';

const make = (camera = false) => new EcoSession(data.rodadas, data.tempos, lengths, camera);
function run(s: EcoSession, until: (s: EcoSession) => boolean, max = 400_000) {
  const cues: EcoCue[] = [];
  let ms = 0;
  for (; ms < max && !until(s); ms += 50) cues.push(...s.tick(50));
  return { cues, ms, lines: cues.flatMap((c) => (c.tipo === 'fala' ? [c.fala] : [])), notes: cues.filter((c) => c.tipo === 'nota').length };
}
const listening = (s: EcoSession) => s.state.phase === 'escutando';
const over = (s: EcoSession) => s.state.phase === 'fim';
const wait = (s: EcoSession, ms: number) => run(s, () => false, ms);

describe('Eco Musical', () => {
  it('são rodadas de uma ou duas batidas, e o amigo toca todas antes do convite', () => {
    const s = make();
    for (const [i, r] of data.rodadas.entries()) {
      expect([1, 2]).toContain(r.batidas.length);
      const { notes, lines } = run(s, listening);
      expect(s.state.round).toBe(i);
      expect(notes).toBe(r.batidas.length);
      expect(lines.at(-1)).toBe('mus.eco.convite');
      s.skip();
    }
    expect(over(s)).toBe(true);
  });
  it('só com a câmera fala do pezinho e dos braços', () => {
    expect(run(make(true), listening).lines).toContain('mus.eco.corpo');
    expect(run(make(), listening).lines).not.toContain('mus.eco.corpo');
  });
  it('responder com o mesmo número ou com outro: sempre um agrado, e segue', () => {
    const s = make();
    const answer = (taps: number) => {
      run(s, listening);
      for (let i = 0; i < taps; i++) { s.tap(); wait(s, 500); }
      return run(s, (x) => x.state.phase === 'respondendo').lines;
    };
    expect(answer(1)).toEqual(['mus.eco.igual']);
    expect(answer(1)).toEqual(['mus.eco.outro']);
    expect(answer(2)).toEqual(['mus.eco.igual']);
    expect(answer(5)).toEqual(['mus.eco.outro']);
    expect(s.state.round).toBe(3);
  });
  it('quem não para de tocar também recebe resposta', () => {
    const s = make();
    run(s, listening);
    let ms = 0;
    for (; listening(s) && ms < 60_000; ms += 300) { s.tap(); wait(s, 300); }
    expect(ms).toBeLessThan(data.tempos.respostaMs + 1000);
  });
  it('tocar antes da vez soa, mas não conta; os dois pés do pulo são uma batida', () => {
    const s = make();
    run(s, (x) => x.state.phase === 'tocando');
    expect(s.tap()).toEqual([{ tipo: 'nota', quem: 'crianca' }]);
    expect(s.state.child).toBe(0);
    run(s, listening);
    expect(s.state.child).toBe(0);
    expect([...s.tap(), ...s.tap()]).toHaveLength(1);
    expect(s.state.child).toBe(1);
  });
  it('quem responde logo depois do amigo é ouvido, sem esperar o convite', () => {
    const s = make();
    run(s, (x) => x.state.phase === 'tocando');
    wait(s, data.tempos.adiantadaMs + 50);
    s.tap();
    expect(s.state).toMatchObject({ phase: 'escutando', child: 1 });
    expect(run(s, (x) => x.state.phase === 'respondendo').lines).toEqual(['mus.eco.igual']);
  });
  it('sem resposta nenhuma, toca de novo duas vezes por rodada e chega ao fim sem elogio inventado', () => {
    const s = make();
    const { lines, ms } = run(s, over);
    expect(over(s)).toBe(true);
    expect(ms).toBeLessThan(260_000);
    expect(lines.filter((l) => l === 'mus.eco.repetir')).toHaveLength(2 * data.rodadas.length);
    expect(lines).not.toContain('mus.eco.igual');
    expect(lines).not.toContain('mus.eco.outro');
    expect([...s.tap(), ...s.skip(), ...s.hear(), ...s.again(), ...s.tick(50)]).toEqual([]);
  });
  it('ouvir de novo e voltar da pausa repetem a mesma rodada do começo', () => {
    const s = make();
    run(s, listening);
    s.skip();
    run(s, listening);
    s.tap();
    expect(s.hear()).toEqual([{ tipo: 'fala', fala: 'mus.eco.repetir' }]);
    expect(s.state).toMatchObject({ round: 1, child: 0, friend: 0 });
    expect(run(s, listening).notes).toBe(2);
    expect(s.again()).toEqual([{ tipo: 'fala', fala: 'mus.eco.escuta' }]);
    expect(run(s, listening).notes).toBe(2);
    expect(s.state.round).toBe(1);
  });
});
