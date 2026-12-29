import { openDB, type IDBPDatabase } from 'idb';
import type { VideoMode } from '../camera/camera';
import { parsePairing, type Pairing } from '../link/pairing';

/** Só preferências do adulto. Nenhuma imagem, medida do corpo, nome ou resultado da criança é guardado. */
export interface Settings {
  volume: number;
  narration: boolean;
  /** Ajuda mínima no reconhecimento: 0 padrão, 1 mais fácil, 2 bem mais fácil. */
  minAssist: 0 | 1 | 2;
  videoMode: VideoMode;
  cameraId: string | null;
  /** Onde fica a câmera. No automático, a TV Samsung usa outro aparelho e o resto usa a própria. */
  cameraPlace: 'auto' | 'aqui' | 'outro';
  followOneChild: boolean;
  showVideo: boolean;
  /** Teclas do Piano do Bosque. */
  pianoKeys: 2 | 3 | 4;
}

export const DEFAULT_SETTINGS: Settings = {
  volume: 0.9,
  narration: true,
  minAssist: 0,
  videoMode: 'auto',
  cameraId: null,
  cameraPlace: 'auto',
  followOneChild: true,
  showVideo: false,
  pianoKeys: 2,
};

export function normalizeSettings(raw: unknown): Settings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<keyof Settings, unknown>>;
  const d = DEFAULT_SETTINGS;
  const bool = (v: unknown, or: boolean) => (typeof v === 'boolean' ? v : or);
  return {
    volume: typeof r.volume === 'number' && r.volume >= 0 && r.volume <= 1 ? r.volume : d.volume,
    narration: bool(r.narration, d.narration),
    minAssist: r.minAssist === 1 || r.minAssist === 2 ? r.minAssist : 0,
    videoMode: r.videoMode === '720p60' || r.videoMode === '1080p30' ? r.videoMode : 'auto',
    cameraId: typeof r.cameraId === 'string' ? r.cameraId : null,
    cameraPlace: r.cameraPlace === 'aqui' || r.cameraPlace === 'outro' ? r.cameraPlace : 'auto',
    followOneChild: bool(r.followOneChild, d.followOneChild),
    showVideo: bool(r.showVideo, d.showVideo),
    pianoKeys: r.pianoKeys === 3 || r.pianoKeys === 4 ? r.pianoKeys : 2,
  };
}

/** A TV Samsung não entrega a webcam a páginas nem a aplicativos: a câmera fica em outro aparelho. */
export const usesRemoteCamera = (s: Settings, ua = navigator.userAgent, safe = globalThis.isSecureContext !== false) =>
  // Sem endereço seguro (a TV abrindo o jogo do computador, pelo Wi-Fi), a câmera daqui nunca abriria.
  s.cameraPlace === 'outro' || (s.cameraPlace === 'auto' && (/Tizen/.test(ua) || !safe));

let connection: Promise<IDBPDatabase> | null = null;
const db = () => (connection ??= openDB('bosque', 1, { upgrade: (d) => void d.createObjectStore('ajustes') }));

export async function loadSettings(): Promise<Settings> {
  try {
    return normalizeSettings(await (await db()).get('ajustes', 'adulto'));
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export async function saveSettings(s: Settings): Promise<void> {
  try {
    await (await db()).put('ajustes', s, 'adulto');
  } catch {
    // Navegador sem armazenamento (janela anônima): vale só para esta sessão.
  }
}

/** Código que liga a TV ao aparelho da câmera, para digitar uma vez só. */
export async function loadPairing(role: 'tv' | 'camera'): Promise<Pairing | null> {
  try {
    return parsePairing(await (await db()).get('ajustes', `ligacao-${role}`));
  } catch {
    return null;
  }
}

export async function savePairing(role: 'tv' | 'camera', p: Pairing): Promise<void> {
  try {
    await (await db()).put('ajustes', p, `ligacao-${role}`);
  } catch {
    // Sem armazenamento: o código vale só enquanto a página estiver aberta.
  }
}

/** Em que volta o passeio parou. Só o número da volta: nada do que a criança fez. */
export async function loadLap(): Promise<number> {
  try {
    const lap: unknown = await (await db()).get('ajustes', 'passeio-volta');
    return typeof lap === 'number' && Number.isInteger(lap) && lap >= 0 ? lap : 0;
  } catch {
    return 0;
  }
}

export async function saveLap(lap: number): Promise<void> {
  try {
    await (await db()).put('ajustes', lap, 'passeio-volta');
  } catch {
    // Sem armazenamento: vale só enquanto a página estiver aberta.
  }
}
