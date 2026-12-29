import { newPairing, type Pairing } from './pairing';
import { parseMessage, type Message } from './protocol';

/** Conversa entre os dois aparelhos, vista por quem a usa. */
export interface Channel {
  /** O outro lado está aí e respondendo. */
  readonly peer: boolean;
  send(m: Message): void;
  onMessage(fn: (m: Message) => void): () => void;
  onPeer(fn: (here: boolean) => void): () => void;
}

export type LinkPhase = 'parada' | 'conectando' | 'esperando' | 'ligada' | 'codigo-errado' | 'trocada';
export interface LinkStatus { phase: LinkPhase; code: string }

const BEAT_MS = 3000;
/** Silêncio que significa que o outro aparelho dormiu, travou ou perdeu o Wi-Fi. */
const SILENCE_MS = 10_000;
const ALIVE = '{"t":"vivo"}';

/** Liga este aparelho à ponte, no próprio endereço do jogo, e religa sozinho quando a rede volta. */
export class DeviceLink implements Channel {
  peer = false;
  private status: LinkStatus = { phase: 'parada', code: '' };
  private pairing: Pairing | null = null;
  private ws: WebSocket | null = null;
  private beat: ReturnType<typeof setInterval> | null = null;
  private retry: ReturnType<typeof setTimeout> | null = null;
  private attempts = 0;
  private heard = 0;
  private peerHeard = 0;
  private readonly watchers = new Set<() => void>();
  private readonly messageFns = new Set<(m: Message) => void>();
  private readonly peerFns = new Set<(here: boolean) => void>();

  constructor(private readonly role: 'tv' | 'camera', private readonly onNewPairing: (p: Pairing) => void = () => {}) {}

  readonly getStatus = () => this.status;
  readonly subscribe = (fn: () => void) => {
    this.watchers.add(fn);
    return () => void this.watchers.delete(fn);
  };

  onMessage(fn: (m: Message) => void) {
    this.messageFns.add(fn);
    return () => void this.messageFns.delete(fn);
  }

  onPeer(fn: (here: boolean) => void) {
    this.peerFns.add(fn);
    return () => void this.peerFns.delete(fn);
  }

  send(m: Message) {
    if (this.peer && this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(m));
  }

  open(pairing: Pairing) {
    this.close();
    this.pairing = pairing;
    this.attempts = 0;
    this.connect();
    this.beat = setInterval(this.check, BEAT_MS);
  }

  close() {
    if (this.beat) clearInterval(this.beat);
    this.beat = null;
    this.drop();
    this.setStatus('parada');
  }

  private connect() {
    const p = this.pairing!;
    const url = new URL(`/ligacao/${p.code}`, location.href);
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
    url.hash = '';
    url.search = this.role === 'tv' ? `?papel=tv&chave=${p.key}` : '?papel=camera';
    this.setStatus('conectando');
    this.heard = performance.now();
    const ws = new WebSocket(url);
    this.ws = ws;
    ws.onmessage = (e) => ws === this.ws && this.receive(String(e.data));
    ws.onclose = (e) => ws === this.ws && this.lost(e.code);
  }

  private receive(text: string) {
    const now = performance.now();
    this.heard = now;
    if (text === 'pong') return;
    if (text.startsWith('{"t":"par"')) {
      this.attempts = 0;
      this.peerHeard = now;
      this.setPeer(text.includes('true'));
      return;
    }
    this.peerHeard = now;
    if (!this.peer) this.setPeer(true);
    if (text === ALIVE) return;
    const m = parseMessage(text);
    if (m) this.messageFns.forEach((fn) => fn(m));
  }

  private readonly check = () => {
    if (!this.ws) return;
    const now = performance.now();
    if (now - this.heard > SILENCE_MS) return this.lost(0);
    if (this.peer && now - this.peerHeard > SILENCE_MS) this.setPeer(false);
    if (this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send('ping');
    this.ws.send(ALIVE);
  };

  private lost(code: number) {
    this.drop();
    if (code === 4000) return this.setStatus('trocada');
    if (code === 4004) return this.setStatus('codigo-errado');
    if (code === 4001) {
      // Outra TV já usa este código: sorteia outro.
      this.pairing = newPairing();
      this.onNewPairing(this.pairing);
    }
    this.setStatus('conectando');
    this.retry = setTimeout(() => this.connect(), Math.min(5000, 400 * 2 ** this.attempts++));
  }

  private drop() {
    if (this.retry) clearTimeout(this.retry);
    this.retry = null;
    const ws = this.ws;
    this.ws = null;
    ws?.close();
    if (this.peer) {
      this.peer = false;
      this.peerFns.forEach((fn) => fn(false));
    }
  }

  private setPeer(here: boolean) {
    const changed = here !== this.peer;
    this.peer = here;
    this.setStatus(here ? 'ligada' : 'esperando');
    if (changed) this.peerFns.forEach((fn) => fn(here));
  }

  private setStatus(phase: LinkPhase) {
    const code = this.pairing?.code ?? '';
    if (phase === this.status.phase && code === this.status.code) return;
    this.status = { phase, code };
    this.watchers.forEach((fn) => fn());
  }
}
