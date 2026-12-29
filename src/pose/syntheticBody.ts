import type { BodyPose, Landmark } from './types';

/**
 * Corpo de mentira com proporções de criança pequena (cerca de 1 metro).
 * Serve ao simulador, aos testes automáticos e aos bonecos provisórios de demonstração.
 */
export interface BodyParams {
  raise: number;
  open: number;
  forward: number;
  crouch: number;
  /** -1 = esquerda da criança, 1 = direita da criança. */
  side: number;
  /** Pulo: 1 = pés a 12 cm do chão. */
  lift: number;
  /** Pé no ar: -1 = o direito, 1 = o esquerdo. */
  step: number;
}

export const REST: BodyParams = { raise: 0, open: 0, forward: 0, crouch: 0, side: 0, lift: 0, step: 0 };

type V3 = [number, number, number];
const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const norm = (v: V3): V3 => {
  const n = Math.hypot(...v) || 1;
  return [v[0] / n, v[1] / n, v[2] / n];
};

const TORSO = 0.3;
const THIGH = 0.21;
const SHIN = 0.21;
const UPPER_ARM = 0.17;
const FOREARM = 0.15;

/** Pontos em metros: x para a direita da imagem, y para baixo, z negativo na direção da câmera. Chão em y = 0. */
export function buildBodyPoints(p: BodyParams): V3[] {
  const points: V3[] = Array.from({ length: 33 }, () => [0, 0, 0] as V3);
  const drop = p.crouch * 0.26;
  // A direita da criança aparece à esquerda na imagem da câmera.
  const shift = -p.side * 0.26;
  const hipY = -(THIGH + SHIN + 0.04) + drop;
  const hip: V3 = [shift, hipY, p.crouch * 0.08];
  const tilt = -p.side * 0.12;
  const shoulder: V3 = [hip[0] + tilt, hipY - Math.sqrt(TORSO ** 2 - tilt ** 2), hip[2] - p.crouch * 0.05];

  for (const s of [1, -1] as const) {
    const o = s === 1 ? 0 : 1; // par = esquerda da criança
    const sh = add(shoulder, [0.11 * s, 0, 0]);
    const hp = add(hip, [0.065 * s, 0, 0]);
    const rest = Math.max(0, 1 - p.raise - p.open - p.forward);
    const dir = norm([
      s * (0.15 * rest + 0.2 * p.raise + p.open + 0.05 * p.forward),
      rest - p.raise + 0.05 * p.open + 0.1 * p.forward,
      -p.forward - 0.02,
    ]);
    points[11 + o] = sh;
    points[13 + o] = add(sh, dir, UPPER_ARM);
    points[15 + o] = add(sh, dir, UPPER_ARM + FOREARM);
    const ankle: V3 = [shift * 0.95 + 0.08 * s, -0.04, 0];
    const half = Math.hypot(ankle[0] - hp[0], ankle[1] - hp[1], ankle[2] - hp[2]) / 2;
    const bend = Math.sqrt(Math.max(0, THIGH ** 2 - half ** 2));
    points[23 + o] = hp;
    points[25 + o] = [(hp[0] + ankle[0]) / 2 + s * bend * 0.6, (hp[1] + ankle[1]) / 2, (hp[2] + ankle[2]) / 2 - bend * 0.8];
    points[27 + o] = ankle;
    points[29 + o] = add(ankle, [0, 0.03, 0.03]);
    points[31 + o] = add(ankle, [0.02 * s, 0.04, -0.09]);
    for (const hand of [17, 19, 21]) points[hand + o] = add(sh, dir, UPPER_ARM + FOREARM + 0.05);
  }
  for (const [ankle, k] of [[27, p.step], [28, -p.step]] as const) {
    if (k <= 0) continue;
    for (const i of [ankle, ankle + 2, ankle + 4]) points[i] = add(points[i]!, [0, -0.12 * k, 0]);
    points[ankle - 2] = add(points[ankle - 2]!, [0, -0.06 * k, -0.08 * k]);
  }
  const head = add(shoulder, [tilt * 0.4, -0.16, -0.05]);
  for (let i = 0; i <= 10; i++) points[i] = add(head, [((i % 2) - 0.5) * 0.04 * (i > 0 ? 1 : 0), 0, 0]);
  return p.lift ? points.map((q) => add(q, [0, -0.12 * p.lift, 0])) : points;
}

export interface ViewParams {
  aspect: number;
  /** Quantos metros cabem na altura da imagem. Maior = criança mais longe. */
  viewHeight: number;
  /** Posição dos pés na imagem, de 0 a 1. */
  footX: number;
  footY: number;
}

export const DEFAULT_VIEW: ViewParams = { aspect: 16 / 9, viewHeight: 1.7, footX: 0.5, footY: 0.92 };

export function syntheticPose(params: Partial<BodyParams>, view: Partial<ViewParams> = {}): BodyPose {
  const v = { ...DEFAULT_VIEW, ...view };
  const pts = buildBodyPoints({ ...REST, ...params });
  const hip = add(pts[23]!, pts[24]!).map((n) => n / 2) as V3;
  const world: Landmark[] = pts.map((p) => ({ x: p[0] - hip[0], y: p[1] - hip[1], z: p[2] - hip[2], visibility: 0.98 }));
  const image: Landmark[] = pts.map((p) => ({
    x: v.footX + p[0] / (v.viewHeight * v.aspect),
    y: v.footY + p[1] / v.viewHeight,
    z: p[2] / v.viewHeight,
    visibility: 0.98,
  }));
  return { image, world };
}
