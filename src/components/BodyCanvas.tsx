import { useEffect, useRef } from 'react';
import type { GameSession, LiveFrame } from '../engine/gameSession';
import { BONES, type BodyPose } from '../pose/types';

/** Espelho: esqueleto e, se o adulto quiser, a imagem. Desenha e esquece; nada é gravado. */
export function BodyCanvas({ session, showVideo, className }: { session: GameSession; showVideo: boolean; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext('2d')!;
    const css = getComputedStyle(document.documentElement);
    const color = (n: string) => css.getPropertyValue(n).trim();
    const line = color('--cor-corpo');
    const faint = color('--cor-outros');
    const back = color('--cor-espelho');

    const drawBody = (body: BodyPose, stroke: string) => {
      ctx.strokeStyle = stroke;
      ctx.fillStyle = stroke;
      ctx.lineWidth = canvas.width * 0.012;
      ctx.lineCap = 'round';
      const at = (i: number) => [body.image[i]!.x * canvas.width, body.image[i]!.y * canvas.height] as const;
      for (const [a, b] of BONES) {
        if (Math.min(body.image[a]!.visibility, body.image[b]!.visibility) < 0.3) continue;
        ctx.beginPath();
        ctx.moveTo(...at(a));
        ctx.lineTo(...at(b));
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(...at(0), canvas.width * 0.018, 0, Math.PI * 2);
      ctx.fill();
    };

    return session.onFrame(({ body, others, aspect }: LiveFrame) => {
      const width = 640;
      const height = Math.round(width / aspect);
      if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = back;
      ctx.fillRect(0, 0, width, height);
      ctx.setTransform(-1, 0, 0, 1, width, 0);
      if (showVideo && session.video?.videoWidth) ctx.drawImage(session.video, 0, 0, width, height);
      others.forEach((o) => drawBody(o, faint));
      if (body) drawBody(body, line);
    });
  }, [session, showVideo]);
  return <canvas ref={ref} width={640} height={360} className={className} aria-label="Espelho da câmera" />;
}
