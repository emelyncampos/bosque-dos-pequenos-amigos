import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CameraHost } from '../src/engine/cameraHost';
import { INITIAL, type GameSession, type LiveFrame, type SessionSnapshot } from '../src/engine/gameSession';
import { RemoteSession } from '../src/engine/remoteSession';
import type { Channel } from '../src/link/deviceLink';
import { cameraAddress, cleanCode, newPairing, parsePairing, spacedCode } from '../src/link/pairing';
import { packProgress, parseMessage, unpackProgress, type Message } from '../src/link/protocol';
import type { Beat, Side } from '../src/motion/zones';
import { emptyProgress, type MotionEvent } from '../src/motion/types';
import { syntheticPose } from '../src/pose/syntheticBody';
import { DEFAULT_SETTINGS, normalizeSettings, usesRemoteCamera } from '../src/storage/settings';

/** Dois lados ligados, passando pelo mesmo texto que vai pela rede. */
class FakeChannel implements Channel {
  peer = false;
  other!: FakeChannel;
  sent: string[] = [];
  private messages: ((m: Message) => void)[] = [];
  private peers: ((h: boolean) => void)[] = [];
  send(m: Message) {
    if (!this.peer) return;
    const text = JSON.stringify(m);
    this.sent.push(text);
    const parsed = parseMessage(text);
    if (parsed && this.other.peer) this.other.messages.forEach((fn) => fn(parsed));
  }
  onMessage(fn: (m: Message) => void) { this.messages.push(fn); return () => { this.messages = []; }; }
  onPeer(fn: (h: boolean) => void) { this.peers.push(fn); return () => { this.peers = []; }; }
  setPeer(h: boolean) { this.peer = h; this.peers.forEach((fn) => fn(h)); }
}

/** Câmera de mentira do outro aparelho. */
class FakeSession implements GameSession {
  readonly video = null;
  snap: SessionSnapshot = INITIAL;
  starts: boolean[] = [];
  on = false;
  expected: string | null = null;
  assist = 0;
  private subs = new Set<() => void>();
  private motions = new Set<(e: MotionEvent) => void>();
  private frames = new Set<(f: LiveFrame) => void>();
  getSnapshot = () => this.snap;
  subscribe = (fn: () => void) => { this.subs.add(fn); return () => void this.subs.delete(fn); };
  onMotion = (fn: (e: MotionEvent) => void) => { this.motions.add(fn); return () => void this.motions.delete(fn); };
  private zoneFns = new Set<(z: number) => void>();
  zoneCount = 0;
  onZone = (fn: (z: number) => void) => { this.zoneFns.add(fn); return () => void this.zoneFns.delete(fn); };
  private beatFns = new Set<(b: Beat) => void>();
  onBeat = (fn: (b: Beat) => void) => { this.beatFns.add(fn); return () => void this.beatFns.delete(fn); };
  beat(b: Beat) { this.beatFns.forEach((fn) => fn(b)); }
  private leanFns = new Set<(s: Side) => void>();
  onLean = (fn: (s: Side) => void) => { this.leanFns.add(fn); return () => void this.leanFns.delete(fn); };
  lean(s: Side) { this.leanFns.forEach((fn) => fn(s)); }
  setZones(n: number) { this.zoneCount = n; }
  zone(z: number) { this.zoneFns.forEach((fn) => fn(z)); }
  onFrame = (fn: (f: LiveFrame) => void) => { this.frames.add(fn); return () => void this.frames.delete(fn); };
  set(p: Partial<SessionSnapshot>) { this.snap = { ...this.snap, ...p }; this.subs.forEach((fn) => fn()); }
  async start(_s: unknown, { recalibrate = false } = {}) { this.starts.push(recalibrate); this.on = true; this.set({ ...INITIAL, phase: 'calibrando' }); }
  stop() { this.on = false; this.set({ phase: 'desligada' }); }
  expect(t: string | null) { this.expected = t; }
  setAssist(l: number) { this.assist = l; }
  motion(e: MotionEvent) { this.motions.forEach((fn) => fn(e)); }
  frame(f: LiveFrame) { this.frames.forEach((fn) => fn(f)); }
}

const setup = () => {
  const tv = new FakeChannel();
  const mac = new FakeChannel();
  tv.other = mac;
  mac.other = tv;
  const camera = new FakeSession();
  const game = new RemoteSession(tv);
  const host = new CameraHost(mac, camera, () => DEFAULT_SETTINGS);
  const link = (on: boolean) => { tv.setPeer(on); mac.setPeer(on); };
  return { tv, mac, camera, game, host, link };
};
const phase = (g: GameSession) => g.getSnapshot().phase;

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe('câmera em outro aparelho', () => {
  it('a TV pede as teclas do chão e recebe só o número da que foi pisada', () => {
    const { camera, game, link, mac } = setup();
    const heard: number[] = [];
    game.onZone((z) => heard.push(z));
    link(true);
    game.setZones(2);
    void game.start(DEFAULT_SETTINGS);
    camera.set({ phase: 'jogando' });
    expect(camera.zoneCount).toBe(2);
    camera.zone(1);
    camera.zone(3);
    expect(heard).toEqual([1]);
    expect(JSON.parse(mac.sent.at(-1)!)).toEqual({ t: 'zona', vez: expect.any(Number), zona: 3 });
    link(false);
    camera.setZones(0);
    link(true);
    vi.advanceTimersByTime(2000);
    expect(camera.zoneCount).toBe(2);
    game.setZones(0);
    expect(camera.zoneCount).toBe(0);
  });
  it('a TV recebe o lugar no chão e as batidas, só como números e nomes', () => {
    const { camera, game, link, mac } = setup();
    const beats: string[] = [];
    let place: LiveFrame['place'];
    game.onBeat((b) => beats.push(b));
    game.onFrame((f) => { place = f.place; });
    link(true);
    game.setZones(2);
    void game.start(DEFAULT_SETTINGS);
    camera.set({ phase: 'jogando' });
    const sides: number[] = [];
    game.onLean((s) => sides.push(s));
    camera.lean(-1);
    expect(sides).toEqual([-1]);
    expect(parseMessage('{"t":"lado","vez":1,"lado":2}')).toBeNull();
    camera.beat('mao');
    camera.frame({ body: syntheticPose({}), others: [], progress: emptyProgress(), aspect: 16 / 9, place: { u: 0.81234, zone: 1 } });
    vi.advanceTimersByTime(100);
    expect(beats).toEqual(['mao']);
    expect(place).toEqual({ u: 0.81, zone: 1 });
    expect(JSON.parse(mac.sent.at(-1)!).lugar).toEqual([0.81, 1]);
    expect(parseMessage('{"t":"batida","vez":1,"jeito":"rosto"}')).toBeNull();
    expect(parseMessage('{"t":"progresso","vez":1,"alguem":true,"p":[],"lugar":[1,9]}')).toMatchObject({ lugar: null });
  });
  it('página da câmera de versão antiga: a TV explica, e continua quando ela é recarregada', () => {
    const { camera, game, link, mac, tv } = setup();
    tv.setPeer(true);
    mac.peer = true;
    mac.send({ t: 'pronta', sim: true } as Message);
    void game.start(DEFAULT_SETTINGS);
    expect(game.getSnapshot()).toMatchObject({ phase: 'erro', problem: 'CAMERA_ANTIGA' });
    expect(camera.on).toBe(false);
    link(false);
    link(true);
    expect(camera.on).toBe(true);
    expect(phase(game)).toBe('calibrando');
  });
  it('só acende quando a TV pede, e apaga quando a TV manda', () => {
    const { camera, game, link } = setup();
    link(true);
    expect(camera.on).toBe(false);
    void game.start(DEFAULT_SETTINGS, { recalibrate: true });
    expect(camera.starts).toEqual([true]);
    expect(phase(game)).toBe('calibrando');
    game.stop();
    expect(camera.on).toBe(false);
    expect(phase(game)).toBe('desligada');
  });

  it('leva o movimento até o jogo e a expectativa até a câmera', () => {
    const { camera, game, link } = setup();
    const seen: string[] = [];
    game.onMotion((e) => seen.push(`${e.type}.${e.phase}`));
    link(true);
    void game.start(DEFAULT_SETTINGS, { recalibrate: true });
    camera.set({ phase: 'jogando' });
    game.expect('ARMS_OPEN');
    game.setAssist(2);
    camera.motion({ type: 'ARMS_OPEN', phase: 'start', at: 1, confidence: 0.9, assist: 2 });
    expect([camera.expected, camera.assist]).toEqual(['ARMS_OPEN', 2]);
    expect(seen).toEqual(['ARMS_OPEN.start']);
  });

  it('se a ligação cai, a câmera apaga; quando volta, o jogo continua sem preparar de novo', () => {
    const { camera, game, link } = setup();
    link(true);
    void game.start(DEFAULT_SETTINGS, { recalibrate: true });
    camera.set({ phase: 'jogando' });
    game.expect('LEAN_LEFT');
    link(false);
    expect(camera.on).toBe(false);
    expect(phase(game)).toBe('abrindo');
    vi.advanceTimersByTime(9000);
    expect(game.getSnapshot().problem).toBe('SEM_LIGACAO');
    link(true);
    expect(camera.starts).toEqual([true, false]);
    expect(camera.expected).toBe('LEAN_LEFT');
    expect(phase(game)).toBe('calibrando');
  });

  it('se só a TV perdeu o contato, ela pergunta e o jogo volta', () => {
    const { tv, camera, game, link } = setup();
    link(true);
    void game.start(DEFAULT_SETTINGS, { recalibrate: true });
    tv.setPeer(false);
    tv.setPeer(true);
    vi.advanceTimersByTime(1500);
    expect(camera.starts).toHaveLength(2);
    expect(phase(game)).toBe('calibrando');
  });

  it('página da câmera escondida: apaga, avisa e volta sozinha', () => {
    const { camera, game, host, link } = setup();
    link(true);
    void game.start(DEFAULT_SETTINGS, { recalibrate: true });
    host.setVisible(false);
    expect(camera.on).toBe(false);
    vi.advanceTimersByTime(9000);
    expect(game.getSnapshot().problem).toBe('CAMERA_ESCONDIDA');
    host.setVisible(true);
    expect(camera.on).toBe(true);
    expect(phase(game)).toBe('calibrando');
  });

  it('aviso atrasado de uma ligada antiga não vale', () => {
    const { mac, game, link } = setup();
    const seen: string[] = [];
    game.onMotion((e) => seen.push(e.type));
    link(true);
    void game.start(DEFAULT_SETTINGS);
    game.stop();
    void game.start(DEFAULT_SETTINGS);
    mac.send({ t: 'movimento', vez: 1, tipo: 'ARMS_RAISED', fase: 'start', certeza: 1, ajuda: 0 });
    expect(seen).toEqual([]);
  });

  it('nenhum ponto do corpo nem imagem vai para a TV', () => {
    const { mac, camera, game, link } = setup();
    link(true);
    void game.start(DEFAULT_SETTINGS, { recalibrate: true });
    camera.set({ phase: 'jogando', video: 'Câmera do MacBook de Fulana', problemDetail: 'detalhe' });
    const body = syntheticPose({ raise: 1 });
    camera.frame({ body, others: [body], progress: { ...emptyProgress(), ARMS_RAISED: 0.8765 }, aspect: 1.7 });
    const all = mac.sent.join('\n');
    expect(all).toContain('"p":[0.88,0,0,0,0,0,');
    expect(all).not.toMatch(/visibility|world|image|Fulana|detalhe/);
    expect(Math.max(...mac.sent.map((s) => s.length))).toBeLessThan(400);
  });

  it('o boneco da TV só aparece quando há alguém na frente da câmera', () => {
    const { camera, game, link } = setup();
    let last: LiveFrame | null = null;
    game.onFrame((f) => (last = f));
    link(true);
    void game.start(DEFAULT_SETTINGS, { recalibrate: true });
    camera.set({ phase: 'jogando' });
    vi.advanceTimersByTime(100);
    expect(last!.body).toBeNull();
    camera.frame({ body: syntheticPose({}), others: [], progress: { ...emptyProgress(), ARMS_OPEN: 1 }, aspect: 1.7 });
    vi.advanceTimersByTime(100);
    expect(last!.body).not.toBeNull();
    expect(last!.progress.ARMS_OPEN).toBe(1);
  });
});

describe('mensagens e código', () => {
  it('ignora o que não conhece e segura números absurdos', () => {
    for (const bad of ['', 'x', 'null', '[]', '{"t":"foto"}', '{"t":"movimento","tipo":"PULAR"}', '{"t":"estado","estado":{"phase":"outra"}}']) {
      expect(parseMessage(bad)).toBeNull();
    }
    expect(parseMessage('{"t":"progresso","vez":1,"alguem":true,"p":[9,-3,"a"]}')).toMatchObject({ p: [1, 0, 0] });
    expect(unpackProgress(packProgress({ ...emptyProgress(), LEAN_LEFT: 0.5 })).LEAN_LEFT).toBe(0.5);
  });
  it('o código tem seis números e é fácil de digitar', () => {
    const p = newPairing();
    expect(p.code).toMatch(/^\d{6}$/);
    expect(p.key).toMatch(/^[0-9a-f]{32}$/);
    expect(cleanCode('123 456')).toBe('123456');
    expect(spacedCode('123456')).toBe('123 456');
    expect(parsePairing({ code: '12', key: '' })).toBeNull();
  });
  it('a TV Samsung usa a câmera de outro aparelho sem o adulto mexer em nada', () => {
    expect(usesRemoteCamera(DEFAULT_SETTINGS, 'SMART-TV; Linux; Tizen 10.0')).toBe(true);
    expect(usesRemoteCamera(DEFAULT_SETTINGS, 'Macintosh Chrome/130')).toBe(false);
    expect(usesRemoteCamera(normalizeSettings({ cameraPlace: 'aqui' }), 'Tizen 10.0')).toBe(false);
    expect(usesRemoteCamera(normalizeSettings({ cameraPlace: 'outro' }), 'Macintosh')).toBe(true);
    expect(usesRemoteCamera(DEFAULT_SETTINGS, 'Outra TV', false)).toBe(true);
  });
});

describe('endereço da câmera mostrado na TV', () => {
  it('na internet é o do site; servido pelo computador da casa, é o do próprio computador', () => {
    expect(cameraAddress({ protocol: 'https:', host: 'jogo.exemplo', port: '' })).toBe('jogo.exemplo/#camera');
    expect(cameraAddress({ protocol: 'http:', host: '10.0.0.5:4173', port: '4173' })).toBe('localhost:4173/#camera');
  });
});
