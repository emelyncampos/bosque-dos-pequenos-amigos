import { useCallback, useEffect, useRef, useState } from 'react';
import data from '../../../content/activities/jardim.json';
import lengths from '../../../content/dialogue/duracoes.json';
import { lineText, narrator, type LineId } from '../../audio/narrator';
import { assetUrl, PlaceholderTag, sceneStyle, SceneryOf, type AssetId } from '../../components/AssetSlot';
import { BodyCanvas } from '../../components/BodyCanvas';
import { Demo, LiveChild } from '../../components/Stage';
import { PlantSession } from '../../engine/plantSession';
import type { PoseMotion } from '../../engine/practiceSession';
import { ArtButton, Button, Overlay, useSession, type ScreenProps } from './common';
import { PlayOverlays, usePause, useTourStep } from './play';

const PLAN = data.plantar;
const SCENE: AssetId = 'cenario.jardim';

const Tool = ({ name, className }: { name: 'semente' | 'broto' | 'regador' | 'gotinhas' | 'sol'; className: string }) => <img className={className} src={assetUrl(`objeto.${name}`) ?? undefined} alt="" />;

type Props = ScreenProps & { camera: boolean };

export function PlantingSetup({ go, begin }: ScreenProps & { begin: (camera: boolean) => void }) {
  return (
    <main className="tela preparo" style={sceneStyle(SCENE)}>
      <section className="cartao preparo-piano">
        <h1>Prepare o jardim</h1>
        <ul className="lista-preparo">
          <li>Três gestos fazem nascer cada flor: abaixar para plantar, esticar os braços para regar e levantar os braços para chamar o sol.</li>
          <li>A coelhinha espera o tempo que precisar. O OK do controle também faz cada gesto.</li>
          <li>Cabem quatro flores. Para parar antes, é só não plantar outra.</li>
        </ul>
        <div className="linha">
          <Button focus onClick={() => begin(true)}>Plantar com o corpo</Button>
          <Button kind="secundario" onClick={() => begin(false)}>Plantar com o controle, sem câmera</Button>
          <Button kind="secundario" onClick={() => go('mapa')}>Voltar</Button>
        </div>
      </section>
    </main>
  );
}

export function Planting(props: Props) {
  const [round, setRound] = useState(0);
  const again = () => {
    if (props.camera) void props.session.start(props.settings);
    setRound(round + 1);
  };
  return <Round key={round} {...props} again={again} />;
}

function Round({ session, settings, go, change, tour, camera, again }: Props & { again: () => void }) {
  const snap = useSession(session);
  const game = useRef<PlantSession | null>(null);
  game.current ??= new PlantSession(PLAN, lengths);
  const [state, setState] = useState(() => game.current!.state);
  const [line, setLine] = useState<LineId | null>(null);
  const { paused, pause, resume } = usePause(session, settings, snap.phase, camera);
  useTourStep(tour, state.bloomed, state.step);
  const { phase, flower, step, bloomed } = state;
  const over = phase === 'fim';
  const playing = !paused && !over && (!camera || snap.phase === 'jogando');
  const tracking = !camera || snap.tracking === 'ok';
  const gesture = PLAN.gestos[step]!;
  const pose = gesture.movimento as PoseMotion;

  const apply = useCallback((lines: string[]) => {
    for (const l of lines) {
      setLine(l as LineId);
      narrator.say(l as LineId);
    }
    const now = game.current!.state;
    setState((s) => (s.phase === now.phase && s.flower === now.flower && s.step === now.step && s.bloomed === now.bloomed ? s : now));
  }, []);

  const live = useRef(false);
  live.current = playing;
  const act = useCallback(() => { if (live.current) apply(game.current!.act()); }, [apply]);

  useEffect(() => {
    if (!playing || !tracking) return;
    let last = performance.now();
    const t = setInterval(() => {
      const now = performance.now();
      apply(game.current!.tick(Math.min(500, now - last)));
      last = now;
    }, 50);
    return () => clearInterval(t);
  }, [playing, tracking, apply]);

  useEffect(() => {
    if (!camera) return;
    session.setAssist(settings.minAssist);
    return session.onMotion((e) => { if (e.phase === 'start' && live.current) apply(game.current!.onMotion(e.type)); });
  }, [session, camera, settings.minAssist, apply]);
  useEffect(() => { if (camera) session.expect(phase === 'esperando' ? pose : null); }, [session, camera, phase, pose]);

  // Cada gesto tem um som na hora; a flor que abre ganha a festinha.
  useEffect(() => { if (phase === 'fazendo') narrator.note([392, 494, 587][step]!); }, [phase, step]);
  useEffect(() => { if (bloomed > 0) narrator.celebrate(); }, [bloomed]);

  const stopped = useRef(false);
  useEffect(() => {
    if (over) return;
    if (!playing || !tracking) {
      stopped.current = true;
      if (playing) narrator.say('perdida');
    } else if (stopped.current) {
      stopped.current = false;
      apply(game.current!.again());
    }
  }, [playing, tracking, over, apply]);

  const [asking, setAsking] = useState(false);
  useEffect(() => {
    if (!over) return;
    if (camera && !tour) session.stop();
    const t = setTimeout(() => {
      if (tour) return tour.onEnd();
      setAsking(true);
      narrator.say('mus.depois');
    }, lengths['jar.plantar.fim'] + 2500);
    return () => clearTimeout(t);
  }, [over, camera, session, tour]);

  const waiting = phase === 'esperando';
  const doing = phase === 'fazendo';
  // A flor da vez já abriu enquanto a coelhinha diz o nome dela.
  const grown = bloomed > flower;
  const plant = over || grown ? null : step === 0 ? (waiting || doing ? 'semente' : null) : step === 1 ? 'terra' : 'broto';
  return (
    <main className="tela piano plantar" data-fase={phase} data-gesto={waiting || doing ? gesture.id : ''} data-flores={bloomed} data-fim={over}>
      <SceneryOf ids={[SCENE]} current={SCENE} />
      {line && !asking && <p className="fala legenda" aria-live="polite">{lineText(line)}</p>}
      <Tool name="sol" className={`sol-do-jardim ${gesture.id === 'sol' && !over ? (doing || grown ? 'brilha' : 'espia') : ''}`} />
      {PLAN.flores.slice(0, bloomed).map((f) => (
        <img key={f.arte} className="flor-do-jardim" style={{ left: `${f.x}%` }} src={assetUrl(f.arte as AssetId) ?? undefined} alt="" />
      ))}
      <button type="button" className="covinha" autoFocus aria-label={waiting ? gesture.nome : 'Canteiro'} data-planta={plant ?? ''} data-convida={waiting}
        style={{ left: `${PLAN.flores[flower]!.x}%` }} onClick={act}>
        {plant === 'semente' && <Tool name="semente" className="sementinha" />}
        {plant === 'terra' && <span className="montinho" />}
        {plant === 'broto' && <Tool name="broto" className="brotinho" />}
        {gesture.id === 'agua' && (waiting || doing) && <Tool name="regador" className="regador" />}
        {gesture.id === 'agua' && doing && <Tool name="gotinhas" className="gotinhas" />}
      </button>
      <div className="quem-planta">
        {camera ? (
          <svg viewBox="-0.578 -1.28 1.156 1.3" role="img" aria-label="Você no jardim"><LiveChild session={session} hold={doing ? pose : null} /></svg>
        ) : (
          <div className="menina-que-planta" data-mostra={waiting} data-faz={doing} key={gesture.id}>
            <img src={assetUrl('crianca.parada') ?? undefined} alt="" />
            <img src={assetUrl(`crianca.${pose}`) ?? undefined} alt="" />
          </div>
        )}
      </div>
      {camera && waiting && <Demo type={pose} />}
      <img className="coelhinha-jardineira" data-feliz={grown || over} src={assetUrl(grown || over ? 'personagem.coelhinha.danca.1' : 'personagem.coelhinha.tres-quartos') ?? undefined} alt="" />
      {camera && <BodyCanvas session={session} showVideo={settings.showVideo} className="espelho-pequeno" />}
      <div className="canto-direito"><ArtButton art="botao.pausar" label="Pausar" onClick={pause} /></div>
      <PlaceholderTag>Em teste</PlaceholderTag>
      {asking && (
        <Overlay title={lineText('mus.depois')}>
          <div className="linha">
            <ArtButton art="botao.de-novo" label="Brincar de novo" showLabel focus onClick={again} />
            <ArtButton art="botao.casa" label="Voltar ao bosque" showLabel onClick={() => go('mapa')} />
          </div>
        </Overlay>
      )}
      <PlayOverlays session={session} settings={settings} go={go} change={change} link={null} tour={tour} camera={camera} paused={paused} lost={playing && !tracking}
        resume={resume} skip={() => apply(game.current!.end())} skipLabel="Terminar a brincadeira" />
    </main>
  );
}
