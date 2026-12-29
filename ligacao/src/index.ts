import { DurableObject } from 'cloudflare:workers';

/**
 * Ponte entre a TV e o aparelho da câmera. Repassa avisos curtos de um para o outro e esquece.
 * Nunca passa imagem: mensagens binárias ou longas são recusadas. O único dado guardado é o código da TV
 * e a chave aleatória que prova que é a mesma TV, apagados depois de 60 dias sem uso.
 */
type Role = 'tv' | 'camera';

const CLOSE = { trocada: 4000, codigoDeOutraTv: 4001, codigoSemTv: 4004, recusada: 4008 } as const;
const MAX_LENGTH = 1024;
const MAX_PER_SECOND = 80;
const KEEP_MS = 60 * 24 * 3600 * 1000;

interface Env { SALAS: DurableObjectNamespace<Sala> }

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const code = /^\/ligacao\/(\d{6})$/.exec(url.pathname)?.[1];
    if (!code) return new Response('Não encontrado', { status: 404 });
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('Só para o jogo', { status: 426 });
    // Outro site não pode usar a ponte pelo navegador de alguém.
    const origin = request.headers.get('Origin');
    if (!origin || new URL(origin).host !== url.host) return new Response('Recusado', { status: 403 });
    return env.SALAS.get(env.SALAS.idFromName(code)).fetch(request);
  },
} satisfies ExportedHandler<Env>;

export class Sala extends DurableObject<Env> {
  private readonly count = new Map<WebSocket, { second: number; n: number }>();

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  override async fetch(request: Request) {
    const url = new URL(request.url);
    const role: Role = url.searchParams.get('papel') === 'tv' ? 'tv' : 'camera';
    const { 0: client, 1: server } = new WebSocketPair();
    const refused = await this.refusal(role, url.searchParams.get('chave') ?? '');
    if (refused) {
      server.accept();
      server.close(refused);
      return new Response(null, { status: 101, webSocket: client });
    }
    for (const old of this.ctx.getWebSockets(role)) old.close(CLOSE.trocada);
    this.ctx.acceptWebSocket(server, [role]);
    this.announce(role, true);
    server.send(peerMessage(this.open(other(role)).length > 0));
    return new Response(null, { status: 101, webSocket: client });
  }

  /** O código é da primeira TV que o usa. A câmera só entra em código que já tem TV. */
  private async refusal(role: Role, key: string): Promise<number | null> {
    const owner = await this.ctx.storage.get<string>('chave');
    if (role === 'camera') return owner ? null : CLOSE.codigoSemTv;
    if (!/^[0-9a-f]{32}$/.test(key)) return CLOSE.recusada;
    if (owner && owner !== key) return CLOSE.codigoDeOutraTv;
    if (!owner) await this.ctx.storage.put('chave', key);
    await this.ctx.storage.setAlarm(Date.now() + KEEP_MS);
    return null;
  }

  override webSocketMessage(ws: WebSocket, message: string | ArrayBuffer) {
    if (typeof message !== 'string' || message.length > MAX_LENGTH || this.tooMany(ws)) {
      ws.close(CLOSE.recusada);
      return;
    }
    const role = this.roleOf(ws);
    for (const peer of this.open(other(role))) peer.send(message);
  }

  override webSocketClose(ws: WebSocket) {
    this.gone(ws);
  }

  override webSocketError(ws: WebSocket) {
    this.gone(ws);
  }

  override async alarm() {
    if (this.ctx.getWebSockets().length > 0) await this.ctx.storage.setAlarm(Date.now() + KEEP_MS);
    else await this.ctx.storage.deleteAll();
  }

  private gone(ws: WebSocket) {
    this.count.delete(ws);
    const role = this.roleOf(ws);
    // Se outra conexão já tomou o lugar desta, nada mudou para o outro lado.
    if (this.open(role).every((s) => s === ws)) this.announce(role, false);
  }

  private announce(role: Role, on: boolean) {
    for (const peer of this.open(other(role))) peer.send(peerMessage(on));
  }

  private open(role: Role) {
    return this.ctx.getWebSockets(role).filter((s) => s.readyState === WebSocket.OPEN);
  }

  private roleOf(ws: WebSocket): Role {
    return this.ctx.getTags(ws).includes('tv') ? 'tv' : 'camera';
  }

  private tooMany(ws: WebSocket) {
    const second = Math.floor(Date.now() / 1000);
    const c = this.count.get(ws);
    if (c?.second === second) return ++c.n > MAX_PER_SECOND;
    this.count.set(ws, { second, n: 1 });
    return false;
  }
}

const other = (role: Role): Role => (role === 'tv' ? 'camera' : 'tv');
const peerMessage = (on: boolean) => JSON.stringify({ t: 'par', ligado: on });
