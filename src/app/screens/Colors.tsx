import { useCallback, useEffect, useRef, useState } from 'react';
import data from '../../../content/activities/jardim.json';
import lengths from '../../../content/dialogue/duracoes.json';
import { lineText, narrator, type LineId } from '../../audio/narrator';
import { assetUrl, PlaceholderTag, sceneStyle, SceneryOf, type AssetId } from '../../components/AssetSlot';
import { BodyCanvas } from '../../components/BodyCanvas';
import { Demo, LiveChild } from '../../components/Stage';
import { ColorSession, type ColorPlan } from '../../engine/colorSession';
import { ArtButton, Button, Overlay, useSession, type ScreenProps } from './common';
import { PlayOverlays, usePause, useTourStep } from './play';

interface Walk extends ColorPlan {
  lugares: number[];
  aoLado: number;
  notas: number[];
  cores: Record<string, { nome: string; arte: string; achou: string; oi: string }>;
  /** Quem vai para casa em cada chamada, e onde fica depois de entrar (desvio em vw, altura e tamanho em vh). */
  bichinhos?: { arte: string; x: number; y: number; h: number }[];
}
/** O mesmo passeio, com flores e a raposa ou com formas e o porco-espinho. */
const GAMES = {
  cores: { plan: data.cores as Walk, quieto: 'raposa.corpo.falando', feliz: 'raposa.corpo.rindo' },
  formas: { plan: data.formas as Walk, quieto: 'personagem.ourico.tres-quartos', feliz: 'personagem.ourico.comemorando' },
  casas: { plan: data.casas as Walk, quieto: 'personagem.ursinho.tres-quartos', feliz: 'personagem.ursinho.danca.1' },
} as const;
/** Enquanto abre as folhas, a criança fica à esquerda, sem cobrir nada. */
const OPENING_AT = 12.5;
const SCENE: AssetId = 'cenario.jardim';
const PLACES = 3;

type Props = ScreenProps & { camera: boolean; which: keyof typeof GAMES };

export function ColorsSetup({ go, begin }: ScreenProps & { begin: (camera: boolean) => void }) {
  return (
    <main className="tela preparo" style={sceneStyle(SCENE)}>
      <section className="cartao preparo-piano">
        <h1>Cores do bosque</h1>
        <ul className="lista-preparo">
          <li>Ela inclina o corpo para um lado, e a menina da tela vai para a flor daquele lado. Depois pode ficar reta: a menina não sai dali.</li>
          <li>Ela fica de frente para a câmera, com espaço livre dos dois lados.</li>
          <li>Parar em outra flor também é bom: a raposa conta a cor dela. Com o controle, use as setas e o OK.</li>
        </ul>
        <div className="linha">
          <Button focus onClick={() => begin(true)}>Passear com o corpo</Button>
          <Button kind="secundario" onClick={() => begin(false)}>Passear com o controle, sem câmera</Button>
          <Button kind="secundario" onClick={() => go('mapa')}>Voltar</Button>
        </div>
      </section>
    </main>
  );
}

export function ShapesSetup({ go, begin }: ScreenProps & { begin: (camera: boolean) => void }) {
  return (
    <main className="tela preparo" style={sceneStyle(SCENE)}>
      <section className="cartao preparo-piano">
        <h1>Formas escondidas</h1>
        <ul className="lista-preparo">
          <li>Primeiro ela abre os braços para os lados, e as folhas se abrem. Depois inclina o corpo para o lado da forma chamada.</li>
          <li>Ela fica de frente para a câmera, com espaço livre dos dois lados.</li>
          <li>Parar em outra forma também é bom: o porco-espinho diz o nome dela. Com o controle, use as setas e o OK.</li>
        </ul>
        <div className="linha">
          <Button focus onClick={() => begin(true)}>Procurar com o corpo</Button>
          <Button kind="secundario" onClick={() => begin(false)}>Procurar com o controle, sem câmera</Button>
          <Button kind="secundario" onClick={() => go('mapa')}>Voltar</Button>
        </div>
      </section>
    </main>
  );
}

export function HomesSetup({ go, begin }: ScreenProps & { begin: (camera: boolean) => void }) {
  return (
    <main className="tela preparo" style={sceneStyle(SCENE)}>
      <section className="cartao preparo-piano">
        <h1>Onde cada coisa mora?</h1>
        <ul className="lista-preparo">
          <li>Ela inclina o corpo para levar cada bichinho até a casa dele e abaixa para ele entrar.</li>
          <li>Ela fica de frente para a câmera, com espaço livre dos dois lados.</li>
          <li>Parar em outra casa também é bom: o ursinho conta quem mora ali. Com o controle, use as setas e o OK.</li>
        </ul>
        <div className="linha">
          <Button focus onClick={() => begin(true)}>Levar para casa com o corpo</Button>
          <Button kind="secundario" onClick={() => begin(false)}>Levar com o controle, sem câmera</Button>
          <Button kind="secundario" onClick={() => go('mapa')}>Voltar</Button>
        </div>
      </section>
    </main>
  );
}

export function Colors(props: Props) {
  const [round, setRound] = useState(0);
  const again = () => {
    if (props.camera) void props.session.start(props.settings);
    setRound(round + 1);
  };
  return <Round key={round} {...props} again={again} />;
}

function Round({ session, settings, go, change, tour, camera, which, again }: Props & { again: () => void }) {
  const { plan: PLAN, quieto, feliz } = GAMES[which];
  const snap = useSession(session);
  const game = useRef<ColorSession | null>(null);
  game.current ??= new ColorSession(PLAN, lengths);
  const [state, setState] = useState(() => game.current!.state);
  const [line, setLine] = useState<LineId | null>(null);
  const { paused, pause, resume } = usePause(session, settings, snap.phase, camera);
  useTourStep(tour, state.opened, state.call);
  const { phase, call, glow, greeted, opened } = state;
  const over = phase === 'fim';
  const waiting = phase === 'esperando';
  const playing = !paused && !over && (!camera || snap.phase === 'jogando');
  const tracking = !camera || snap.tracking === 'ok';
  const target = game.current.target;
  const arriving = phase === 'chegou';
  const entering = !!PLAN.entrar && phase === 'achou';
  /** Diante da casa certa, a menina da tela não sai do lugar enquanto o bichinho entra. */
  const here = arriving || entering ? target : state.here;
  const { flores } = PLAN.chamadas[call]!;
  const opening = phase === 'abrindo';
  const appeared = phase === 'apareceu';
  const hiding = !!PLAN.escondidas && (opening || appeared || (phase === 'contando'));
  /** O lugar da vez: as folhas que se abrem ou a flor diante da criança. */
  const spot = appeared ? opened - 1 : hiding ? opened : here;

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
  const choose = (place: number) => { if (live.current) apply(game.current!.choose(place)); };
  const walk = useCallback((place: number) => {
    if (!live.current) return;
    game.current!.step(place);
    apply([]);
  }, [apply]);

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
    session.setZones(PLACES);
    const off = session.onZone(walk);
    return () => {
      off();
      session.setZones(0);
    };
  }, [session, camera, walk]);

  useEffect(() => {
    if (!camera) return;
    session.setAssist(settings.minAssist);
    return session.onMotion((e) => {
      if (e.phase !== 'start' || !live.current) return;
      if (e.type === 'ARMS_OPEN') apply(game.current!.open());
      if (e.type === 'BODY_CROUCHED') apply(game.current!.enter());
    });
  }, [session, camera, settings.minAssist, apply]);
  const gesture = opening ? 'ARMS_OPEN' as const : arriving ? 'BODY_CROUCHED' as const : null;
  useEffect(() => { if (camera) session.expect(gesture); }, [session, camera, gesture]);

  // Cada flor tem a sua nota: chegar diante dela já responde, antes de a raposa falar.
  const arrived = useRef(here);
  const [left, setLeft] = useState(false);
  const flowers = useRef<(HTMLButtonElement | null)[]>([]);
  useEffect(() => {
    if (arrived.current === here) return;
    if (!hiding) narrator.note(PLAN.notas[here]!);
    setLeft(here < arrived.current);
    arrived.current = here;
  }, [here, hiding, PLAN]);
  // A moldura acompanha as folhas da vez e, com a câmera, a criança.
  useEffect(() => { if (!document.querySelector('[role="dialog"]')) flowers.current[spot]?.focus(); }, [spot]);
  const found = phase === 'achou';
  useEffect(() => { if (found || appeared) narrator.celebrate(); }, [found, appeared]);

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
  }, [over, camera, session, PLAN, tour]);

  const dances = (i: number) => over || (found && i === target) || greeted === i || (appeared && i === spot);
  /** A pose depois do gesto: braços abertos ou abaixada. */
  const posed = appeared ? 'ARMS_OPEN' as const : entering ? 'BODY_CROUCHED' as const : null;
  // A figura da câmera já vai um pouco para o lado sozinha: sem descontar, ela cobriria a flor.
  const lean = camera ? (here - 1) * (PLAN.aoLado ? 4.5 : 3.6) : 0;
  const happy = found || appeared || over;
  return (
    <main className="tela piano plantar cores" data-jogo={which} data-abertas={opened} data-fase={phase} data-chamada={call} data-alvo={target} data-lugar={here} data-brilha={glow} data-fim={over}>
      <SceneryOf ids={[SCENE]} current={SCENE} />
      {line && !asking && <p className="fala legenda" aria-live="polite">{lineText(line)}</p>}
      {flores.map((cor, i) => {
        const thing = PLAN.cores[cor]!;
        const closed = !!PLAN.escondidas && i >= opened && !over;
        return (
          <button key={`${flores.join()}-${cor}`} ref={(el) => { flowers.current[i] = el; }} type="button" className="flor-que-chama" autoFocus={i === spot} style={{ left: `${PLAN.lugares[i]}%` }}
            data-cor={cor} data-fechada={closed} data-vez={opening && i === spot} data-danca={dances(i)} data-brilha={(waiting && glow && i === target) || arriving && i === target || (appeared && i === spot)} aria-label={closed ? 'Folhas' : thing.nome}
            onFocus={() => { if (!camera && !hiding && !arriving && !entering) walk(i); }} onClick={() => choose(i)}>
            <img src={assetUrl(thing.arte as AssetId) ?? undefined} alt="" />
            {PLAN.escondidas && (
              <span className="monte-de-folhas">{Array.from({ length: 9 }, (_, k) => <img key={k} src={assetUrl('objeto.folhinha') ?? undefined} alt="" />)}</span>
            )}
          </button>
        );
      })}
      <div className="quem-passeia" style={{ left: `${hiding ? OPENING_AT : PLAN.lugares[here]! - PLAN.aoLado - lean}%` }}>
        {camera ? (
          <svg viewBox="-0.578 -1.28 1.156 1.3" role="img" aria-label="Você no jardim"><LiveChild session={session} hold={posed} /></svg>
        ) : opening || posed ? (
          <div className="menina-que-abre"><img src={assetUrl(posed ? `crianca.${posed}` : 'crianca.parada') ?? undefined} alt="" /></div>
        ) : (
          <div className="menina-que-anda" key={here} data-esquerda={left}>
            {(['crianca.andar.1', 'crianca.andar.2', 'crianca.parada'] as const).map((a) => <img key={a} src={assetUrl(a) ?? undefined} alt="" />)}
          </div>
        )}
      </div>
      {PLAN.bichinhos?.map((b, i) => {
        const home = over || i < call || (i === call && entering);
        if (!home && (i !== call || phase === 'contando')) return null;
        const at = home ? PLAN.lugares[PLAN.chamadas[i]!.flores.indexOf(PLAN.chamadas[i]!.cor)]! + b.x : PLAN.lugares[here]! - 10.5;
        return <img key={b.arte} className="bichinho" data-em-casa={home} src={assetUrl(b.arte as AssetId) ?? undefined} alt="" style={{ left: `${at}%`, bottom: `${home ? b.y : 18}vh`, height: `${home ? b.h : 16}vh` }} />;
      })}
      <img className="raposa-das-cores" data-feliz={happy} src={assetUrl(happy ? feliz : quieto) ?? undefined} alt="" />
      {camera && gesture && <Demo type={gesture} />}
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
