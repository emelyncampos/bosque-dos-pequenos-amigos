import type { Channel } from '../link/deviceLink';
import { PROTOCOL, unpackProgress, unpackStance, type ToTv } from '../link/protocol';
import { emptyProgress, type MotionEvent, type MotionType } from '../motion/types';
import { syntheticPose, type ViewParams } from '../pose/syntheticBody';
import type { Stance } from '../motion/stance';
import type { Beat, Place, Side, ZoneCount } from '../motion/zones';
import type { Settings } from '../storage/settings';
import { INITIAL, type GameSession, type LiveFrame, type SessionProblem, type SessionSnapshot } from './gameSession';

const ASPECT = 16 / 9;
const FRAME_MS = 33;
/** Uma falha curta do Wi-Fi não vira aviso de erro. */
const PATIENCE_MS = 8000;

/** Na TV: o mesmo jogo, com a câmera em outro aparelho. Recebe movimentos prontos, nunca imagem. */
export class RemoteSession implements GameSession {
  readonly video = null;
  private snap: SessionSnapshot = INITIAL;
  private readonly watchers = new Set<() => void>();
  private readonly motionWatchers = new Set<(e: MotionEvent) => void>();
  private readonly zoneWatchers = new Set<(zone: number) => void>();
  private readonly beatWatchers = new Set<(beat: Beat) => void>();
  private readonly leanWatchers = new Set<(side: Side) => void>();
  private readonly frameWatchers = new Set<(f: LiveFrame) => void>();
  /** O jogo quer a câmera ligada agora. */
  private wanted = false;
  private needsCalibration = true;
  private cameraReady = false;
  private vez = 0;
  private expected: MotionType | null = null;
  private assist = 0;
  private zones: ZoneCount = 0;
  private progress = emptyProgress();
  private someone = false;
  private place: Place | null = null;
  private stance: Stance | null = null;
  /** A página da câmera é de uma versão antiga e não conta tudo o que o jogo precisa. */
  private outdated = false;
  private frames: ReturnType<typeof setInterval> | null = null;
  private patience: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly channel: Channel) {
    channel.onPeer((here) => {
      if (!here) {
        this.outdated = false;
        return this.setReady(false);
      }
      // Quem chega diz se está pronto. Se só este lado tinha caído, é preciso perguntar.
      setTimeout(() => !this.cameraReady && channel.send({ t: 'ola' }), 1200);
    });
    channel.onMessage((m) => {
      if (m.t === 'pronta') {
        this.outdated = m.versao < PROTOCOL;
        this.setReady(m.sim && !this.outdated);
        if (this.outdated && this.wanted) this.blame();
      } else if (m.t === 'estado' || m.t === 'batida' || m.t === 'lado' || m.t === 'movimento' || m.t === 'zona' || m.t === 'progresso') this.hear(m);
    });
  }

  readonly getSnapshot = () => this.snap;
  readonly subscribe = (fn: () => void) => {
    this.watchers.add(fn);
    return () => void this.watchers.delete(fn);
  };
  readonly onMotion = (fn: (e: MotionEvent) => void) => {
    this.motionWatchers.add(fn);
    return () => void this.motionWatchers.delete(fn);
  };
  readonly onZone = (fn: (zone: number) => void) => {
    this.zoneWatchers.add(fn);
    return () => void this.zoneWatchers.delete(fn);
  };
  readonly onBeat = (fn: (beat: Beat) => void) => {
    this.beatWatchers.add(fn);
    return () => void this.beatWatchers.delete(fn);
  };
  readonly onLean = (fn: (side: Side) => void) => {
    this.leanWatchers.add(fn);
    return () => void this.leanWatchers.delete(fn);
  };
  readonly onFrame = (fn: (f: LiveFrame) => void) => {
    this.frameWatchers.add(fn);
    return () => void this.frameWatchers.delete(fn);
  };

  async start(_settings: Settings, { recalibrate = false } = {}) {
    this.wanted = true;
    if (recalibrate) this.needsCalibration = true;
    this.set({ ...INITIAL, phase: 'abrindo', video: 'em outro aparelho' });
    this.frames ??= setInterval(this.emitFrame, FRAME_MS);
    this.turnOn();
  }

  stop() {
    this.wanted = false;
    this.vez++;
    this.clearPatience();
    if (this.frames) clearInterval(this.frames);
    this.frames = null;
    this.channel.send({ t: 'desligar' });
    this.set({ phase: 'desligada', people: 0, fps: 0 });
  }

  expect(type: MotionType | null) {
    this.expected = type;
    this.channel.send({ t: 'esperar', tipo: type });
  }

  setAssist(level: number) {
    if (level === this.assist) return;
    this.assist = level;
    this.channel.send({ t: 'ajuda', nivel: level });
  }

  setZones(count: ZoneCount) {
    this.zones = count;
    this.channel.send({ t: 'zonas', quantas: count });
  }

  private setReady(ready: boolean) {
    const was = this.cameraReady;
    this.cameraReady = ready;
    if (!this.wanted) return;
    if (ready) return this.turnOn();
    if (was) this.set({ phase: 'abrindo' });
    this.waitForCamera();
  }

  private turnOn() {
    this.clearPatience();
    this.vez++;
    this.progress = emptyProgress();
    this.someone = false;
    this.place = null;
    this.stance = null;
    if (this.outdated) return this.blame();
    if (!this.cameraReady) return this.waitForCamera();
    this.set({ phase: 'abrindo', problem: null });
    this.channel.send({ t: 'ligar', vez: this.vez, recalibrar: this.needsCalibration });
    this.channel.send({ t: 'esperar', tipo: this.expected });
    this.channel.send({ t: 'ajuda', nivel: this.assist });
    this.channel.send({ t: 'zonas', quantas: this.zones });
  }

  private waitForCamera() {
    // Aviso repetido não recomeça a contagem.
    if (this.patience) return;
    this.patience = setTimeout(() => {
      this.patience = null;
      const problem: SessionProblem = this.channel.peer ? 'CAMERA_ESCONDIDA' : 'SEM_LIGACAO';
      this.set({ phase: 'erro', problem });
    }, PATIENCE_MS);
  }

  /** Não adianta esperar: só recarregar a página do outro aparelho resolve. */
  private blame() {
    this.clearPatience();
    this.set({ phase: 'erro', problem: 'CAMERA_ANTIGA' });
  }

  private clearPatience() {
    if (this.patience) clearTimeout(this.patience);
    this.patience = null;
  }

  private hear(m: Exclude<ToTv, { t: 'pronta' }>) {
    if (!this.wanted || !this.cameraReady || m.vez !== this.vez) return;
    if (m.t === 'estado') {
      if (m.estado.phase === 'jogando') this.needsCalibration = false;
      this.set({ ...m.estado, source: 'em outro aparelho' });
    } else if (m.t === 'progresso') {
      this.progress = unpackProgress(m.p);
      this.someone = m.alguem;
      this.place = m.lugar && { u: m.lugar[0], zone: m.lugar[1] };
      this.stance = unpackStance(m.postura);
    } else if (m.t === 'lado') {
      this.leanWatchers.forEach((fn) => fn(m.lado));
    } else if (m.t === 'batida') {
      this.beatWatchers.forEach((fn) => fn(m.jeito));
    } else if (m.t === 'zona') {
      if (m.zona < this.zones) this.zoneWatchers.forEach((fn) => fn(m.zona));
    } else {
      const e: MotionEvent = { type: m.tipo, phase: m.fase, at: performance.now(), confidence: m.certeza, assist: m.ajuda };
      this.motionWatchers.forEach((fn) => fn(e));
    }
  }

  /** O espelho da TV mostra um boneco que imita os movimentos, no lugar da imagem. */
  private readonly emitFrame = () => {
    const { phase, hint } = this.snap;
    const on = phase === 'calibrando' || phase === 'jogando';
    const p = on ? this.progress : emptyProgress();
    const view = phase === 'calibrando' ? VIEW[hint] : VIEW.MUITO_BEM;
    const body = on && this.someone && view
      ? syntheticPose({
        raise: p.ARMS_RAISED, open: p.ARMS_OPEN, forward: p.ARMS_EXTENDED, crouch: p.BODY_CROUCHED, side: p.LEAN_RIGHT - p.LEAN_LEFT,
        lift: p.JUMP, step: p.STEP,
      }, view)
      : null;
    this.frameWatchers.forEach((fn) => fn({ body, others: [], progress: p, aspect: ASPECT, place: on && this.someone && this.zones && this.place && this.place.zone < this.zones ? this.place : null, stance: on && this.someone ? this.stance : null }));
  };

  private set(patch: Partial<SessionSnapshot>) {
    this.snap = { ...this.snap, ...patch };
    this.watchers.forEach((fn) => fn());
  }
}

/** O boneco repete o que a raposa pede: grande demais quando está perto, pequeno quando está longe. */
const VIEW: Record<SessionSnapshot['hint'], Partial<ViewParams> | null> = {
  SEM_NINGUEM: null,
  VENHA_PARA_O_MEIO: null,
  CHEGUE_PARA_TRAS: { viewHeight: 1.1, footY: 1.2 },
  CHEGUE_MAIS_PERTO: { viewHeight: 3.6, footY: 0.8 },
  FIQUE_PARADINHO: {},
  MUITO_BEM: {},
};
