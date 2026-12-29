import { useCallback, useEffect, useRef, useState } from 'react';
import raw from '../../../content/activities/ponte.json';
import lengths from '../../../content/dialogue/duracoes.json';
import { lineText, narrator, type LineId } from '../../audio/narrator';
import { assetUrl, PlaceholderTag, sceneStyle, SceneryOf, type AssetId } from '../../components/AssetSlot';
import { BodyCanvas } from '../../components/BodyCanvas';
import { Dancer } from '../../components/Guide';
import { LiveChild } from '../../components/Stage';
import { BridgeSession, type BridgeGesture, type BridgePlan, type Traveler } from '../../engine/bridgeSession';
import { ArtButton, Button, Overlay, useSession, type ScreenProps } from './common';
import { PlayOverlays, usePause } from './play';

const PLAN = raw as unknown as BridgePlan;
const isGesture = (t: string): t is BridgeGesture => t === 'ARMS_OPEN' || t === 'LEAN_LEFT' || t === 'LEAN_RIGHT';
/** Onde cada um espera, de um lado, e onde fica depois de atravessar, do outro. Em % da tela, pelos pés. */
const PLACES: Record<Traveler, { antes: [x: number, y: number]; depois: [x: number, y: number]; h: number }> = {
  ourico: { antes: [22.5, 36], depois: [77, 39], h: 27 },
  coelhinha: { antes: [15, 38], depois: [85, 40], h: 30 },
  ursinho: { antes: [6.5, 38], depois: [93.5, 40], h: 31 },
  crianca: { antes: [10, 8], depois: [81, 19], h: 37 },
};
const FOX: [x: number, y: number] = [92.5, 12];
/** Por onde os pés passam em cima da pontinha. */
const LOG = { from: 24, to: 74, y: 30 };

type Props = ScreenProps & { camera: boolean };

export function BridgeSetup({ go, begin }: ScreenProps & { begin: (camera: boolean) => void }) {
  return (
    <main className="tela preparo" style={sceneStyle('cenario.riacho')}>
      <section className="cartao preparo-piano">
        <h1>Ponte do riacho</h1>
        <ul className="lista-preparo">
          <li>Chão livre, firme e seco. Ela brinca no lugar, com os dois pés no chão, ou sentada.</li>
          <li>Não use banco, tábua nem degrau como ponte.</li>
          <li>Ela abre os braços e balança para os lados, e os amigos da tela atravessam. Com o controle, o OK faz o movimento.</li>
        </ul>
        <div className="linha">
          <Button focus onClick={() => begin(true)}>Brincar com o corpo</Button>
          <Button kind="secundario" onClick={() => begin(false)}>Brincar com o controle, sem câmera</Button>
          <Button kind="secundario" onClick={() => go('mapa')}>Voltar</Button>
        </div>
      </section>
    </main>
  );
}

export function Bridge(props: Props) {
  const [round, setRound] = useState(0);
  const again = () => {
    if (props.camera) void props.session.start(props.settings);
    setRound(round + 1);
  };
  return <Round key={round} {...props} again={again} />;
}

/** De braços abertos na ponte; parado nas margens. */
function Friend({ id, crossing, made }: { id: Exclude<Traveler, 'crianca'>; crossing: boolean; made: BridgeGesture | null }) {
  if (!crossing) return <img src={assetUrl(`personagem.${id}.tres-quartos`) ?? undefined} alt="" />;
  if (id !== 'coelhinha') return <Dancer id={id} />;
  const art: AssetId = made && made !== 'ARMS_OPEN' ? 'personagem.coelhinha.inclinada' : 'personagem.coelhinha.bracos-abertos';
  return <img className="coelhinha-na-ponte" src={assetUrl(art) ?? undefined} alt="" style={made === 'LEAN_LEFT' ? { transform: 'scaleX(-1)' } : undefined} />;
}

function Round({ session, settings, go, change, tour, camera, again }: Props & { again: () => void }) {
  const snap = useSession(session);
  const game = useRef<BridgeSession | null>(null);
  game.current ??= new BridgeSession(PLAN, lengths);
  const [state, setState] = useState(() => game.current!.state);
  const [line, setLine] = useState<LineId | null>(null);
  const { paused, pause, resume } = usePause(session, settings, snap.phase, camera);
  const { phase, turn, who, along, made } = state;
  const over = phase === 'fim';
  const playing = !paused && !over && (!camera || snap.phase === 'jogando');
  const tracking = !camera || snap.tracking === 'ok';
  const wanted = game.current.wanted;

  const apply = useCallback((lines: string[]) => {
    for (const l of lines) {
      setLine(l as LineId);
      narrator.say(l as LineId);
    }
    const next = game.current!.state;
    setState((s) => (JSON.stringify(s) === JSON.stringify(next) ? s : next));
  }, []);
  const live = useRef(false);
  live.current = playing;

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
    return session.onMotion((e) => {
      if (e.phase === 'start' && live.current && isGesture(e.type)) apply(game.current!.move(e.type));
    });
  }, [session, camera, settings.minAssist, apply]);
  useEffect(() => { if (camera) session.expect(wanted); }, [session, camera, wanted]);

  const arrived = phase === 'chegou';
  useEffect(() => { if (arrived) narrator.celebrate(); }, [arrived]);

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
    }, lengths[PLAN.falas.fim as LineId] + 2500);
    return () => clearTimeout(t);
  }, [over, camera, session, tour]);

  const spot = (i: number, id: Traveler) => {
    const { antes, depois, h } = PLACES[id];
    const onLog = i === turn && phase !== 'chegando' && !arrived && !over;
    const [x, y] = onLog ? [LOG.from + (LOG.to - LOG.from) * along, LOG.y] : i < turn || (i === turn && (arrived || over)) ? depois : antes;
    return { onLog, style: { left: `${x}%`, bottom: `${y}%`, height: `${h}vh`, zIndex: onLog ? 2 : y > LOG.y ? 1 : 3 } };
  };
  const swaying = phase === 'pedindo' && !!wanted && wanted !== 'ARMS_OPEN';
  const child = spot(PLAN.travessias.length - 1, 'crianca');
  const pose = over ? 'ARMS_RAISED' : phase === 'andando' ? made : null;
  const cheering = arrived || over;
  return (
    <main className="tela piano ponte" data-fase={phase} data-quem={who} data-passo={state.step} data-fez={made ?? ''} data-fim={over}>
      <SceneryOf ids={['cenario.riacho']} current="cenario.riacho" />
      <div className="pontinha" data-balanca={swaying} aria-hidden="true"><img src={assetUrl('objeto.pontinha') ?? undefined} alt="" /></div>
      {line && !asking && <p className="fala legenda" aria-live="polite">{lineText(line)}</p>}
      {PLAN.travessias.map(({ quem }, i) => {
        if (quem === 'crianca') return null;
        const { onLog, style } = spot(i, quem);
        return (
          <div key={quem} className="quem-atravessa" data-amigo={quem} data-na-ponte={onLog} data-balanca={onLog && swaying} data-feliz={cheering && i <= turn} data-do-outro-lado={i < turn || (i === turn && cheering)} style={style}>
            <Friend id={quem} crossing={onLog && phase === 'andando'} made={made} />
          </div>
        );
      })}
      <div className="quem-atravessa raposa-da-ponte" data-do-outro-lado="true" data-feliz={cheering} style={{ left: `${FOX[0]}%`, bottom: `${FOX[1]}%`, height: '32vh' }}>
        <img src={assetUrl(cheering ? 'raposa.corpo.feliz' : 'raposa.corpo.falando') ?? undefined} alt="" />
      </div>
      <button type="button" className="quem-atravessa menina-da-ponte" autoFocus aria-label="Ajudar na ponte" data-na-ponte={child.onLog} data-balanca={child.onLog && swaying} style={child.style}
        onClick={() => { if (playing) apply(game.current!.press()); }}>
        {camera && !over ? (
          <svg viewBox="-0.578 -1.28 1.156 1.3" role="img" aria-label="Você no riacho"><LiveChild session={session} hold={pose} /></svg>
        ) : <img src={assetUrl(pose ? `crianca.${pose}` : 'crianca.parada') ?? undefined} alt="" />}
      </button>
      {wanted && (
        <div className="demonstracao" role="img" aria-label="Demonstração do movimento" key={`${turn}-${state.step}`} style={{ left: along < 0.4 ? '60%' : '30%' }}>
          <img src={assetUrl('crianca.parada') ?? undefined} alt="" />
          <img src={assetUrl(`crianca.${wanted}`) ?? undefined} alt="" />
        </div>
      )}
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
