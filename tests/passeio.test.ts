import { describe, expect, it } from 'vitest';
import raw from '../content/activities/passeio.json';
import universe from '../content/universo.json';
import { TourSession, TourWatch, type WatchView } from '../src/engine/tourSession';

const LAPS = raw.voltas;
const byId = (id: string) => universe.brincadeiras.find((b) => b.id === id);

describe('Passeio do bosque', () => {
  it('cada brincadeira existe, aparece uma vez, e toda volta termina no Cantinho do Sossego', () => {
    const all = LAPS.flat();
    expect(new Set(all).size).toBe(all.length);
    for (const id of all) expect(byId(id), id).toBeTruthy();
    const calm = universe.lugares.find((l) => l.id === 'sossego')!.brincadeiras as string[];
    for (const lap of LAPS) expect(lap.map((id) => calm.includes(id))).toEqual([...lap.slice(1).map(() => false), true]);
    // O Baile é comprido: a volta dele tem uma a mais, e só ela.
    expect(LAPS.map((lap) => lap.length)).toEqual([5, 5, 5, 6, 5]);
    // De fora, só o treino e a festa, que já é o fim da cesta de maçãs.
    expect(universe.brincadeiras.map((b) => b.id).filter((id) => !all.includes(id)).sort()).toEqual(['festa-na-clareira', 'treino-movimentos']);
  });
  it('sem escolher, segue a ordem; a calma vem sozinha; depois descansa e termina', () => {
    const t = new TourSession(LAPS, 0, 2);
    const seen: string[] = [];
    const scenes: string[] = [];
    for (let i = 0; i < 10; i++) {
      const { options } = t.state;
      expect(options).toHaveLength(i % 5 < 3 ? 2 : 1);
      t.start(options[0]!);
      seen.push(options[0]!);
      scenes.push(t.finish()!);
    }
    expect(seen).toEqual([...LAPS[0]!, ...LAPS[1]!]);
    expect(scenes.map((s, i) => (s === 'entre' ? null : `${i}:${s}`)).filter(Boolean)).toEqual(['4:descanso', '9:fim']);
    expect(t.state.lap).toBe(2);
  });
  it('escolhendo a segunda, a outra volta mais adiante e nada se perde', () => {
    const t = new TourSession(LAPS, 0, 1);
    const seen: string[] = [];
    do {
      const id = t.state.options.at(-1)!;
      t.start(id);
      seen.push(id);
    } while (t.finish() === 'entre');
    expect([...seen].sort()).toEqual([...LAPS[0]!].sort());
    expect(seen.at(-1)).toBe(LAPS[0]!.at(-1));
  });
  it('terminar duas vezes não pula uma brincadeira, e só começa o que foi oferecido', () => {
    const t = new TourSession(LAPS, 0, 1);
    t.start(LAPS[0]![4]!);
    expect(t.state.now).toBeNull();
    t.start(LAPS[0]![0]!);
    expect(t.finish()).toBe('entre');
    expect(t.finish()).toBeNull();
    expect(t.state.options[0]).toBe(LAPS[0]![1]);
  });
  it('sem câmera no meio, a de agora volta para a fila, menos a que só funciona com ela', () => {
    const t = new TourSession(LAPS, 1, 1);
    t.start('a-cesta-de-macas');
    t.block(['a-cesta-de-macas']);
    expect(t.state.options[0]).toBe('JAR-N01');
    t.start('JAR-N01');
    t.block(['a-cesta-de-macas']);
    expect(t.state.options[0]).toBe('JAR-N01');
  });
  it('da última volta, recomeça na primeira', () => {
    const t = new TourSession(LAPS, 4, 1);
    for (let i = 0; i < 5; i++) { t.start(t.state.options[0]!); t.finish(); }
    expect(t.state.lap).toBe(0);
  });
});

describe('quando o passeio segue sem o adulto', () => {
  const T = raw.tempos;
  const view: WatchView = { playing: 'MOV-N08', calm: false, paused: false, talking: false, camera: 'vendo' };
  const run = (w: TourWatch, ms: number, v: Partial<WatchView> = {}, each = () => {}) => {
    for (let t = 0; t < ms; t += 500) {
      each();
      const r = w.tick(500, { ...view, ...v });
      if (r) return [r, t + 500];
    }
    return null;
  };
  it('parada, é convidada para outra; mexendo, nunca', () => {
    expect(run(new TourWatch(T), 100_000)).toEqual(['outra', T.semGestoMs]);
    const w = new TourWatch(T);
    expect(run(w, 600_000, {}, () => w.moved())).toBeNull();
  });
  it('ouvir uma fala, olhar uma brincadeira calma ou brincar pelo controle não conta como parada', () => {
    expect(run(new TourWatch(T), 100_000, { talking: true })).toBeNull();
    expect(run(new TourWatch(T), 100_000, { paused: true })).toBeNull();
    expect(run(new TourWatch(T), 100_000, { calm: true })).toBeNull();
    expect(run(new TourWatch(T), 100_000, { camera: 'desligada' })).toBeNull();
  });
  it('tentando sem ser reconhecida, não fica presa; cada avanço recomeça a conta', () => {
    const w = new TourWatch(T);
    w.stepped();
    expect(run(w, T.semAvancoMs - 1000, {}, () => w.moved())).toBeNull();
    w.stepped();
    expect(run(w, T.semAvancoMs - 1000, {}, () => w.moved())).toBeNull();
    expect(run(w, 5000, {}, () => w.moved())).toEqual(['outra', 1000]);
    // Quem fala sem parar também não a prende.
    w.stepped();
    expect(run(w, 100_000, { talking: true }, () => w.moved())).toEqual(['outra', T.semAvancoMs]);
    // A próxima, que tem prazo próprio, não herda a conta.
    expect(run(w, 200_000, { playing: 'MUS-03' }, () => w.moved())).toBeNull();
  });
  it('pulada assim que abriu, a conta dela não passa para a próxima', () => {
    const w = new TourWatch(T);
    w.tick(500, { ...view, playing: null });
    w.stepped();
    w.tick(500, { ...view, playing: null });
    expect(run(w, 400_000, { playing: 'MUS-N01' }, () => w.moved())).toBeNull();
  });
  it('três minutos sem ninguém terminam o passeio, também entre as brincadeiras; quem volta zera', () => {
    expect(run(new TourWatch(T), 400_000, { camera: 'sem-ninguem', paused: true })).toEqual(['fim', T.sumiuMs]);
    const w = new TourWatch(T);
    expect(run(w, T.sumiuMs - 500, { camera: 'sem-ninguem', playing: null })).toBeNull();
    w.tick(500, view);
    expect(run(w, T.sumiuMs - 500, { camera: 'sem-ninguem' })).toBeNull();
  });
});
