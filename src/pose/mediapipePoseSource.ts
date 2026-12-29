import type { PoseLandmarker } from '@mediapipe/tasks-vision';
import type { BodyPose, PoseFrame, PoseSource } from './types';

const BASE = import.meta.env.BASE_URL;
const MIN_INTERVAL_MS = 28; // cerca de 30 leituras por segundo bastam, mesmo com câmera a 60

type Delegate = 'GPU' | 'CPU';

async function createLandmarker(delegate: Delegate, numPoses: number): Promise<PoseLandmarker> {
  const { FilesetResolver, PoseLandmarker } = await import('@mediapipe/tasks-vision');
  const files = await FilesetResolver.forVisionTasks(`${BASE}mediapipe`);
  return PoseLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: `${BASE}models/pose_landmarker_lite.task`, delegate },
    runningMode: 'VIDEO',
    numPoses,
    minPoseDetectionConfidence: 0.5,
    minPosePresenceConfidence: 0.5,
    minTrackingConfidence: 0.5,
  });
}

/** Lê os pontos do corpo no vídeo, neste aparelho. Nenhum quadro é guardado. */
export class MediapipePoseSource implements PoseSource {
  private landmarker: PoseLandmarker | null = null;
  private delegate: Delegate = 'GPU';
  private running = false;
  private lastAt = -Infinity;
  private failures = 0;

  constructor(private readonly video: HTMLVideoElement, private maxBodies: number) {}

  get info() {
    return { kind: 'camera' as const, delegate: this.delegate };
  }

  setMaxBodies(count: number) {
    if (count === this.maxBodies) return;
    this.maxBodies = count;
    void this.landmarker?.setOptions({ numPoses: count });
  }

  async start(onFrame: (frame: PoseFrame) => void) {
    this.running = true;
    if (!this.landmarker) await this.load();
    if (!this.running) return;
    const loop = () => {
      if (!this.running) return;
      const now = performance.now();
      if (now - this.lastAt >= MIN_INTERVAL_MS && this.video.readyState >= 2 && this.video.videoWidth > 0) {
        this.lastAt = now;
        const frame = this.detect(now);
        if (frame) onFrame(frame);
      }
      this.schedule(loop);
    };
    this.schedule(loop);
  }

  stop() {
    this.running = false;
  }

  dispose() {
    this.stop();
    this.landmarker?.close();
    this.landmarker = null;
  }

  private schedule(fn: () => void) {
    if ('requestVideoFrameCallback' in this.video) this.video.requestVideoFrameCallback(fn);
    else requestAnimationFrame(fn);
  }

  private async load() {
    try {
      this.landmarker = await createLandmarker(this.delegate, this.maxBodies);
    } catch (e) {
      if (this.delegate === 'CPU') throw e;
      this.delegate = 'CPU';
      this.landmarker = await createLandmarker('CPU', this.maxBodies);
    }
  }

  private detect(now: number): PoseFrame | null {
    if (!this.landmarker) return null;
    try {
      const result = this.landmarker.detectForVideo(this.video, now);
      const bodies: BodyPose[] = result.landmarks.map((image, i) => ({
        image: image.map((p) => ({ x: p.x, y: p.y, z: p.z, visibility: p.visibility ?? 0 })),
        world: result.worldLandmarks[i]!.map((p) => ({ x: p.x, y: p.y, z: p.z, visibility: p.visibility ?? 0 })),
      }));
      result.close();
      this.failures = 0;
      return {
        at: now,
        aspect: this.video.videoWidth / this.video.videoHeight,
        bodies,
        inferenceMs: performance.now() - now,
      };
    } catch (e) {
      // Placas de vídeo antigas falham só ao usar. Troca para o processador uma vez.
      if (++this.failures >= 3 && this.delegate === 'GPU') {
        this.delegate = 'CPU';
        this.landmarker.close();
        this.landmarker = null;
        void this.load();
      } else if (this.failures === 1) console.warn('Falha ao ler o corpo neste quadro', e);
      return null;
    }
  }
}
