import { useCallback, useEffect, useRef, useState } from 'react';
import plan from '../../../content/activities/poses.json';
import lengths from '../../../content/dialogue/duracoes.json';
import { lineText, narrator, type LineId } from '../../audio/narrator';
import { assetUrl, PlaceholderTag, sceneStyle, SceneryOf, type AssetId } from '../../components/AssetSlot';
import { BodyCanvas } from '../../components/BodyCanvas';
import { LiveChild } from '../../components/Stage';
import { poseLevel, PoseSession, type PosePlan } from '../../engine/poseSession';
import { ArtButton, Button, Overlay, useSession, type ScreenProps } from './common';
import { PlayOverlays, usePause } from './play';

type Pose = PosePlan['poses'][number] & { id: string; quem: keyof typeof FRIENDS; hora: keyof typeof HOURS };
const PLAN = plan as Omit<PosePlan, 'poses'> & { poses: Pose[] };
const HOURS = { dia: 'cenario.clareira', tarde: 'cenario.clareira-tarde', noite: 'cenario.clareira-noite' } as const;
const SCENES = Object.values(HOURS);
const FRIENDS = {
  raposa: ['raposa.corpo.falando', 'raposa.corpo.rindo'],
  ourico: ['personagem.ourico.tres-quartos', 'personagem.ourico.comemorando'],
  coelhinha: ['personagem.coelhinha.tres-quartos', 'personagem.coelhinha.tres-quartos'], // quietinha, para não espantar o vaga-lume
  ursinho: ['personagem.ursinho.tres-quartos', 'personagem.ursinho.danca.1'],
} as const;
const drawing = (id: string) => (id === 'sapinho' ? 'crianca.BODY_CROUCHED' : `crianca.${id}`) as AssetId;
/** Folhas em volta dos braços da árvore, em vh a partir do meio: x, altura e giro. */
const LEAVES = [[-22, 58, -30], [-17, 66, 10], [-10, 72, -15], [-3, 75, 20], [5, 74, -10], [12, 70, 25], [19, 64, -20], [24, 56, 15], [-26, 50, 30], [27, 48, -25]] as const;
/** Luzes no céu, em % da tela. */
const STARS = [[12, 9], [22, 20], [31, 7], [38, 25], [45, 13], [56, 22], [62, 8], [70, 18], [78, 6], [86, 27], [7, 30], [93, 14]] as const;

type Props = ScreenProps & { camera: boolean };

export function PosesSetup({ go, begin }: ScreenProps & { begin: (camera: boolean) => void }) {
  return (
    <main className="tela preparo" style={sceneStyle('cenario.clareira')}>
      <section className="cartao preparo-piano">
        <h1>Poses do bosque</h1>
        <ul className="lista-preparo">
          <li>Chão firme, sem tapete solto, e de pé descalço ou com sapato que não escorrega.</li>
          <li>Fique ao lado e ofereça a mão, ou deixe uma cadeira firme por perto.</li>
          <li>Cada amigo mostra uma pose. Só os braços já valem, e dá para brincar sentada. Com o controle, o OK faz a pose.</li>
        </ul>
        <div className="linha">
          <Button focus onClick={() => begin(true)}>Fazer as poses com o corpo</Button>
          <Button kind="secundario" onClick={() => begin(false)}>Brincar com o controle, sem câmera</Button>
          <Button kind="secundario" onClick={() => go('mapa')}>Voltar</Button>
        </div>
      </section>
    </main>
  );
}

export function Poses(props: Props) {
  const [round, setRound] = useState(0);
  const again = () => {
    if (props.camera) void props.session.start(props.settings);
    setRound(round + 1);
  };
  return <Round key={round} {...props} again={again} />;
}

function Round({ session, settings, go, change, tour, camera, again }: Props & { again: () => void }) {
  const snap = useSession(session);
  const game = useRef<PoseSession | null>(null);
  game.current ??= new PoseSession(PLAN, lengths);
  const [state, setState] = useState(() => game.current!.state);
  const [line, setLine] = useState<LineId | null>(null);
  const { paused, pause, resume } = usePause(session, settings, snap.phase, camera);
  const { phase, bloom, holding } = state;
  const now = PLAN.poses[state.pose]!;
  const over = phase === 'fim';
  const making = phase === 'fazendo';
  const answered = phase === 'olhando' || over;
  const playing = !paused && !over && (!camera || snap.phase === 'jogando');
  const tracking = !camera || snap.tracking === 'ok';

  const apply = useCallback((lines: string[]) => {
    for (const l of lines) {
      setLine(l as LineId);
      narrator.say(l as LineId);
    }
    const next = game.current!.state;
    setState((s) => (JSON.stringify(s) === JSON.stringify(next) ? s : next));
  }, []);

  const level = useRef(0);
  useEffect(() => {
    if (!camera) return;
    session.setAssist(settings.minAssist);
    session.expect(null);
    return session.onFrame(({ body, progress, stance }) => {
      level.current = body ? poseLevel(PLAN.poses[game.current!.state.pose]!.vale, progress, stance ?? null) : 0;
    });
  }, [session, camera, settings.minAssist]);

  useEffect(() => {
    if (!playing || !tracking) return;
    let last = performance.now();
    const t = setInterval(() => {
      const at = performance.now();
      apply(game.current!.tick(Math.min(500, at - last), level.current));
      last = at;
    }, 50);
    return () => clearInterval(t);
  }, [playing, tracking, apply]);

  const seen = phase === 'olhando';
  // O vaga-lume é tímido: nada de comemoração no sapinho.
  useEffect(() => { if (seen && now.id !== 'sapinho') narrator.celebrate(); }, [seen, now.id]);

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

  const posed = holding || answered;
  const friend = FRIENDS[now.quem][answered ? 1 : 0];
  const grow = { opacity: Math.min(1, bloom * 2), scale: `${0.3 + 0.7 * bloom}` };
  return (
    <main className="tela piano poses" data-pose={now.id} data-fase={phase} data-na-pose={holding} data-fim={over}>
      <SceneryOf ids={SCENES} current={HOURS[now.hora]} />
      {now.id === 'montanha' && (
        <>
          <img className="madrugada" src={assetUrl('cenario.clareira-noite') ?? undefined} alt="" style={{ opacity: 0.6 * (1 - bloom) }} />
          <img className="sol-que-nasce" src={assetUrl('objeto.sol') ?? undefined} alt="" style={{ transform: `translate(-50%, ${70 * (1 - bloom)}vh)` }} />
        </>
      )}
      {now.id === 'flamingo' && <img className="laguinho-do-flamingo" src={assetUrl('objeto.laguinho') ?? undefined} alt="" style={{ filter: `brightness(${1 + 0.2 * bloom}) drop-shadow(0 0 ${3 * bloom}vh var(--cor-luz))` }} />}
      {now.id === 'estrela' && (
        <div className="ceu-que-acende" aria-hidden="true">
          {STARS.map(([x, y], i) => <i key={x} data-acesa={answered || bloom * STARS.length > i + 0.5} style={{ left: `${x}%`, top: `${y}%` }} />)}
        </div>
      )}
      {line && !asking && <p className="fala legenda" aria-live="polite">{lineText(line)}</p>}
      <button type="button" className="menina-das-poses" aria-label="Fazer a pose" autoFocus onClick={() => { if (playing) apply(game.current!.press()); }}>
        {now.id === 'arvore' && LEAVES.map(([x, y, r]) => (
          <img key={x} className="folha-que-nasce" src={assetUrl('objeto.folhinha') ?? undefined} alt="" style={{ left: `calc(50% + ${x}vh)`, bottom: `${y}vh`, rotate: `${r}deg`, ...grow }} />
        ))}
        <span className="menina-parada" data-visivel={!posed}>
          {camera ? <svg viewBox="-0.578 -1.28 1.156 1.3" role="img" aria-label="Você no bosque"><LiveChild session={session} hold={null} /></svg>
            : <img src={assetUrl('crianca.parada') ?? undefined} alt="" />}
        </span>
        {PLAN.poses.map((p) => <img key={p.id} className="menina-na-pose" data-qual={p.id} data-visivel={posed && p.id === now.id} src={assetUrl(drawing(p.id)) ?? undefined} alt="" />)}
        {now.id === 'arvore' && <img className="passarinho-que-pousa" data-pousou={answered} src={assetUrl('objeto.passarinho') ?? undefined} alt="" />}
      </button>
      {now.id === 'sapinho' && <div className="vaga-lumes"><i className="vaga-lume-timido" style={{ left: `${84 - 25 * bloom}%`, top: `${26 + 24 * bloom}%` }} /></div>}
      <img key={friend} className="amigo-das-poses" data-quem={now.quem} data-feliz={answered} src={assetUrl(friend) ?? undefined} alt="" />
      {making && !posed && (
        <div className="demonstracao" role="img" aria-label="Demonstração da pose" key={now.id} data-qual={now.id}>
          <img src={assetUrl('crianca.parada') ?? undefined} alt="" />
          <img src={assetUrl(drawing(now.id)) ?? undefined} alt="" />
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
