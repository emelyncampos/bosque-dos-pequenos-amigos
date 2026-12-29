export interface Pairing {
  /** Seis números, mostrados na TV. */
  code: string;
  /** Só a TV tem. Prova que o código é dela quando ela abre de novo. */
  key: string;
}

export const cleanCode = (text: string) => text.replace(/\D/g, '').slice(0, 6);
export const isCode = (text: string) => /^\d{6}$/.test(text);
/** "123456" vira "123 456", mais fácil de ler de longe. */
export const spacedCode = (code: string) => `${code.slice(0, 3)} ${code.slice(3)}`;

export function parsePairing(raw: unknown): Pairing | null {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  if (typeof r.code !== 'string' || !isCode(r.code) || typeof r.key !== 'string') return null;
  return { code: r.code, key: r.key };
}

export function newPairing(): Pairing {
  const [n] = crypto.getRandomValues(new Uint32Array(1));
  const key = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
  return { code: String(n! % 1_000_000).padStart(6, '0'), key };
}

/**
 * O endereço que o adulto abre no computador da câmera. Quando a TV pega o jogo do próprio computador, pelo Wi-Fi,
 * o endereço é o dele mesmo: o navegador só libera a câmera em https ou em localhost.
 */
export const cameraAddress = ({ protocol, host, port }: Pick<Location, 'protocol' | 'host' | 'port'>) =>
  `${protocol === 'http:' ? `localhost${port && `:${port}`}` : host}/#camera`;
