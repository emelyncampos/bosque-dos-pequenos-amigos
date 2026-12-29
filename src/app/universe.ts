import raw from '../../content/universo.json';
import type { LineId } from '../audio/narrator';
import type { AssetId } from '../components/AssetSlot';
import type { EpisodeId } from './episodes';
import type { DanceScript } from './screens/Dance';
import type { PianoMode } from '../engine/pianoSession';

export type Play = 'historia' | 'movimentos' | 'piano' | 'danca' | 'eco' | 'orquestra' | 'maestro' | 'folhinha' | 'plantar' | 'contar' | 'tamanho' | 'cores' | 'formas' | 'casas' | 'espelho' | 'poses' | 'baile' | 'ponte' | 'flor' | 'sons' | 'noite' | 'alongar' | 'luzes';

export interface Activity {
  id: string;
  nome: string;
  fala: LineId;
  status: 'publicada' | 'em-teste';
  tela: Play;
  modo?: PianoMode;
  roteiro?: DanceScript;
  episodio?: EpisodeId;
  /** Ilustração inteira do cartão. Sem ela, a figura fica sobre o cenário. */
  capa?: AssetId;
  cenario?: AssetId;
  controles: string[];
  arte: AssetId;
}

export interface Place {
  id: string;
  nome: string;
  fala: LineId;
  cenario: AssetId;
  /** O pedaço da pintura do mapa que é o lugar, em % da imagem. */
  area: { x: number; y: number; w: number; h: number };
  letreiro: 'em-cima' | 'embaixo';
  brincadeiras: Activity[];
}

export interface TrailPoint { x: number; y: number; lugar?: string }
/** A trilha pintada no mapa, do primeiro ao último lugar. */
export const TRAIL: readonly TrailPoint[] = raw.caminho;
export const GESTURES = raw.gestos;

const all = raw.brincadeiras as Activity[];

/** Só lugares com brincadeira pronta: a criança nunca encontra uma porta fechada. Na ordem da trilha. */
export const PLACES: Place[] = TRAIL.flatMap((p) => raw.lugares.filter((l) => l.id === p.lugar && l.brincadeiras.length > 0))
  .map((l) => ({ ...l, brincadeiras: l.brincadeiras.map((id) => all.find((a) => a.id === id)!) }) as Place);

export const activityById = (id: string): Activity => all.find((a) => a.id === id)!;
/** As que só funcionam com a câmera ficam de fora do passeio pelo controle. */
export const NEED_CAMERA: readonly string[] = all.filter((a) => !a.controles.includes('controle')).map((a) => a.id);
