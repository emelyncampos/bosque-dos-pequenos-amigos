import type { SessionProblem, SessionSnapshot } from '../engine/gameSession';
import type { Stance } from '../motion/stance';
import type { Beat, Place, Side, ZoneCount } from '../motion/zones';
import { MOTION_TYPES, type MotionProgress, type MotionType } from '../motion/types';

/**
 * Tudo o que passa entre a TV e o aparelho da câmera. São avisos com nome e alguns números.
 * Não existe mensagem com imagem, som, rosto ou pontos do corpo, e o que não estiver aqui é ignorado.
 */
export type RemoteState = Pick<SessionSnapshot,
  'phase' | 'problem' | 'hint' | 'calibration' | 'partialCalibration' | 'tracking' | 'people' | 'fps' | 'inferenceMs' | 'brightness'>;

/** Muda quando a TV passa a depender de algo novo da câmera. Página da câmera com número menor precisa ser recarregada. */
export const PROTOCOL = 4;

/** `vez` numera cada ligada da câmera: resposta atrasada de uma ligada antiga não vale. */
export type ToCamera =
  | { t: 'ola' }
  | { t: 'ligar'; vez: number; recalibrar: boolean }
  | { t: 'desligar' }
  | { t: 'esperar'; tipo: MotionType | null }
  | { t: 'ajuda'; nivel: number }
  | { t: 'zonas'; quantas: ZoneCount };

export type ToTv =
  | { t: 'pronta'; sim: boolean; versao: number }
  | { t: 'estado'; vez: number; estado: RemoteState }
  | { t: 'movimento'; vez: number; tipo: MotionType; fase: 'start' | 'end'; certeza: number; ajuda: number }
  | { t: 'zona'; vez: number; zona: number }
  | { t: 'batida'; vez: number; jeito: Beat }
  | { t: 'lado'; vez: number; lado: Side }
  /**
   * `lugar` são dois números: o quanto a criança pende para um lado e a tecla em que a menina está.
   * `postura` são três, de 0 a 1: pé no alto, pernas abertas e mãos juntas.
   */
  | { t: 'progresso'; vez: number; alguem: boolean; p: number[]; lugar: [number, number] | null; postura: [number, number, number] | null };

export type Message = ToCamera | ToTv;

const PHASES = ['abrindo', 'carregando', 'calibrando', 'jogando', 'erro'] as const;
const PROBLEMS: readonly SessionProblem[] = [
  'SEM_HTTPS', 'SEM_SUPORTE', 'PERMISSAO_NEGADA', 'SEM_CAMERA', 'CAMERA_OCUPADA', 'DESCONHECIDO', 'CAMERA_DESCONECTADA', 'MOTOR_FALHOU',
];
const ZONES: readonly ZoneCount[] = [0, 2, 3, 4];
const BEATS: readonly Beat[] = ['pe', 'pulo', 'mao'];
const HINTS = ['SEM_NINGUEM', 'CHEGUE_PARA_TRAS', 'CHEGUE_MAIS_PERTO', 'VENHA_PARA_O_MEIO', 'FIQUE_PARADINHO', 'MUITO_BEM'] as const;

const num = (v: unknown, hi = 1) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(0, v)) : 0);
const oneOf = <T,>(list: readonly T[], v: unknown) => (list.includes(v as T) ? (v as T) : null);
const round = (v: number) => Math.round(v * 100) / 100;

export const packProgress = (p: MotionProgress) => MOTION_TYPES.map((t) => round(p[t]));
export const unpackProgress = (p: number[]) => Object.fromEntries(MOTION_TYPES.map((t, i) => [t, num(p[i])])) as MotionProgress;

const MAX_U = 1;
export const packPlace = (p: Place | null | undefined): [number, number] | null => (p ? [round(Math.max(-MAX_U, Math.min(MAX_U, p.u))), p.zone] : null);
function parsePlace(raw: unknown): [number, number] | null {
  if (!Array.isArray(raw)) return null;
  const [u, zone] = raw as unknown[];
  return typeof u === 'number' && Math.abs(u) <= MAX_U && (zone === 0 || zone === 1 || zone === 2 || zone === 3) ? [u, zone] : null;
}

export const packStance = (s: Stance | null | undefined): [number, number, number] | null => (s ? [round(s.footUp), round(s.legsWide), round(s.handsTogether)] : null);
export const unpackStance = (p: [number, number, number] | null): Stance | null => (p && { footUp: p[0], legsWide: p[1], handsTogether: p[2] });
const parseStance = (raw: unknown): [number, number, number] | null => (Array.isArray(raw) && raw.length === 3 ? [num(raw[0]), num(raw[1]), num(raw[2])] : null);

export function packState(s: SessionSnapshot): RemoteState {
  return {
    phase: s.phase, problem: s.problem, hint: s.hint, calibration: round(s.calibration), partialCalibration: s.partialCalibration,
    tracking: s.tracking, people: s.people, fps: s.fps, inferenceMs: s.inferenceMs,
    brightness: s.brightness === null ? null : round(s.brightness),
  };
}

function parseState(raw: unknown): RemoteState | null {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const phase = oneOf(PHASES, r.phase);
  if (!phase) return null;
  return {
    phase,
    problem: phase === 'erro' ? oneOf(PROBLEMS, r.problem) ?? 'DESCONHECIDO' : null,
    hint: oneOf(HINTS, r.hint) ?? 'SEM_NINGUEM',
    calibration: num(r.calibration),
    partialCalibration: r.partialCalibration === true,
    tracking: r.tracking === 'ok' ? 'ok' : 'perdida',
    people: num(r.people, 9), fps: num(r.fps, 240), inferenceMs: num(r.inferenceMs, 60_000),
    brightness: r.brightness === null ? null : num(r.brightness),
  };
}

/** Confere cada mensagem que chega. O que não for reconhecido vira nulo. */
export function parseMessage(text: string): Message | null {
  let r: Record<string, unknown>;
  try {
    r = JSON.parse(text) as Record<string, unknown>;
  } catch {
    return null;
  }
  if (!r || typeof r !== 'object') return null;
  const vez = num(r.vez, Number.MAX_SAFE_INTEGER);
  const tipo = oneOf(MOTION_TYPES, r.tipo);
  switch (r.t) {
    case 'ligar': return { t: 'ligar', vez, recalibrar: r.recalibrar === true };
    case 'ola': return { t: 'ola' };
    case 'desligar': return { t: 'desligar' };
    case 'esperar': return { t: 'esperar', tipo };
    case 'ajuda': return { t: 'ajuda', nivel: Math.round(num(r.nivel, 3)) };
    case 'zonas': return { t: 'zonas', quantas: oneOf(ZONES, r.quantas) ?? 0 };
    case 'zona': return typeof r.zona === 'number' && Number.isInteger(r.zona) && r.zona >= 0 && r.zona < 4 ? { t: 'zona', vez, zona: r.zona } : null;
    case 'pronta': return { t: 'pronta', sim: r.sim === true, versao: num(r.versao, 999) };
    case 'lado': return r.lado === 1 || r.lado === -1 ? { t: 'lado', vez, lado: r.lado } : null;
    case 'batida': {
      const jeito = oneOf(BEATS, r.jeito);
      return jeito && { t: 'batida', vez, jeito };
    }
    case 'estado': {
      const estado = parseState(r.estado);
      return estado && { t: 'estado', vez, estado };
    }
    case 'movimento':
      return tipo && { t: 'movimento', vez, tipo, fase: r.fase === 'end' ? 'end' : 'start', certeza: num(r.certeza), ajuda: num(r.ajuda, 3) };
    case 'progresso':
      return Array.isArray(r.p) ? { t: 'progresso', vez, alguem: r.alguem === true, p: (r.p as unknown[]).slice(0, MOTION_TYPES.length).map((v) => num(v)), lugar: parsePlace(r.lugar), postura: parseStance(r.postura) } : null;
    default: return null;
  }
}
