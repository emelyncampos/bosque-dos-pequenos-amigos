import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import data from '../../../content/activities/danca.json';
import lengths from '../../../content/dialogue/duracoes.json';
import { lineText, narrator, type LineId } from '../../audio/narrator';
import { assetUrl, PlaceholderTag, SceneryOf, type AssetId } from '../../components/AssetSlot';
import { BodyCanvas } from '../../components/BodyCanvas';
import { Fireflies } from '../../components/Fireflies';
import { Dancer } from '../../components/Guide';
import { LiveChild } from '../../components/Stage';
import { DanceSession, type DanceCue, type DancePart } from '../../engine/danceSession';
import type { MotionType } from '../../motion/types';
import { ArtButton, Overlay, useSession, type ScreenProps } from './common';
import { PlayOverlays, usePause } from './play';

export type DanceScript = keyof typeof data.roteiros;
export interface DanceOptions { script: DanceScript; learn: boolean; seated: boolean; camera: boolean }

const steps = data.passos as Record<string, { movimentos: MotionType[]; quadros: AssetId[]; cicloMs: number }>;
export const MOVES = Object.fromEntries(Object.entries(steps).map(([id, s]) => [id, s.movimentos]));
const FRIENDS = [
  { id: 'raposa', x: 12, y: 22, h: 36 }, { id: 'ourico', x: 28, y: 20, h: 33 },
  { id: 'coelhinha', x: 72, y: 20, h: 40, turned: true }, { id: 'ursinho', x: 88, y: 22, h: 42, turned: true },
] as const;

/** Imite os bichinhos: a fila espera de um lado, e o bicho da vez vem para a frente, do outro, virado para a criança. */
const QUEUE = [
  { id: 'raposa', x: 7, y: 24, h: 29, quadros: ['raposa.corpo.feliz'] },
  { id: 'ourico', x: 17, y: 22, h: 27, quadros: ['personagem.ourico.comemorando'] },
  { id: 'ursinho', x: 27, y: 24, h: 31, quadros: ['personagem.ursinho.danca.1', 'personagem.ursinho.danca.2'] },
  { id: 'coelhinha', x: 36.5, y: 22, h: 28, quadros: ['personagem.coelhinha.danca.1', 'personagem.coelhinha.danca.2'] },
  { id: 'passarinho', x: 92, y: 62, h: 11, quadros: ['objeto.ARMS_RAISED'] },
] as const satisfies readonly { id: string; x: number; y: number; h: number; quadros: readonly AssetId[] }[];

function Animals({ animal, step, free, host }: { animal: string | null; step: string | null; free: boolean; host: boolean }) {
  return QUEUE.map((a) => {
    const front = a.id === animal;
    const bird = a.id === 'passarinho';
    const talks = host && a.id === 'raposa' && !front;
    const at = front ? { left: '80%', bottom: bird ? '38%' : '20%', height: bird ? '28%' : '46%' } : { left: `${a.x}%`, bottom: `${a.y}%`, height: `${a.h}%` };
    const waiting: AssetId = bird ? 'objeto.ARMS_RAISED' : a.id === 'raposa' ? `raposa.corpo.${talks ? 'falando' : 'atenta'}` : `personagem.${a.id}.tres-quartos`;
    const art = front ? a.quadros : [waiting];
    return (
      <div key={a.id} className="item bicho" data-item={a.id} data-frente={front} data-danca={free} data-fala={talks} style={at}>
        <div className="pose" style={front || a.x > 50 ? { transform: 'scaleX(-1)' } : undefined}>
          <div className="gesto" data-gesto={front ? step : undefined} style={front && step ? { '--ciclo': `${steps[step]!.cicloMs}ms` } as CSSProperties : undefined}>
            {free && !bird ? <Dancer id={a.id} /> : (
              <div className={art.length > 1 ? 'dancarino' : 'bicho-parado'}>{art.map((id) => <img key={id} src={assetUrl(id) ?? undefined} alt="" />)}</div>
            )}
          </div>
        </div>
      </div>
    );
  });
}

/** Quem mostra o passo: dois desenhos que se alternam no compasso. */
export const Teacher = ({ step, ms = steps[step]!.cicloMs }: { step: string; ms?: number }) => (
  <div className="dancarino professora" key={step} data-passo={step} style={{ '--ciclo': `${ms}ms` } as CSSProperties}>
    {steps[step]!.quadros.map((id) => <img key={id} src={assetUrl(id) ?? undefined} alt="" />)}
  </div>
);

type Props = ScreenProps & { options: DanceOptions };

export function Dance(props: Props) {
  const [round, setRound] = useState(0);
  // De novo vai direto para a música: os passinhos ela já viu.
  const options = round > 0 ? { ...props.options, learn: false } : props.options;
  const again = () => {
    if (options.camera) void props.session.start(props.settings);
    setRound(round + 1);
  };
  return <Round key={round} {...props} options={options} again={again} />;
}

function Round({ session, settings, go, change, tour, options, again }: Props & { again: () => void }) {
  const { script: id, learn, seated, camera } = options;
  const script = data.roteiros[id];
  const snap = useSession(session);
  const game = useRef<DanceSession | null>(null);
  game.current ??= new DanceSession([...(learn ? script.aprender : []), ...script.dancar] as DancePart[], MOVES, data.tempos, lengths, { camera, seated });
  const [state, setState] = useState(() => game.current!.state);
  const [line, setLine] = useState<LineId | null>(null);
  const [together, setTogether] = useState(false);
  const { paused, pause, resume } = usePause(session, settings, snap.phase, camera);
  const { phase, step } = state;
  const over = phase === 'fim';
  const playing = !paused && !over && (!camera || snap.phase === 'jogando');

  const apply = useCallback((cues: DanceCue[]) => {
    for (const c of cues) {
      if (c.tipo === 'gostou') {
        narrator.celebrate();
        continue;
      }
      setLine(c.fala as LineId);
      narrator.say(c.fala as LineId);
    }
    const now = game.current!.state;
    setState((s) => (s.phase === now.phase && s.index === now.index && s.count === now.count ? s : now));
  }, []);

  useEffect(() => session.onMotion((e) => {
    if (e.type === 'DANCE') setTogether(e.phase === 'start');
    game.current!.onMotion(e);
  }), [session]);

  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    const t = setInterval(() => {
      const now = performance.now();
      // Aqui a falta da criança na imagem não para nada: a dança também vale sem a câmera ver.
      apply(game.current!.tick(Math.min(500, now - last)));
      last = now;
    }, 50);
    return () => clearInterval(t);
  }, [playing, apply]);

  const stopped = useRef(false);
  useEffect(() => {
    if (!playing) stopped.current = true;
    else if (stopped.current) {
      stopped.current = false;
      apply(game.current!.again());
    }
  }, [playing, apply]);

  useEffect(() => {
    session.setAssist(settings.minAssist);
    session.expect(phase === 'aprender' && step ? steps[step]!.movimentos[0] ?? null : null);
    return () => session.expect(null);
  }, [session, settings.minAssist, phase, step]);

  // A música só toca enquanto se dança: a pausa e a estátua ficam em silêncio.
  const music = playing && phase === 'dancar' ? (script.musica as 'calma' | 'animada') : null;
  useEffect(() => {
    narrator.setDance(music);
    narrator.setMusic(music !== null);
  }, [music]);
  useEffect(() => () => narrator.setDance(null), []);

  useEffect(() => {
    if (!over) return;
    if (camera && !tour) session.stop();
    if (tour) tour.onEnd();
    else narrator.say('mus.depois');
  }, [over, camera, session, tour]);

  const dancing = phase === 'dancar' || phase === 'estatua';
  const statue = phase === 'estatua';
  const animals = id === 'bichinhos';
  const scenery: AssetId = animals ? 'cenario.caminho' : 'cenario.clareira-musical';
  const teaches = step !== null && phase !== 'fala' && !over;
  const still = <img src={assetUrl('crianca.parada') ?? undefined} alt="" />;
  return (
    <main className="tela historia danca" data-roteiro={id} data-fase={phase} data-parte={state.index} data-passo={step ?? ''} data-bicho={state.animal ?? ''} data-vezes={state.count} data-aviso={paused || over}
      style={{ '--compasso': `${script.compassoMs}ms` } as CSSProperties}>
      <SceneryOf ids={[scenery]} current={scenery} />
      {camera && together && phase === 'dancar' && <Fireflies />}
      <PlaceholderTag>Em teste</PlaceholderTag>
      <div className="teatro">
        {animals && <Animals animal={state.animal} step={step} free={phase === 'dancar' && !state.animal} host={phase === 'fala'} />}
        {!animals && FRIENDS.map((f) => {
          const host = f.id === script.anfitriao && !dancing;
          const art = f.id === 'raposa' ? `raposa.corpo.${host ? 'falando' : 'atenta'}` : `personagem.${f.id}.${host ? 'oferecendo' : 'tres-quartos'}`;
          return (
            <div key={f.id} className="item" data-item={f.id} data-danca={dancing} data-fala={host} style={{ left: `${f.x}%`, bottom: `${f.y}%`, height: `${f.h}%` }}>
              <div className="pose" style={'turned' in f ? { transform: 'scaleX(-1)' } : undefined}>
                {dancing ? <Dancer id={f.id} /> : <img src={assetUrl(art as AssetId) ?? undefined} alt="" />}
              </div>
            </div>
          );
        })}
        <div className="item crianca" style={{ left: '50%', bottom: '17%', height: camera ? '54%' : '60%' }}>
          {camera ? (
            <svg viewBox="-0.578 -1.28 1.156 1.3" role="img" aria-label="Você no bosque">
              <LiveChild session={session} hold={null} dance={dancing} halfBarMs={script.compassoMs / 2} />
            </svg>
          ) : teaches ? <Teacher step={step} /> : still}
        </div>
        {/* Na estátua, o passarinho vem pousar, para todo mundo ficar quietinho. */}
        {!animals && <img className="passarinho" data-pousado={statue} src={assetUrl('objeto.ARMS_RAISED') ?? undefined} alt="" />}
      </div>
      {camera && teaches && !step.startsWith('livre') && <div className="demonstracao" role="img" aria-label="Demonstração do movimento"><Teacher step={step} /></div>}
      {line && !statue && <p className="fala legenda" aria-live="polite">{lineText(line)}</p>}
      {camera && <BodyCanvas session={session} showVideo={settings.showVideo} className="espelho-pequeno" />}
      <div className="canto-direito"><ArtButton art="botao.pausar" label="Pausar" focus onClick={pause} /></div>
      {over && !tour && (
        <Overlay title={lineText('mus.depois')}>
          <div className="linha">
            <ArtButton art="botao.de-novo" label="Brincar de novo" showLabel focus onClick={again} />
            <ArtButton art="botao.casa" label="Voltar ao bosque" showLabel onClick={() => go('mapa')} />
          </div>
        </Overlay>
      )}
      <PlayOverlays session={session} settings={settings} go={go} change={change} link={null} tour={tour} camera={camera} paused={paused} lost={false}
        resume={resume} skip={() => apply(game.current!.skip())} skipLabel="Pular esta parte" />
    </main>
  );
}
