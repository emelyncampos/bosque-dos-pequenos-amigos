import { useCallback, useEffect, useRef, useState } from 'react';
import data from '../../../content/activities/jardim.json';
import lengths from '../../../content/dialogue/duracoes.json';
import { lineText, narrator, type LineId } from '../../audio/narrator';
import { assetUrl, PlaceholderTag, sceneStyle, SceneryOf, type AssetId } from '../../components/AssetSlot';
import { BodyCanvas } from '../../components/BodyCanvas';
import { Demo, LiveChild } from '../../components/Stage';
import { CountSession } from '../../engine/countSession';
import { ArtButton, Button, Overlay, useSession, type ScreenProps } from './common';
import { PlayOverlays, usePause, useTourStep } from './play';

const PLAN = data.contar;
const SCENE: AssetId = 'cenario.jardim';

type Props = ScreenProps & { camera: boolean };

/** As flores de uma rodada ficam juntas, no meio do canteiro. */
const placeOf = (i: number, total: number) => PLAN.meio + (i - (total - 1) / 2) * PLAN.passo;

export function CountingSetup({ go, begin }: ScreenProps & { begin: (camera: boolean) => void }) {
  return (
    <main className="tela preparo" style={sceneStyle(SCENE)}>
      <section className="cartao preparo-piano">
        <h1>Prepare o espaço para pular</h1>
        <ul className="lista-preparo">
          <li>Deixe livre um espaço de uns dois passos para cada lado, sem tapete solto nem móvel por perto.</li>
          <li>Cada pulo faz nascer uma flor, e a coelhinha conta: até dois, até três e, se ela quiser, até cinco.</li>
          <li>Não tem pressa nem resposta certa. O OK do controle também vale um pulo.</li>
        </ul>
        <div className="linha">
          <Button focus onClick={() => begin(true)}>Contar pulando</Button>
          <Button kind="secundario" onClick={() => begin(false)}>Contar com o controle, sem câmera</Button>
          <Button kind="secundario" onClick={() => go('mapa')}>Voltar</Button>
        </div>
      </section>
    </main>
  );
}

export function Counting(props: Props) {
  const [round, setRound] = useState(0);
  const again = () => {
    if (props.camera) void props.session.start(props.settings);
    setRound(round + 1);
  };
  return <Round key={round} {...props} again={again} />;
}

function Round({ session, settings, go, change, tour, camera, again }: Props & { again: () => void }) {
  const snap = useSession(session);
  const game = useRef<CountSession | null>(null);
  game.current ??= new CountSession(PLAN, lengths);
  const [state, setState] = useState(() => game.current!.state);
  const [line, setLine] = useState<LineId | null>(null);
  const { paused, pause, resume } = usePause(session, settings, snap.phase, camera);
  useTourStep(tour, state.round, state.count);
  const { phase, round, count, sway, extra } = state;
  const over = phase === 'fim';
  const waiting = phase === 'esperando';
  const playing = !paused && !over && (!camera || snap.phase === 'jogando');
  const tracking = !camera || snap.tracking === 'ok';
  const total = PLAN.rodadas[round]!.ate;

  const apply = useCallback((lines: string[]) => {
    for (const l of lines) {
      setLine(l as LineId);
      narrator.say(l as LineId);
    }
    const now = game.current!.state;
    setState((s) => (JSON.stringify(s) === JSON.stringify(now) ? s : now));
  }, []);

  const live = useRef(false);
  live.current = playing;
  const jump = useCallback(() => { if (live.current) apply(game.current!.jump()); }, [apply]);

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
    return session.onMotion((e) => { if (e.phase === 'start' && e.type === 'JUMP') jump(); });
  }, [session, camera, settings.minAssist, jump]);
  useEffect(() => { if (camera) session.expect(waiting ? 'JUMP' : null); }, [session, camera, waiting]);

  // Cada flor é uma nota mais alta que a anterior, no pulo e na contagem de novo.
  const sounding = sway || count;
  useEffect(() => { if (sounding > 0) narrator.note(PLAN.notas[sounding - 1]!); }, [sounding, round]);
  const finished = phase === 'contando' && line === PLAN.rodadas[round]!.fim;
  useEffect(() => { if (finished) narrator.celebrate(); }, [finished]);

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
    }, lengths['jar.contar.fim'] + 2500);
    return () => clearTimeout(t);
  }, [over, camera, session, tour]);

  const happy = finished || over;
  return (
    <main className="tela piano plantar contar" data-fase={phase} data-rodada={round + 1} data-conta={count} data-balanca={sway} data-fim={over}>
      <SceneryOf ids={[SCENE]} current={SCENE} />
      {line && !asking && <p className="fala legenda" aria-live="polite">{lineText(line)}</p>}
      {PLAN.flores.slice(0, count).map((arte, i) => (
        <img key={`${round}-${i}`} className="flor-do-jardim" data-nova={waiting && i === count - 1} data-balanca={sway === i + 1} data-danca={extra > 0 || happy ? extra % 2 : undefined}
          style={{ left: `${placeOf(i, total)}%` }} src={assetUrl(arte as AssetId) ?? undefined} alt="" />
      ))}
      <button type="button" className="covinha" autoFocus aria-label={waiting ? 'Pular' : 'Canteiro'} data-convida={waiting && count < total}
        style={{ left: `${placeOf(Math.min(count, total - 1), total)}%` }} onClick={jump} />
      <div className="quem-planta">
        {camera ? (
          <svg viewBox="-0.578 -1.28 1.156 1.3" role="img" aria-label="Você no jardim"><LiveChild session={session} hold={null} /></svg>
        ) : (
          <div className="menina-que-pula" data-convida={waiting && count === 0} data-pulo={waiting && count > 0} key={`${round}-${count}-${extra}`}>
            <img src={assetUrl('crianca.parada') ?? undefined} alt="" />
            <img src={assetUrl('crianca.pulo') ?? undefined} alt="" />
          </div>
        )}
      </div>
      {camera && waiting && count === 0 && <Demo type="JUMP" />}
      <img className="coelhinha-jardineira" data-pula={waiting && count > 0 ? count % 2 : undefined}
        src={assetUrl(happy || (waiting && count > 0) ? 'personagem.coelhinha.danca.1' : 'personagem.coelhinha.tres-quartos') ?? undefined} alt="" />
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
