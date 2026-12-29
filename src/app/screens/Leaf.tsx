import { useCallback, useEffect, useRef, useState } from 'react';
import data from '../../../content/activities/sossego.json';
import lengths from '../../../content/dialogue/duracoes.json';
import { lineText, narrator } from '../../audio/narrator';
import { assetUrl, PlaceholderTag, sceneStyle, SceneryOf } from '../../components/AssetSlot';
import { BodyCanvas } from '../../components/BodyCanvas';
import { Fireflies } from '../../components/Fireflies';
import { LiveChild } from '../../components/Stage';
import { LeafSession, type LeafLine } from '../../engine/calmSession';
import { ArtButton, Button, Overlay, useSession, type ScreenProps } from './common';
import { PlayOverlays, usePause } from './play';

type Props = ScreenProps & { camera: boolean };

/** O adulto escolhe se a menina da tela acompanha a criança. */
export function LeafSetup({ go, begin }: ScreenProps & { begin: (camera: boolean) => void }) {
  return (
    <main className="tela preparo" style={sceneStyle('cenario.sossego')}>
      <section className="cartao preparo-piano">
        <h1>Prepare o descanso</h1>
        <ul className="lista-preparo">
          <li>A folhinha sobe e desce bem devagar, por pouco mais de um minuto. As mãos podem ir junto, sem força.</li>
          <li>Pode ser de pé, sentada ou no colo. Só olhar também vale.</li>
          <li>Com a câmera, a menina da tela acompanha a criança. Sem ela, a menina acompanha a folha.</li>
        </ul>
        <div className="linha">
          <Button focus onClick={() => begin(false)}>Descansar sem câmera</Button>
          <Button kind="secundario" onClick={() => begin(true)}>Descansar com a câmera</Button>
          <Button kind="secundario" onClick={() => go('mapa')}>Voltar</Button>
        </div>
      </section>
    </main>
  );
}

export function Leaf(props: Props) {
  const [round, setRound] = useState(0);
  const again = () => {
    if (props.camera) void props.session.start(props.settings);
    setRound(round + 1);
  };
  return <Round key={round} {...props} again={again} />;
}

function Round({ session, settings, go, change, tour, camera, again }: Props & { again: () => void }) {
  const snap = useSession(session);
  const game = useRef<LeafSession | null>(null);
  game.current ??= new LeafSession(data.folhinha, lengths['sos.folha.intro'] + 600);
  const [{ over, height, rising }, setState] = useState(() => game.current!.state);
  const [line, setLine] = useState<LeafLine | null>(null);
  /** As mãos dela estão no alto: a folha brilha um pouquinho. */
  const [hands, setHands] = useState(false);
  const { paused, pause, resume } = usePause(session, settings, snap.phase, camera);
  const playing = !paused && !over && (!camera || snap.phase === 'jogando');

  const apply = useCallback((lines: LeafLine[]) => {
    for (const l of lines) {
      setLine(l);
      narrator.say(l);
    }
    setState(game.current!.state);
  }, []);

  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    const t = setInterval(() => {
      const now = performance.now();
      // Sem criança na imagem, a folha continua: ela também é para olhar.
      apply(game.current!.tick(Math.min(500, now - last)));
      last = now;
    }, 50);
    return () => clearInterval(t);
  }, [playing, apply]);

  useEffect(() => {
    if (!camera) return;
    session.expect(null);
    session.setAssist(settings.minAssist);
    return session.onMotion((e) => { if (e.type === 'ARMS_RAISED' || e.type === 'ARMS_OPEN') setHands(e.phase === 'start'); });
  }, [session, camera, settings.minAssist]);

  const [asking, setAsking] = useState(false);
  useEffect(() => {
    if (!over) return;
    if (camera && !tour) session.stop();
    const t = setTimeout(() => {
      if (tour) return tour.onEnd();
      setAsking(true);
      narrator.say('mus.depois');
    }, lengths['sos.folha.fim'] + 1500);
    return () => clearTimeout(t);
  }, [over, camera, session, tour]);

  return (
    <main className="tela piano sossego da-folha" data-fim={over} data-sobe={rising} data-altura={height.toFixed(2)}>
      <SceneryOf ids={['cenario.sossego']} current="cenario.sossego" />
      <Fireflies />
      {line && !asking && <p className="fala legenda" aria-live="polite">{lineText(line)}</p>}
      <img className="raposa-descansa" src={assetUrl('raposa.descansando') ?? undefined} alt="" />
      <div className="quem-descansa">
        {camera ? (
          <svg viewBox="-0.578 -1.28 1.156 1.3" role="img" aria-label="Você no bosque"><LiveChild session={session} hold={null} /></svg>
        ) : (
          <>
            <img src={assetUrl('crianca.parada') ?? undefined} alt="" style={{ opacity: height < 0.5 ? 1 : 0 }} />
            <img src={assetUrl('crianca.ARMS_RAISED') ?? undefined} alt="" style={{ opacity: height < 0.5 ? 0 : 1 }} />
          </>
        )}
      </div>
      <div className="folha-calma" data-brilha={hands} aria-hidden="true"
        style={{ transform: `translate(${(Math.sin(height * Math.PI) * (rising ? 4 : -4)).toFixed(2)}vh, ${(-46 * height).toFixed(2)}vh) rotate(${(18 - 36 * height).toFixed(1)}deg)` }}>
        <img src={assetUrl('objeto.folhinha') ?? undefined} alt="" />
      </div>
      {camera && <BodyCanvas session={session} showVideo={settings.showVideo} className="espelho-pequeno" />}
      <div className="canto-direito"><ArtButton art="botao.pausar" label="Pausar" focus onClick={pause} /></div>
      <PlaceholderTag>Em teste</PlaceholderTag>
      {asking && (
        <Overlay title={lineText('mus.depois')}>
          <div className="linha">
            <ArtButton art="botao.de-novo" label="Brincar de novo" showLabel focus onClick={again} />
            <ArtButton art="botao.casa" label="Voltar ao bosque" showLabel onClick={() => go('mapa')} />
          </div>
        </Overlay>
      )}
      <PlayOverlays session={session} settings={settings} go={go} change={change} link={null} tour={tour} camera={camera} paused={paused} lost={false}
        resume={resume} skip={() => apply(game.current!.end())} skipLabel="Terminar a brincadeira" />
    </main>
  );
}
