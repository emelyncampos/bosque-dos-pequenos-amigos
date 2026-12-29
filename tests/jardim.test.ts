import { expect, test } from 'vitest';
import data from '../content/activities/jardim.json';
import lengths from '../content/dialogue/duracoes.json';
import { ColorSession } from '../src/engine/colorSession';
import { CountSession } from '../src/engine/countSession';
import { SizeSession } from '../src/engine/sizeSession';
import { PlantSession } from '../src/engine/plantSession';

const plan = data.plantar;
const make = () => new PlantSession(plan, lengths);
/** Deixa o tempo andar até a vez da criança, ou até o fim. */
const untilTurn = (g: PlantSession) => {
  const lines: string[] = [];
  do lines.push(...g.tick(50)); while (g.state.phase !== 'esperando' && g.state.phase !== 'fim');
  return lines;
};

test('três gestos por flor, quatro flores sempre na mesma ordem, e a despedida', () => {
  const g = make();
  const lines: string[] = [];
  for (let i = 0; i < 12; i++) {
    lines.push(...untilTurn(g));
    expect(g.wanted).toBe(plan.gestos[i % 3]!.movimento);
    g.onMotion(g.wanted!);
    expect(g.state.phase).toBe('fazendo');
  }
  lines.push(...untilTurn(g));
  expect(g.state).toMatchObject({ phase: 'fim', bloomed: 4 });
  expect(lines.slice(0, 7)).toEqual(['jar.plantar.oi', 'jar.plantar.semente', 'jar.plantar.caminha', 'jar.plantar.regar', 'jar.plantar.broto', 'jar.plantar.sol', 'jar.plantar.margarida']);
  expect(lines.filter((l) => plan.flores.some((f) => f.fala === l))).toEqual(plan.flores.map((f) => f.fala));
  expect(lines.filter((l) => l === 'jar.plantar.mais')).toHaveLength(3);
  expect(lines.at(-1)).toBe('jar.plantar.fim');
});

test('na primeira flor espera sem limite, lembrando com calma; outro gesto não conta nem ganha comentário', () => {
  const g = make();
  untilTurn(g);
  expect(g.onMotion('ARMS_RAISED')).toEqual([]);
  expect(g.state.phase).toBe('esperando');
  const lines: string[] = [];
  for (let t = 0; t < 120_000; t += 50) lines.push(...g.tick(50));
  expect(g.state).toMatchObject({ phase: 'esperando', flower: 0, step: 0 });
  expect(lines.slice(0, 2)).toEqual(['jar.plantar.junto', 'jar.plantar.semente']);
  expect(lines.length).toBeLessThan(10);
});

test('com uma flor no canteiro, quem não planta outra vê a despedida; no meio de uma flor, espera', () => {
  const g = make();
  for (let i = 0; i < 3; i++) { untilTurn(g); g.act(); }
  untilTurn(g);
  expect(g.state).toMatchObject({ phase: 'esperando', bloomed: 1, flower: 1 });
  for (let t = 0; t < 40_000 && g.state.phase !== 'fim'; t += 50) g.tick(50);
  expect(g.state).toMatchObject({ phase: 'fim', bloomed: 1 });

  const h = make();
  for (let i = 0; i < 4; i++) { untilTurn(h); h.act(); }
  untilTurn(h);
  for (let t = 0; t < 60_000; t += 50) h.tick(50);
  expect(h.state).toMatchObject({ phase: 'esperando', step: 1 });
});

const count = () => new CountSession(data.contar, lengths);
const run = (g: CountSession, until: () => boolean, limit = 60_000) => {
  const lines: string[] = [];
  for (let t = 0; t < limit && !until(); t += 50) lines.push(...g.tick(50));
  return lines;
};
const turn = (g: CountSession) => run(g, () => g.state.phase === 'esperando' || g.state.phase === 'fim');

test('conte comigo: cada pulo é um número, as flores são contadas de novo, até dois, três e cinco', () => {
  const g = count();
  const lines: string[] = [];
  const n = data.contar.numeros;
  for (const r of data.contar.rodadas) {
    lines.push(...turn(g));
    for (let i = 0; i < r.ate; i++) {
      expect(g.jump()).toEqual([n[i]]);
      lines.push(...run(g, () => false, 1500));
    }
    expect(g.state.count).toBe(r.ate);
  }
  lines.push(...turn(g));
  expect(g.state.phase).toBe('fim');
  // Os números que a sessão diz sozinha são só os da recontagem.
  expect(lines.filter((l) => n.includes(l))).toEqual([...n.slice(0, 2), ...n.slice(0, 3), ...n]);
  expect(lines.filter((l) => l.includes('.deu-'))).toEqual(data.contar.rodadas.map((r) => r.fim));
  expect(lines.at(-1)).toBe('jar.contar.fim');
});

test('conte comigo: pulos rápidos não se perdem, e pulo a mais só faz as flores dançarem', () => {
  const g = count();
  turn(g);
  expect(g.jump()).toEqual(['jar.contar.um']);
  for (let i = 0; i < 4; i++) expect(g.jump()).toEqual([]);
  expect(g.state).toMatchObject({ count: 1, extra: 3 });
  expect(run(g, () => g.state.phase !== 'esperando')).toEqual(['jar.contar.dois', 'jar.contar.de-novo']);
  g.jump();
  expect(g.state).toMatchObject({ round: 0, count: 2, extra: 4 });
});

test('conte comigo: espera sem limite, e só a rodada até cinco se despede sozinha', () => {
  const g = count();
  turn(g);
  const lines = run(g, () => false, 120_000);
  expect(g.state).toMatchObject({ phase: 'esperando', round: 0, count: 0 });
  expect(lines.slice(0, 2)).toEqual(['jar.contar.junto', 'jar.contar.ate-dois']);
  for (const jumps of [2, 3]) {
    turn(g);
    for (let i = 0; i < jumps; i++) { g.jump(); run(g, () => false, 1500); }
  }
  turn(g);
  expect(g.state).toMatchObject({ phase: 'esperando', round: 2 });
  run(g, () => g.state.phase === 'fim', 45_000);
  expect(g.state.phase).toBe('fim');
});

const until = (g: SizeSession, done: () => boolean, limit = 60_000) => {
  const lines: string[] = [];
  for (let t = 0; t < limit && !done(); t += 50) lines.push(...g.tick(50));
  return lines;
};
const waits = (g: SizeSession) => () => g.state.phase === 'esperando' || g.state.phase === 'fim';

test('grande e pequeno: copia os dois amigos, escolhe em três pares, e qualquer escolha vale', () => {
  const g = new SizeSession(data.tamanho, lengths);
  expect(until(g, waits(g))).toEqual(['jar.tamanho.cresce']);
  expect(g.wanted).toBe('ARMS_RAISED');
  expect(g.onMotion('BODY_CROUCHED')).toEqual([]);
  expect(g.onMotion('ARMS_RAISED')).toEqual(['jar.tamanho.no-alto']);
  expect(until(g, waits(g))).toEqual(['jar.tamanho.encolhe']);
  expect(g.wanted).toBe('BODY_CROUCHED');
  expect(g.onMotion('BODY_CROUCHED')).toEqual(['jar.tamanho.embaixo']);
  const picks = [['ARMS_RAISED', 'grande'], ['BODY_CROUCHED', 'pequena'], ['BODY_CROUCHED', 'pequena']] as const;
  for (const [i, [motion, size]] of picks.entries()) {
    expect(until(g, waits(g))).toEqual([data.tamanho.pares[i]!.fala, 'jar.tamanho.escolha']);
    expect(g.wanted).toBeNull();
    expect(g.onMotion('JUMP')).toEqual([]);
    expect(g.onMotion(motion)).toEqual([`jar.tamanho.${size}`]);
    expect(g.state.chosen).toBe(size);
    expect(g.onMotion('ARMS_RAISED')).toEqual([]);
  }
  expect(until(g, waits(g))).toEqual(['jar.tamanho.fim']);
  expect(g.state.phase).toBe('fim');
});

test('grande e pequeno: espera sem limite e nunca escolhe pela criança', () => {
  const g = new SizeSession(data.tamanho, lengths);
  until(g, waits(g));
  expect(new Set(until(g, () => false, 40_000))).toEqual(new Set(['jar.tamanho.cresce']));
  g.choose('grande'); until(g, waits(g)); g.choose('pequena'); until(g, waits(g));
  const lines = until(g, () => false, 120_000);
  expect(g.state).toMatchObject({ phase: 'esperando', step: 2, chosen: null });
  expect(lines.slice(0, 2)).toEqual(['jar.tamanho.junto', 'jar.tamanho.escolha']);
});

const walkUntil = (g: ColorSession, done: () => boolean, limit = 60_000) => {
  const lines: string[] = [];
  for (let t = 0; t < limit && !done(); t += 50) lines.push(...g.tick(50));
  return lines;
};
const called = (g: ColorSession, call: number) => () => g.state.phase === 'esperando' && g.state.call === call;

test('cores do bosque: anda até a cor chamada, quatro vezes, sempre saindo do lugar', () => {
  const g = new ColorSession(data.cores, lengths);
  for (const [i, c] of data.cores.chamadas.entries()) {
    expect(walkUntil(g, called(g, i)).at(-1)).toBe(c.fala);
    expect(g.state.here).not.toBe(g.target);
    g.step(g.target);
    expect(walkUntil(g, () => g.state.phase === 'achou')).toEqual([data.cores.cores[c.cor as 'azul'].achou]);
  }
  expect(walkUntil(g, () => g.state.phase === 'fim')).toEqual(['jar.cores.fim']);
});

test('cores do bosque: passar por uma flor não conta; parar em outra só ganha um oi, e a chamada brilha', () => {
  const g = new ColorSession(data.cores, lengths);
  walkUntil(g, called(g, 0));
  expect(walkUntil(g, () => false, lengths['jar.cores.cade-azul'])).toEqual([]);
  g.step(0);
  expect(walkUntil(g, () => false, 400)).toEqual([]);
  g.step(1);
  expect(walkUntil(g, () => false, 2000)).toEqual(['jar.cores.oi-branca']);
  expect(g.state).toMatchObject({ phase: 'esperando', call: 0, glow: true, greeted: 1 });
  // Ficar ali não repete o oi.
  expect(walkUntil(g, () => false, 8000)).toEqual([]);
  g.step(2);
  expect(walkUntil(g, () => g.state.phase === 'achou')).toEqual(['jar.cores.achou-azul']);
});

test('cores do bosque: espera sem limite; quem já está na flor chamada não precisa sair e voltar', () => {
  const g = new ColorSession(data.cores, lengths);
  walkUntil(g, called(g, 0));
  const lines = walkUntil(g, () => false, 120_000);
  expect(g.state).toMatchObject({ phase: 'esperando', call: 0, glow: true });
  expect(lines.slice(0, 2)).toEqual(['jar.cores.junto', 'jar.cores.cade-azul']);
  g.step(2);
  walkUntil(g, () => g.state.phase === 'achou');
  g.step(0);
  expect(walkUntil(g, () => g.state.phase === 'achou' && g.state.call === 1)).toEqual(['jar.cores.cade-amarela', 'jar.cores.achou-amarela']);
});

test('formas escondidas: abre as três folhas e depois anda até cada forma', () => {
  const g = new ColorSession(data.formas, lengths);
  const { convite, ajuda, surpresas } = data.formas.escondidas;
  expect(g.open()).toEqual([]);
  for (const [i, surprise] of surpresas.entries()) {
    expect(walkUntil(g, () => g.state.phase === 'abrindo').at(-1)).toBe(convite);
    if (i === 0) {
      // Espera sem limite, e nada se abre sozinho.
      expect(walkUntil(g, () => false, 60_000).slice(0, 2)).toEqual([ajuda, convite]);
      expect(g.state).toMatchObject({ phase: 'abrindo', opened: 0 });
      expect(g.again()).toEqual([convite]);
    }
    expect(g.open()).toEqual([surprise]);
    expect(g.open()).toEqual([]);
    expect(g.state.opened).toBe(i + 1);
  }
  for (const [i, c] of data.formas.chamadas.entries()) {
    expect(walkUntil(g, called(g, i)).at(-1)).toBe(c.fala);
    expect(g.state.here).not.toBe(g.target);
    g.step(g.target);
    expect(walkUntil(g, () => g.state.phase === 'achou')).toEqual([data.formas.cores[c.cor as 'circulo'].achou]);
  }
  expect(walkUntil(g, () => g.state.phase === 'fim')).toEqual(['jar.formas.fim']);
});

test('onde cada coisa mora: anda até a casa e abaixa; nada entra sozinho', () => {
  const g = new ColorSession(data.casas, lengths);
  const { convite, ajuda } = data.casas.entrar;
  for (const [i, c] of data.casas.chamadas.entries()) {
    expect(walkUntil(g, called(g, i)).at(-1)).toBe(c.fala);
    expect(g.enter()).toEqual([]);
    expect(g.state.here).not.toBe(g.target);
    g.step(g.target);
    expect(walkUntil(g, () => g.state.phase === 'chegou')).toEqual([convite]);
    if (i === 0) {
      expect(walkUntil(g, () => false, 60_000).slice(0, 2)).toEqual([ajuda, convite]);
      expect(g.state.phase).toBe('chegou');
      expect(g.again()).toEqual([convite]);
    }
    expect(g.enter()).toEqual([data.casas.cores[c.cor as 'ninho'].achou]);
  }
  expect(walkUntil(g, () => g.state.phase === 'fim')).toEqual(['jar.casas.fim']);
});
