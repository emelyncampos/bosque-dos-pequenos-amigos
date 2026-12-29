import { useEffect, useRef, useState } from 'react';
import type { GameSession } from '../engine/gameSession';
import type { PoseMotion } from '../engine/practiceSession';
import type { MotionProgress, MotionType } from '../motion/types';
import manifest from '../../assets/manifest.json';
import { assetUrl, SvgAsset, type AssetId } from './AssetSlot';

const TYPES = Object.keys(manifest.cenas) as PoseMotion[];
const demos = manifest.demonstracoes as Partial<Record<MotionType, AssetId[]>>;
// Troca de pose com folga entre ligar e desligar, para a figura não tremer no limite.
const POSE_ON = 0.55;
const POSE_OFF = 0.4;
/** Metade do compasso da música da dança, a 116 batidas por minuto. */
const HALF_BAR_MS = 517;
type Drawing = PoseMotion | 'pulo' | 'andar.1' | 'andar.2' | 'danca.1' | 'danca.2';
const MOVING: Drawing[] = ['pulo', 'andar.1', 'andar.2', 'danca.1', 'danca.2'];

/**
 * A figura da criança: acompanha o corpo o tempo todo, mesmo antes de o movimento ser aceito.
 * `hold` segura uma pose, para a maçã não ficar no ar se a criança já baixou os braços.
 */
export function LiveChild({ session, hold, dance = false, halfBarMs = HALF_BAR_MS }: { session: GameSession; hold: PoseMotion | null; dance?: boolean; halfBarMs?: number }) {
  const [view, setView] = useState<{ pose: Drawing | null; transform: string }>({ pose: null, transform: '' });
  const smooth = useRef<Partial<MotionProgress>>({});
  const pose = useRef<PoseMotion | null>(null);
  const foot = useRef({ up: false, side: 1, at: -Infinity });
  useEffect(() => session.onFrame(({ progress }) => {
    const p = smooth.current;
    for (const t of TYPES) p[t] = (p[t] ?? 0) + (progress[t] - (p[t] ?? 0)) * 0.35;
    // Pulo e passo são rápidos: a figura responde quase na hora.
    for (const t of ['JUMP', 'STEP'] as const) p[t] = (p[t] ?? 0) + (progress[t] - (p[t] ?? 0)) * 0.7;
    p.DANCE = (p.DANCE ?? 0) + (progress.DANCE - (p.DANCE ?? 0)) * 0.1;
    const of = (t: MotionType) => p[t] ?? 0;
    const top = TYPES.reduce((a, b) => (of(b) > of(a) ? b : a));
    if (pose.current && of(pose.current) < POSE_OFF) pose.current = null;
    if (of(top) > POSE_ON) pose.current = top;
    // Cada passo troca o pé da frente. Sem passo novo por um instante, ela para.
    const now = performance.now();
    const up = of('STEP') > 0.5;
    if (up && !foot.current.up) foot.current.side *= -1;
    if (up) foot.current.at = now;
    foot.current.up = up;
    // Antes da troca de pose, o corpo já responde um pouco.
    const before = pose.current ? 0 : 1;
    const side = of('LEAN_RIGHT') - of('LEAN_LEFT');
    const grow = 1 + 0.08 * of('ARMS_EXTENDED');
    const wide = grow + 0.06 * of('ARMS_OPEN') * before;
    const tall = grow + before * (0.05 * of('ARMS_RAISED') - 0.2 * of('BODY_CROUCHED'));
    const half = Math.floor(now / halfBarMs) % 2 === 0 ? 1 : 2;
    const moving: Drawing | null = of('JUMP') > 0.4 ? 'pulo'
      : dance && of('DANCE') > 0.2 ? `danca.${half}`
        : !dance && now - foot.current.at < 450 ? `andar.${foot.current.side > 0 ? 1 : 2}` : null;
    setView({
      // Na dança, ir de um lado para o outro também é dançar.
      pose: of('JUMP') > 0.4 || (dance && of('DANCE') > 0.2 && pose.current?.startsWith('LEAN')) ? moving : pose.current ?? moving,
      transform: `translate(${(side * 0.22).toFixed(3)} ${(-0.24 * of('JUMP') - 0.05 * of('STEP') * before).toFixed(3)}) rotate(${(side * 5 * before + foot.current.side * 5 * of('STEP') + Math.sin(now / 164) * 5 * of('DANCE')).toFixed(2)}) scale(${wide.toFixed(3)} ${tall.toFixed(3)})`,
    });
  }), [session, dance, halfBarMs]);

  const wanted = hold ?? view.pose;
  const posed = wanted && assetUrl(`crianca.${wanted}`) ? wanted : null;
  const image = (id: AssetId, shown: boolean) => {
    const url = assetUrl(id);
    return url && <image key={id} href={url} x={-0.578} y={-1.28} width={1.156} height={1.3} opacity={shown ? 1 : 0} />;
  };
  return (
    <g transform={view.transform} data-pose={posed ?? 'parada'}>
      {image('crianca.parada', !posed)}
      {[...TYPES, ...MOVING].map((t) => image(`crianca.${t}`, posed === t))}
    </g>
  );
}

/** O desenho para copiar: parado, faz, segura, volta. */
export function Demo({ type }: { type: MotionType }) {
  return (
    <div className="demonstracao" role="img" aria-label="Demonstração do movimento" key={type} data-tipo={type}>
      {demos[type]?.map((id) => <img key={id} src={assetUrl(id) ?? undefined} alt="" />)}
    </div>
  );
}

/** O que acontece no mundo quando o movimento é aceito. Sem a arte, uma forma simples. */
function Consequence({ type, done }: { type: PoseMotion; done: boolean }) {
  const place = (waiting: string, after: string) => ({ transform: done ? after : waiting });
  switch (type) {
    case 'ARMS_RAISED':
      return (
        <g className="objeto" style={place('translate(-0.7px,-1.3px)', 'translate(0px,-1.36px)')}>
          <SvgAsset id="objeto.ARMS_RAISED" size={0.3}><circle r={0.09} /></SvgAsset>
        </g>
      );
    case 'BODY_CROUCHED':
      return (
        <g className="objeto lento" style={place('translate(1px,-0.86px)', 'translate(-1px,-0.86px)')}>
          <SvgAsset id="objeto.BODY_CROUCHED" size={0.95}><rect x={-0.28} y={-0.035} width={0.56} height={0.07} rx={0.03} /></SvgAsset>
        </g>
      );
    case 'LEAN_LEFT':
    case 'LEAN_RIGHT': {
      const x = type === 'LEAN_LEFT' ? -0.62 : 0.62;
      return (
        <g className="objeto" style={place(`translate(${x}px,-0.12px) scale(1)`, `translate(${x}px,-0.2px) scale(1.7)`)}>
          <SvgAsset id={`objeto.${type}`} size={0.3}><circle r={0.09} /></SvgAsset>
        </g>
      );
    }
    case 'ARMS_EXTENDED':
      return (
        <g className="objeto" style={place('translate(0.8px,-1.05px)', 'translate(0.34px,-0.83px)')}>
          <SvgAsset id="objeto.ARMS_EXTENDED" size={0.26}><circle r={0.08} /></SvgAsset>
        </g>
      );
    case 'ARMS_OPEN':
      return (
        <g className="objeto" style={place('translate(0px,0.1px) rotate(4deg)', 'translate(0px,0.075px) rotate(0deg)')}>
          <SvgAsset id="objeto.ARMS_OPEN" size={1.15}><rect x={-0.55} y={-0.03} width={1.1} height={0.06} rx={0.03} /></SvgAsset>
        </g>
      );
  }
}

export function Stage({ session, type, done }: { session: GameSession; type: PoseMotion; done: boolean }) {
  return (
    <div className="palco">
      <Demo type={type} />
      <svg className="palco-crianca" viewBox="-0.95 -1.5 1.9 1.6" role="img" aria-label="Você no bosque" data-feito={done}>
        {done && <circle className="onda" cx={0} cy={-0.6} r={0.62} />}
        <g className="chao" data-tronco={type === 'ARMS_OPEN'}>
          {type !== 'ARMS_EXTENDED' && <Consequence key={type} type={type} done={done} />}
          <LiveChild session={session} hold={done && type === 'ARMS_EXTENDED' ? type : null} />
          {type === 'ARMS_EXTENDED' && <Consequence type={type} done={done} />}
        </g>
      </svg>
    </div>
  );
}
