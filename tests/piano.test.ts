import { describe, expect, it } from 'vitest';
import piano from '../content/activities/piano.json';
import { PianoSession, type PianoCue, type PianoMode } from '../src/engine/pianoSession';
import { BEDS, KINDS, plant } from '../src/engine/garden';
import { motionConfig } from '../src/motion/config';
import { floorPosition, ZoneMeter, type Beat, type Place, type ZoneCount } from '../src/motion/zones';
import { syntheticPose, type BodyParams } from '../src/pose/syntheticBody';
import type { BodyPose } from '../src/pose/types';
import { ASPECT, STEP, calibrate, jitter, noise } from './helpers';

/** Criança no chão de teclas. `footX` anda na imagem crua: menor é a direita dela. */
class Dancer {
  t = 0;
  hits: number[] = [];
  beats: Beat[] = [];
  leans: number[] = [];
  place: Place | null = null;
  meter: ZoneMeter;
  private p: Partial<BodyParams> = {};
  private x = 0.5;
  constructor(count: ZoneCount, private readonly filter: (p: BodyPose) => BodyPose = (p) => p, private readonly view = {}) {
    this.meter = new ZoneMeter(motionConfig, calibrate(view));
    this.meter.setCount(count);
  }
  frame(pose: BodyPose | null, ms = STEP) {
    this.t += ms;
    const u = this.meter.update(pose, ASPECT, this.t);
    this.hits.push(...u.hits);
    this.beats.push(...u.beats);
    if (u.lean) this.leans.push(u.lean);
    this.place = u.place;
  }
  go(p: Partial<BodyParams>, holdMs = 300, easeMs = 200, x = this.x) {
    const from = this.p;
    const x0 = this.x;
    for (let e = 0; e <= easeMs + holdMs; e += STEP) {
      const k = Math.min(1, e / easeMs);
      const now = Object.fromEntries((['step', 'lift', 'crouch', 'raise', 'side'] as const).map((n) => [n, (from[n] ?? 0) + ((p[n] ?? 0) - (from[n] ?? 0)) * k]));
      this.frame(this.filter(syntheticPose(now, { ...this.view, footX: x0 + (x - x0) * k })));
    }
    this.p = p;
    this.x = x;
    return this;
  }
}

const hideFeet = (p: BodyPose): BodyPose => ({ ...p, image: p.image.map((l, i) => (i >= 27 ? { ...l, visibility: 0.1 } : l)) });
/** Só o tronco pende: ombros e cabeça vão para o lado, quadril e pés ficam. `k` em troncos; positivo é a direita dela. */
const bend = (k: number) => (p: BodyPose): BodyPose => {
  const torso = Math.abs((p.image[23]!.y + p.image[24]!.y - p.image[11]!.y - p.image[12]!.y) / 2);
  return { ...p, image: p.image.map((l, i) => (i < 23 ? { ...l, x: l.x - (k * torso) / ASPECT } : l)) };
};
/** Só a mão direita sobe; a esquerda fica como em repouso. */
const oneHand = (p: BodyPose): BodyPose => {
  const rest = syntheticPose({});
  return { ...p, image: p.image.map((l, i) => ([13, 15, 17, 19, 21].includes(i) ? rest.image[i]! : l)) };
};

describe('teclas no chão', () => {
  for (const viewHeight of [1.35, 1.7, 2.6]) for (const feet of [true, false]) {
    it(`marchar numa tecla repete a nota, uma vez por pisada, com tremor, a ${viewHeight} m, ${feet ? 'com' : 'sem'} os pés à vista`, () => {
      const rnd = noise(7);
      const d = new Dancer(2, (b) => (feet ? jitter(b, rnd, 0.003) : hideFeet(jitter(b, rnd, 0.003))), { viewHeight }).go({}, 900).go({}, 900, 500, 0.4);
      expect(d.hits).toEqual([1]);
      for (let i = 0; i < 4; i++) d.go({ step: 1 }, 100).go({}, 200).go({ step: -1 }, 100).go({}, 200);
      expect(d.hits).toEqual(Array(9).fill(1));
      expect(d.beats).toEqual(Array(8).fill('pe'));
    });
  }
  it('pisada baixinha, de criança pequena, também toca', () => {
    const d = new Dancer(2).go({}, 900);
    for (let i = 0; i < 4; i++) d.go({ step: i % 2 ? -0.4 : 0.4 }, 60, 120).go({}, 250, 120);
    expect(d.beats).toEqual(Array(4).fill('pe'));
  });
  it('ficar parada, agachar e mexer os braços não toca nada', () => {
    const rnd = noise(4);
    const d = new Dancer(4, (b) => jitter(b, rnd, 0.004)).go({}, 900).go({}, 500, 500, 0.44);
    const before = d.hits.length;
    d.go({}, 20000);
    for (let i = 0; i < 3; i++) d.go({ crouch: 1 }, 500).go({}, 500).go({ raise: 1 }, 500).go({}, 500);
    expect(d.hits).toHaveLength(before);
    expect(d.beats).toEqual(['mao', 'mao', 'mao']);
  });
  for (const feet of [true, false]) {
    it(`andar para o lado chega às teclas de fora, na ordem do espelho, ${feet ? 'com' : 'sem'} os pés à vista`, () => {
      const see = feet ? (p: BodyPose) => p : hideFeet;
      const right = new Dancer(3, see).go({}).go({}, 600, 500, 0.36);
      expect(right.hits).toEqual([2]);
      expect(right.place?.zone).toBe(2);
      const left = new Dancer(3, see).go({}).go({}, 600, 500, 0.64);
      expect(left.hits).toEqual([0]);
    });
  }
  /** Inclina e volta a ficar reta. */
  const sway = (d: Dancer & { k: number }, k: number, holdMs = 500) => {
    for (let e = 0; e <= holdMs + 600; e += STEP) {
      d.k = k * Math.min(1, e / 300, Math.max(0, (holdMs + 600 - e) / 300));
      d.go({}, 0, 1);
    }
    d.k = 0;
    d.go({}, 300);
  };
  const swayer = (n: ZoneCount) => {
    const d: Dancer & { k: number } = Object.assign(new Dancer(n, (p) => bend(d?.k ?? 0)(p)), { k: 0 });
    d.go({}, 600);
    return d;
  };
  it('inclinar só o tronco leva uma tecla para aquele lado, e ficar reta não volta', () => {
    const d = swayer(4);
    for (const k of [0.35, 0.35, -0.35, -0.35, -0.35]) sway(d, k);
    expect(d.hits).toEqual([2, 3, 2, 1, 0]);
    d.go({}, 3000);
    expect(d.place?.zone).toBe(0);
    expect(d.leans).toEqual([1, 1, -1, -1, -1]);
  });
  it('com duas pedras, cada lado é uma pedra; inclinar de novo na ponta toca de novo', () => {
    const d = swayer(2);
    for (const k of [0.35, 0.35, -0.35, -0.35]) sway(d, k);
    expect(d.hits).toEqual([1, 1, 0, 0]);
  });
  it('continuar inclinada segue andando até a ponta, sem repetir nota lá', () => {
    const d = swayer(4);
    sway(d, 0.35, 6000);
    expect(d.hits).toEqual([2, 3]);
  });
  it('balancinho pequeno não muda de lugar', () => {
    const d = swayer(3);
    for (let i = 0; i < 6; i++) sway(d, i % 2 ? 0.12 : -0.12);
    expect(d.leans).toEqual([]);
  });
  it('sumir da imagem por um instante não muda a tecla', () => {
    const d = swayer(3);
    sway(d, 0.35);
    for (let i = 0; i < 5; i++) d.frame(null);
    d.go({}, 500);
    expect(d.place?.zone).toBe(2);
  });
  it('pular é uma nota só, na tecla em que ela está', () => {
    const d = new Dancer(2).go({}).go({}, 600, 400, 0.44);
    for (let i = 0; i < 3; i++) d.go({ lift: 1 }, 60, 160).go({}, 500, 160);
    expect(d.hits).toEqual([1, 1, 1, 1]);
    expect(d.beats).toEqual(['pulo', 'pulo', 'pulo']);
  });
  it('uma mão só já é uma batida, e duas seguidas são duas', () => {
    const d = new Dancer(0, oneHand).go({}, 900);
    d.go({ raise: 1 }, 40, 220).go({}, 40, 220).go({ raise: 1 }, 40, 220).go({}, 300, 220);
    expect(d.beats).toEqual(['mao', 'mao']);
    expect(d.hits).toEqual([]);
  });
  it('corpo sumido ou leitura parada nunca viram batida', () => {
    const d = new Dancer(2).go({}, 500);
    for (let i = 0; i < 6; i++) {
      d.frame(null);
      d.frame(syntheticPose({ step: 1 }));
      d.frame(syntheticPose({}), 2000);
    }
    expect([...d.hits, ...d.beats]).toEqual([]);
  });
  it('na tela, a menina fica sempre dentro da tecla que acende', () => {
    for (const n of [2, 3, 4] as const) for (let zone = 0; zone < n; zone++) for (let u = -5; u <= 5; u += 0.25) {
      const x = floorPosition({ u, zone }, n) * n;
      expect(x).toBeGreaterThanOrEqual(zone + 0.4);
      expect(x).toBeLessThanOrEqual(zone + 0.6);
    }
  });
});

const make = (mode: PianoMode, n: '2' | '3' | '4' = '2') => new PianoSession(mode, piano.frases[n], piano.tempos, {});
const run = (s: PianoSession, ms: number) => {
  const cues: PianoCue[] = [];
  for (let t = 0; t < ms; t += 100) cues.push(...s.tick(100));
  return cues;
};

describe('Piano do Bosque', () => {
  it('livre: toda tecla toca, sem fim nem cobrança, e se despede sozinho', () => {
    const s = make('livre');
    run(s, 1000);
    for (const k of [1, 0, 0]) expect(s.press(k)).toEqual([{ tipo: 'nota', tecla: k, quem: 'crianca' }]);
    expect(s.state.target).toBeNull();
    expect(run(s, 121_000).at(-1)).toEqual({ tipo: 'fala', fala: 'mus.fim' });
    expect(s.state.phase).toBe('fim');
  });
  it('guiado: espera o tempo que for, e outra tecla toca sem atrapalhar', () => {
    const s = make('guiado');
    run(s, 6000);
    expect(s.state).toMatchObject({ phase: 'convidando', target: 0, step: 0 });
    run(s, 600_000);
    expect(s.state).toMatchObject({ phase: 'convidando', target: 0 });
    expect(s.press(1)).toEqual([{ tipo: 'nota', tecla: 1, quem: 'crianca' }]);
    expect(s.state.target).toBe(0);
    s.press(0);
    expect(s.state.target).toBe(1);
  });
  for (const n of ['2', '3', '4'] as const) {
    it(`guiado com ${n} teclas vai do começo ao fim, e o adulto também consegue passar`, () => {
      const s = make('guiado', n);
      for (let i = 0; i < 400 && s.state.phase !== 'fim'; i++) { run(s, 500); if (s.state.target !== null) s.press(s.state.target); }
      expect(s.state).toMatchObject({ phase: 'fim', notes: piano.frases[n].flat().length });
      expect(piano.frases[n].flat().every((k) => k < Number(n))).toBe(true);
      expect(piano.notas[n]).toHaveLength(Number(n));
      const a = make('guiado', n);
      for (let i = 0; i < 100 && a.state.phase !== 'fim'; i++) { run(a, 500); a.skip(); }
      expect(a.state.phase).toBe('fim');
    });
  }
  it('depois de uma pausa, mostra de novo', () => {
    const s = make('guiado');
    run(s, 6000);
    expect(s.again()).toEqual([{ tipo: 'fala', fala: 'mus.guiado.intro' }]);
    expect(run(s, 3000).some((c) => c.tipo === 'nota' && c.quem === 'amigo')).toBe(true);
  });
});

describe('Jardim dos Sons', () => {
  it('é o piano livre com falas próprias: o passarinho vem uma vez, e o fim chega sozinho', () => {
    const s = make('jardim');
    expect(s.tick(100)).toEqual([{ tipo: 'fala', fala: 'mus.jardim.intro' }]);
    const cues = Array.from({ length: 30 }, (_, i) => s.press(i % 2)).flat();
    expect(cues.filter((c) => c.tipo === 'nota')).toHaveLength(30);
    expect(cues.filter((c) => c.tipo === 'fala')).toEqual([{ tipo: 'fala', fala: 'mus.jardim.passarinho' }]);
    expect(s.state.target).toBeNull();
    expect(s.again()).toEqual([{ tipo: 'fala', fala: 'mus.jardim.convite' }]);
    expect(run(s, 121_000).at(-1)).toEqual({ tipo: 'fala', fala: 'mus.jardim.fim' });
  });
  for (const stones of [2, 3, 4]) {
    it(`com ${stones} pedras, cada nota faz nascer uma flor na frente da pedra tocada`, () => {
      const room = BEDS / stones;
      for (let k = 0; k < stones; k++) {
        const full = plant(Array(room).fill(k), stones);
        expect(full.map((f) => f.bed)).toEqual(Array.from({ length: room }, (_, i) => k * room + i));
        // Canteiro cheio: nasce outra, diferente, sem tirar as demais.
        const more = plant(Array(room + 1).fill(k), stones);
        expect(more).toHaveLength(room);
        expect(new Set(more.map((f) => f.kind)).size).toBe(2);
        expect(more.every((f) => f.kind < KINDS)).toBe(true);
      }
    });
  }
  it('a ordem das pisadas é o desenho, e a flor que já nasceu não muda de lugar', () => {
    const before = plant([0, 1, 1], 2);
    expect(plant([0, 1, 1, 0], 2)).toEqual(expect.arrayContaining(before));
    expect(plant([0, 0, 1], 2)).not.toEqual(plant([1, 1, 0], 2));
  });
});
