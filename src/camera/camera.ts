export type VideoMode = 'auto' | '720p60' | '1080p30';

export type CameraProblem =
  | 'SEM_HTTPS' | 'SEM_SUPORTE' | 'PERMISSAO_NEGADA' | 'SEM_CAMERA' | 'CAMERA_OCUPADA' | 'DESCONHECIDO';

export class CameraError extends Error {
  constructor(readonly problem: CameraProblem, detail = '') {
    super(detail || problem);
  }
}

const SIZE: Record<VideoMode, MediaTrackConstraints> = {
  auto: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
  '720p60': { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 60 } },
  '1080p30': { width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30 } },
};

export function cameraSupport(): CameraProblem | null {
  if (!window.isSecureContext) return 'SEM_HTTPS';
  if (!navigator.mediaDevices?.getUserMedia) return 'SEM_SUPORTE';
  return null;
}

function toProblem(e: unknown): CameraProblem {
  switch ((e as DOMException)?.name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'PERMISSAO_NEGADA';
    case 'NotFoundError':
    case 'OverconstrainedError':
      return 'SEM_CAMERA';
    case 'NotReadableError':
    case 'AbortError':
      return 'CAMERA_OCUPADA';
    // A câmera existe, mas o navegador não a entrega a páginas. É a resposta da TV Samsung.
    case 'NotSupportedError':
      return 'SEM_SUPORTE';
    default:
      return 'DESCONHECIDO';
  }
}

/** Só vídeo, nunca microfone. A imagem fica neste aparelho. */
export async function openCamera(mode: VideoMode, deviceId?: string | null): Promise<MediaStream> {
  const missing = cameraSupport();
  if (missing) throw new CameraError(missing);
  const open = (device?: string | null) =>
    navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { ...SIZE[mode], ...(device ? { deviceId: { exact: device } } : {}) },
    });
  try {
    return await open(deviceId);
  } catch (e) {
    // A câmera escolhida antes pode ter sido desligada: usa a que houver.
    if (deviceId && toProblem(e) === 'SEM_CAMERA') {
      try {
        return await open(null);
      } catch (again) {
        throw new CameraError(toProblem(again), String(again));
      }
    }
    throw new CameraError(toProblem(e), String(e));
  }
}

export async function listCameras(): Promise<MediaDeviceInfo[]> {
  if (!navigator.mediaDevices?.enumerateDevices) return [];
  return (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput');
}

/** Brilho médio, de 0 a 1. A miniatura é descartada na hora. */
export function readBrightness(video: HTMLVideoElement): number | null {
  if (!video.videoWidth) return null;
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 18;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(video, 0, 0, 32, 18);
  const { data } = ctx.getImageData(0, 0, 32, 18);
  let sum = 0;
  for (let i = 0; i < data.length; i += 4) sum += 0.299 * data[i]! + 0.587 * data[i + 1]! + 0.114 * data[i + 2]!;
  return sum / (data.length / 4) / 255;
}
