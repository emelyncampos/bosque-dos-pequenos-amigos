import { useCallback, useEffect, useRef, useState } from 'react';
import data from '../../../content/activities/jardim.json';
import lengths from '../../../content/dialogue/duracoes.json';
import { lineText, narrator, type LineId } from '../../audio/narrator';
import { assetUrl, PlaceholderTag, sceneStyle, SceneryOf, type AssetId } from '../../components/AssetSlot';
import { BodyCanvas } from '../../components/BodyCanvas';
import { Demo, LiveChild } from '../../components/Stage';
import { SizeSession, type Size } from '../../engine/sizeSession';
import { ArtButton, Button, Overlay, useSession, type ScreenProps } from './common';
import { PlayOverlays, usePause, useTourStep } from './play';

const PLAN = data.tamanho;
const SCENE: AssetId = 'cenario.jardim';
const SIZES: Size[] = ['grande', 'pequena'];
const POSE = { grande: 'ARMS_RAISED', pequena: 'BODY_CROUCHED' } as const;

type Props = ScreenProps & { camera: boolean };

export function SizesSetup({ go, begin }: ScreenProps & { begin: (camera: boolean) => void }) {
  return (
    <main className="tela preparo" style={sceneStyle(SCENE)}>
      <section className="cartao preparo-piano">
        <h1>Grande e pequeno</h1>
        <ul className="lista-preparo">
          <li>Braços para cima é o jeito de ser grande. Abaixar é o jeito de ser pequeno.</li>
          <li>Depois ela escolhe entre uma coisa grande e uma pequena. As duas escolhas valem.</li>
          <li>Os amigos esperam o tempo que precisar. Com o controle, use as setas e o OK.</li>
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

export function Sizes(props: Props) {
  const [round, setRound] = useState(0);
  const again = () => {
    if (props.camera) void props.session.start(props.settings);
    setRound(round + 1);
  };
  return <Round key={round} {...props} again={again} />;
}

function Round({ session, settings, go, change, tour, camera, again }: Props & { again: () => void }) {
  const snap = useSession(session);
  const game = useRef<SizeSession | null>(null);
  game.current ??= new SizeSession(PLAN, lengths);
  const [state, setState] = useState(() => game.current!.state);
  const [line, setLine] = useState<LineId | null>(null);
  const { paused, pause, resume } = usePause(session, settings, snap.phase, camera);
  useTourStep(tour, state.step);
  const { phase, step, chosen } = state;
  const over = phase === 'fim';
  const waiting = phase === 'esperando';
  const playing = !paused && !over && (!camera || snap.phase === 'jogando');
  const tracking = !camera || snap.tracking === 'ok';
  const friend = PLAN.amigos[step];
  const pair = over ? undefined : PLAN.pares[step - PLAN.amigos.length];
  const wanted = game.current.wanted;

  const apply = useCallback((lines: string[]) => {
    for (const l of lines) {
      setLine(l as LineId);
      narrator.say(l as LineId);
    }
    const now = game.current!.state;
    setState((s) => (s.phase === now.phase && s.step === now.step && s.chosen === now.chosen ? s : now));
  }, []);

  const live = useRef(false);
  live.current = playing;
  const choose = (size: Size) => { if (live.current) apply(game.current!.choose(size)); };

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
  useEffect(() => { if (camera) session.expect(wanted); }, [session, camera, wanted]);

  // O grande tem som grave; o pequeno, agudo.
  useEffect(() => { if (chosen) narrator.note(PLAN.notas[chosen]); }, [chosen, step]);
  useEffect(() => { if (over) narrator.celebrate(); }, [over]);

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
    }, lengths['jar.tamanho.fim'] + 2500);
    return () => clearTimeout(t);
  }, [over, camera, session, tour]);

  // Quem está com a palavra, ou festejando, dança.
  const dances = (size: Size) => over || chosen === size;
  const shown: Size[] = step > 0 || over ? SIZES : ['grande'];
  // Sem câmera, a menina mostra o gesto da vez; nos pares, os dois, um de cada vez.
  const poses = chosen ? [POSE[chosen]] : waiting ? (friend ? [POSE[friend.tamanho as Size]] : SIZES.map((s) => POSE[s])) : [];
  return (
    <main className="tela piano plantar tamanhos" data-fase={phase} data-passo={step} data-escolha={chosen ?? ''} data-fim={over}>
      <SceneryOf ids={[SCENE]} current={SCENE} />
      {line && !asking && <p className="fala legenda" aria-live="polite">{lineText(line)}</p>}
      {shown.map((size) => {
        const who = size === 'grande' ? 'ursinho' : 'ourico';
        return <img key={size} className={`amigo-${size}`} data-danca={dances(size)} src={assetUrl(`personagem.${who}.${dances(size) ? 'danca.1' : 'tres-quartos'}`) ?? undefined} alt="" />;
      })}
      {friend && !over && (
        <button key={friend.tamanho} type="button" className={`convite-amigo convite-${friend.tamanho}`} autoFocus data-convida={waiting}
          aria-label={friend.nome} onClick={() => choose(friend.tamanho as Size)} />
      )}
      {pair && SIZES.map((size) => (
        <button key={`${step}-${size}`} type="button" className={`coisa coisa-${size}`} autoFocus={size === 'grande'} data-convida={waiting}
          data-danca={chosen === size} data-descansa={chosen !== null && chosen !== size}
          aria-label={`${pair.nome} ${size}`} onClick={() => choose(size)}>
          <img src={assetUrl(pair.arte as AssetId) ?? undefined} alt="" />
        </button>
      ))}
      <div className="quem-planta">
        {camera ? (
          <svg viewBox="-0.578 -1.28 1.156 1.3" role="img" aria-label="Você no jardim"><LiveChild session={session} hold={chosen ? POSE[chosen] : null} /></svg>
        ) : (
          <div className="menina-que-mostra" data-quantas={poses.length} data-faz={chosen !== null} key={`${step}-${phase}`}>
            <img src={assetUrl('crianca.parada') ?? undefined} alt="" />
            {poses.map((p) => <img key={p} src={assetUrl(`crianca.${p}`) ?? undefined} alt="" />)}
          </div>
        )}
      </div>
      {camera && waiting && (friend
        ? <Demo type={POSE[friend.tamanho as Size]} />
        : <div className="dois-gestos">{SIZES.map((s) => <Demo key={s} type={POSE[s]} />)}</div>)}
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
