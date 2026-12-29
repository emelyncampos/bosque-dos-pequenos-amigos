import { CameraError, openCamera, readBrightness } from '../camera/camera';
import { Calibrator } from '../motion/calibration';
import { motionConfig } from '../motion/config';
import { MotionInterpreter } from '../motion/interpreter';
import { measureStance, type Stance } from '../motion/stance';
import { ZoneMeter, type Beat, type Place, type Side, type ZoneCount } from '../motion/zones';
import { emptyProgress, type Baseline, type MotionEvent, type MotionType } from '../motion/types';
import { MediapipePoseSource } from '../pose/mediapipePoseSource';
import { PlayerSelector } from '../pose/playerSelector';
import { SimulatedPoseSource } from '../pose/simulatedPoseSource';
import type { PoseFrame, PoseSource } from '../pose/types';
import type { Settings } from '../storage/settings';
import { INITIAL, type GameSession, type LiveFrame, type SessionProblem, type SessionSnapshot } from './gameSession';

export const isSimulated = () => new URLSearchParams(location.search).has('simulador');

/**
 * Liga câmera, reconhecimento, calibração e interpretação, e avisa o jogo.
 * As telas escutam eventos com significado; nenhuma lê a câmera direto.
 */
export class BodySession implements GameSession {
  readonly video = document.createElement('video');
  private snap: SessionSnapshot = INITIAL;
  private readonly watchers = new Set<() => void>();
  private readonly motionWatchers = new Set<(e: MotionEvent) => void>();
  private readonly zoneWatchers = new Set<(zone: number) => void>();
  private readonly beatWatchers = new Set<(beat: Beat) => void>();
  private readonly leanWatchers = new Set<(side: Side) => void>();
  private readonly frameWatchers = new Set<(f: LiveFrame) => void>();
  private source: PoseSource | null = null;
  private stream: MediaStream | null = null;
  private selector = new PlayerSelector();
  private calibrator: Calibrator | null = null;
  private interpreter: MotionInterpreter | null = null;
  private baseline: Baseline | null = null;
  private expected: MotionType | null = null;
  private assist = 0;
  private zones: ZoneMeter | null = null;
  private zoneCount: ZoneCount = 0;
  private run = 0;
  private stats = { since: 0, frames: 0, inference: 0 };

  constructor() {
    this.video.muted = true;
    this.video.playsInline = true;
  }

  // Leitura para o React (useSyncExternalStore)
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

  /** Só chamar depois de um gesto do adulto: é aqui que a câmera acende. */
  async start(settings: Settings, { recalibrate = false } = {}) {
    this.stop();
    const run = this.run;
    if (recalibrate) this.baseline = null;
    this.selector.reset();
    this.set({ ...INITIAL, phase: 'abrindo' });
    try {
      if (isSimulated()) {
        this.source = new SimulatedPoseSource();
        this.set({ video: 'simulador, sem câmera' });
      } else {
        const stream = await openCamera(settings.videoMode, settings.cameraId);
        if (run !== this.run) return stream.getTracks().forEach((t) => t.stop());
        this.stream = stream;
        const track = stream.getVideoTracks()[0]!;
        track.addEventListener('ended', () => run === this.run && this.fail('CAMERA_DESCONECTADA'));
        this.video.srcObject = stream;
        await this.video.play();
        if (run !== this.run) return;
        const s = track.getSettings();
        this.set({ phase: 'carregando', video: `${track.label || 'câmera'}, ${s.width}×${s.height} a ${Math.round(s.frameRate ?? 0)} fps` });
        if (!(this.source instanceof MediapipePoseSource)) this.source = new MediapipePoseSource(this.video, 1);
        this.source.setMaxBodies?.(settings.followOneChild ? 2 : 1);
      }
    } catch (e) {
      if (run === this.run) this.fail(e instanceof CameraError ? e.problem : 'DESCONHECIDO', String(e));
      return;
    }
    this.stats = { since: performance.now(), frames: 0, inference: 0 };
    if (this.baseline) this.beginPlaying(this.baseline);
    else this.calibrator = new Calibrator(motionConfig);
    try {
      await this.source.start((f) => run === this.run && this.handle(f));
      if (run === this.run) this.set({ phase: this.baseline ? 'jogando' : 'calibrando', source: this.sourceName() });
    } catch (e) {
      if (run === this.run) this.fail('MOTOR_FALHOU', String(e));
    }
  }

  /** Desliga a câmera de verdade (a luz apaga). A calibração fica só na memória. */
  stop() {
    this.run++;
    this.source?.stop();
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.video.srcObject = null;
    this.interpreter = null;
    this.calibrator = null;
    this.set({ phase: 'desligada', people: 0, fps: 0 });
  }

  expect(type: MotionType | null) {
    this.expected = type;
    this.interpreter?.expect(type);
  }

  setAssist(level: number) {
    this.assist = level;
    this.interpreter?.setAssist(level);
  }

  setZones(count: ZoneCount) {
    this.zoneCount = count;
    this.zones?.setCount(count);
  }

  private fail(problem: SessionProblem, detail = '') {
    this.stop();
    this.set({ phase: 'erro', problem, problemDetail: detail });
  }

  private sourceName() {
    const i = this.source?.info;
    return i ? `${i.kind} (${i.delegate ?? ''})` : '';
  }

  private beginPlaying(baseline: Baseline) {
    this.interpreter = new MotionInterpreter(motionConfig, baseline);
    this.interpreter.setAssist(this.assist);
    this.interpreter.expect(this.expected);
    const before = this.zones;
    this.zones = new ZoneMeter(motionConfig, { ...baseline });
    this.zones.resume(before);
    this.zones.setCount(this.zoneCount);
  }

  private handle(frame: PoseFrame) {
    const body = this.selector.pick(frame.bodies, frame.aspect, frame.at);
    const others = frame.bodies.filter((b) => b !== body);
    let progress = emptyProgress();
    let place: Place | null = null;
    let stance: Stance | null = null;

    if (this.interpreter) {
      const u = this.interpreter.update(body, frame.aspect, frame.at);
      progress = u.progress;
      if (u.trackingChanged) this.set({ tracking: u.tracking });
      const seen = u.tracking === 'ok' ? body : null;
      const floor = this.zones!.update(seen, frame.aspect, frame.at);
      place = floor.place;
      if (seen) stance = measureStance(seen, frame.aspect, motionConfig);
      for (const z of floor.hits) this.zoneWatchers.forEach((fn) => fn(z));
      if (floor.lean) this.leanWatchers.forEach((fn) => fn(floor.lean!));
      for (const b of floor.beats) this.beatWatchers.forEach((fn) => fn(b));
      for (const e of u.events) this.motionWatchers.forEach((fn) => fn(e));
    } else if (this.calibrator) {
      const c = this.calibrator.update(body, frame.aspect, frame.at);
      if (c.baseline) {
        this.baseline = c.baseline;
        this.calibrator = null;
        this.beginPlaying(c.baseline);
        this.set({ phase: 'jogando', calibration: 1, partialCalibration: c.partial, hint: c.hint, source: this.sourceName() });
      } else if (c.hint !== this.snap.hint || Math.abs(c.progress - this.snap.calibration) > 0.04) {
        this.set({ hint: c.hint, calibration: c.progress });
      }
    }
    this.frameWatchers.forEach((fn) => fn({ body, others, progress, aspect: frame.aspect, place, stance }));
    this.measure(frame);
  }

  private measure(frame: PoseFrame) {
    const s = this.stats;
    s.frames++;
    s.inference += frame.inferenceMs;
    const elapsed = performance.now() - s.since;
    if (elapsed < 1000) return;
    this.set({
      fps: Math.round((s.frames * 1000) / elapsed),
      inferenceMs: Math.round(s.inference / s.frames),
      people: frame.bodies.length,
      brightness: this.stream ? readBrightness(this.video) : null,
      source: this.sourceName(),
    });
    this.stats = { since: performance.now(), frames: 0, inference: 0 };
  }

  private set(patch: Partial<SessionSnapshot>) {
    this.snap = { ...this.snap, ...patch };
    this.watchers.forEach((fn) => fn());
  }
}
