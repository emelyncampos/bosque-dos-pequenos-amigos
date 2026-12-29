import { cameraSupport, listCameras } from './camera';

/** `resolver`: o adulto consegue arrumar. `impede`: este aparelho não serve. */
export type CheckLevel = 'ok' | 'atencao' | 'resolver' | 'impede';

export interface Check {
  id: string;
  label: string;
  level: CheckLevel;
  detail: string;
}

export type Verdict = 'pronto' | 'com-limites' | 'falta-algo' | 'nao-funciona';

export function verdictOf(checks: Check[]): Verdict {
  const has = (level: CheckLevel) => checks.some((c) => c.level === level);
  return has('impede') ? 'nao-funciona' : has('resolver') ? 'falta-algo' : has('atencao') ? 'com-limites' : 'pronto';
}

export const VERDICT_TEXT: Record<Verdict, string> = {
  pronto: 'Este aparelho está pronto para jogar.',
  'com-limites': 'Funciona, com os pontos de atenção abaixo.',
  'falta-algo': 'Falta resolver um item antes de jogar.',
  'nao-funciona': 'O jogo com câmera não funciona neste aparelho. Use um notebook ou mini PC ligado à TV por HDMI.',
};

/** Aparelho e navegador, em palavras simples. */
export function describeBrowser(ua: string): string {
  const tizen = /Tizen (\d+(?:\.\d+)?)/.exec(ua);
  const chrome = /Chrom(?:e|ium)\/(\d+)/.exec(ua);
  if (tizen) return `TV Samsung com Tizen ${tizen[1]}${chrome ? `, motor Chromium ${chrome[1]}` : ''}`;
  if (/Edg\//.test(ua) && chrome) return `Edge ${chrome[1]}`;
  if (chrome) return `Chrome ${chrome[1]}`;
  const ff = /Firefox\/(\d+)/.exec(ua);
  if (ff) return `Firefox ${ff[1]}`;
  const sf = /Version\/(\d+(?:\.\d+)?).*Safari/.exec(ua);
  if (sf) return `Safari ${sf[1]}`;
  return ua;
}

function hasSimd(): boolean {
  try {
    // Menor programa WebAssembly que usa uma instrução SIMD.
    return WebAssembly.validate(new Uint8Array([
      0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11,
    ]));
  } catch {
    return false;
  }
}

async function cameraPermission(): Promise<string> {
  try {
    return (await navigator.permissions.query({ name: 'camera' as PermissionName })).state;
  } catch {
    return 'unknown';
  }
}

/** Tudo o que dá para saber sem acender a câmera. */
export async function runDiagnostics(remoteCamera = false): Promise<Check[]> {
  const checks: Check[] = [];
  const add = (id: string, label: string, level: CheckLevel, detail: string) => checks.push({ id, label, level, detail });

  add('navegador', 'Aparelho e navegador', 'ok', describeBrowser(navigator.userAgent));

  if (remoteCamera) {
    add('camera', 'Câmera', 'ok', 'Fica em outro aparelho, por Wi-Fi. O código aparece ao começar o jogo.');
  } else {
    await checkOwnCamera(add);
  }

  add('voz', 'Falas', 'ok', 'Gravadas no próprio jogo. Se não ouvir, confira o volume da TV e o som na abertura.');

  const offline = 'serviceWorker' in navigator && !!navigator.serviceWorker.controller;
  add('offline', 'Uso sem internet', 'ok', offline ? 'Jogo guardado neste aparelho.' : 'Fica disponível depois da primeira abertura completa.');
  return checks;
}

async function checkOwnCamera(add: (id: string, label: string, level: CheckLevel, detail: string) => void) {
  const missing = cameraSupport();
  if (missing === 'SEM_HTTPS') add('endereco', 'Endereço seguro', 'resolver', 'A câmera só funciona em https:// ou em localhost.');
  else add('endereco', 'Endereço seguro', 'ok', location.origin);
  if (missing === 'SEM_SUPORTE') {
    add('camera', 'Câmera', 'impede', 'Este navegador não oferece acesso à câmera.');
  } else if (!missing) {
    let count = 0;
    try {
      count = (await listCameras()).length;
    } catch { /* tratado como nenhuma */ }
    const permission = await cameraPermission();
    if (count === 0) add('camera', 'Câmera', 'resolver', 'Nenhuma câmera encontrada. Confira o cabo USB e atualize a página.');
    else if (permission === 'denied') add('camera', 'Câmera', 'resolver', 'A câmera está bloqueada para este endereço. Libere no cadeado, ao lado do endereço.');
    // A TV Samsung lista a webcam e recusa na hora de ligar: só o teste com a câmera responde.
    else if (/Tizen/.test(navigator.userAgent) && permission !== 'granted') add('camera', 'Câmera', 'resolver', `${count} encontrada(s), mas o navegador da TV pode não deixar ligar. Confirme em "Testar com a câmera".`);
    else add('camera', 'Câmera', 'ok', `${count} encontrada(s). ${permission === 'granted' ? 'Permissão já dada.' : 'A permissão será pedida ao começar.'}`);
  }

  if (typeof WebAssembly === 'undefined') add('motor', 'Motor de reconhecimento', 'impede', 'Este navegador não tem WebAssembly.');
  else if (!hasSimd()) add('motor', 'Motor de reconhecimento', 'atencao', 'Só a versão lenta do motor funciona aqui.');
  else add('motor', 'Motor de reconhecimento', 'ok', 'Versão rápida disponível.');

  const gl = document.createElement('canvas').getContext('webgl2');
  add('video', 'Placa de vídeo', gl ? 'ok' : 'atencao', gl ? 'WebGL 2 disponível.' : 'Sem WebGL 2: o reconhecimento usa só o processador e pode ficar lento.');
}
