import { useCallback, useEffect, useRef, useState } from 'react';
import raw from '../../../content/activities/flor.json';
import lengths from '../../../content/dialogue/duracoes.json';
import { lineText, narrator, type LineId } from '../../audio/narrator';
import { assetUrl, PlaceholderTag, sceneStyle, SceneryOf, type AssetId } from '../../components/AssetSlot';
import { BodyCanvas } from '../../components/BodyCanvas';
import { LiveChild } from '../../components/Stage';
import { FlowerSession, type FlowerPlan, type ReachGesture } from '../../engine/flowerSession';
import { ArtButton, Button, Overlay, useSession, type ScreenProps } from './common';
import { PlayOverlays, usePause } from './play';

const PLAN = raw as unknown as FlowerPlan;
const BUDS = raw.lugares as { x: number; y: number; cor: 'rosa' | 'amarela' | 'azul' | 'branca' }[];
const isGesture = (t: string): t is ReachGesture => t === 'ARMS_EXTENDED' || t === 'ARMS_OPEN' || t === 'ARMS_RAISED';
/** Quem está em volta do caramanchão: meio em % da largura, altura, desenho de quem espera e de quem comemora. */
const FRIENDS: Record<string, { x: number; h: number; art: AssetId; feliz: AssetId }> = {
  ursinho: { x: 6, h: 33, art: 'personagem.ursinho.tres-quartos', feliz: 'personagem.ursinho.danca.1' },
  coelhinha: { x: 85, h: 32, art: 'personagem.coelhinha.tres-quartos', feliz: 'personagem.coelhinha.danca.1' },
  ourico: { x: 15, h: 29, art: 'personagem.ourico.tres-quartos', feliz: 'personagem.ourico.comemorando' },
  raposa: { x: 94, h: 34, art: 'raposa.corpo.falando', feliz: 'raposa.corpo.feliz' },
};

type Props = ScreenProps & { camera: boolean };

export function FlowerSetup({ go, begin }: ScreenProps & { begin: (camera: boolean) => void }) {
  return (
    <main className="tela preparo" style={sceneStyle('cenario.caramanchao')}>
      <section className="cartao preparo-piano">
        <h1>Alcance a flor</h1>
        <ul className="lista-preparo">
          <li>Espaço livre para abrir os braços. Ela brinca no lugar, em pé ou sentada.</li>
          <li>Não precisa subir em nada para alcançar.</li>
          <li>Ela estica os braços para a frente, para os lados e para o alto, e as flores se abrem. Com o controle, o OK faz o movimento.</li>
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

export function Flower(props: Props) {
  const [round, setRound] = useState(0);
  const again = () => {
    if (props.camera) void props.session.start(props.settings);
    setRound(round + 1);
  };
  return <Round key={round} {...props} again={again} />;
}

function Round({ session, settings, go, change, tour, camera, again }: Props & { again: () => void }) {
  const snap = useSession(session);
  const game = useRef<FlowerSession | null>(null);
  game.current ??= new FlowerSession(PLAN, lengths);
  const [state, setState] = useState(() => game.current!.state);
  const [line, setLine] = useState<LineId | null>(null);
  const { paused, pause, resume } = usePause(session, settings, snap.phase, camera);
  const { phase, who, open, made } = state;
  const over = phase === 'fim';
  const playing = !paused && !over && (!camera || snap.phase === 'jogando');
  const tracking = !camera || snap.tracking === 'ok';
  const { wanted, next } = game.current;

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
  const expected = phase === 'livre' ? null : wanted; // na parte livre, os três valem igual
  useEffect(() => { if (camera) session.expect(expected); }, [session, camera, expected]);

  const opened = open.length;
  useEffect(() => { if (opened) narrator.celebrate(); }, [opened]);

  // O botãozinho cresce junto com os braços, antes de a flor abrir.
  const [reach, setReach] = useState(0);
  useEffect(() => {
    if (!camera) return;
    return session.onFrame(({ body, progress }) => {
      const { wanted: w, state: now } = game.current!;
      const level = !body || !w ? 0 : now.phase === 'livre' ? Math.max(progress.ARMS_EXTENDED, progress.ARMS_OPEN, progress.ARMS_RAISED) : progress[w];
      setReach(Math.round(level * 10) / 10);
    });
  }, [session, camera]);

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

  const pose = phase === 'abriu' ? made : over ? 'ARMS_RAISED' : null;
  const last = open.length ? BUDS[over ? PLAN.passos.at(-1)!.flores[0]! : open.at(-1)!]! : null;
  const target = next.length ? BUDS[next[0]!]! : null;
  // A abelhinha espera perto do botãozinho da vez e pousa na flor que abriu.
  const bee = phase === 'abriu' || over ? { x: last!.x + 1, y: last!.y - 4 } : target ? { x: target.x + (target.x > 50 ? -7 : 7), y: target.y + 7 } : { x: 38, y: 40 };
  return (
    <main className="tela piano caramanchao" data-fase={phase} data-passo={state.step} data-quem={who} data-abertas={open.length} data-fez={made ?? ''} data-fim={over}>
      <SceneryOf ids={['cenario.caramanchao']} current="cenario.caramanchao" />
      <div className="no-caramanchao">
      {BUDS.map(({ x, y, cor }, i) => {
        const isOpen = open.includes(i);
        const isNext = next.includes(i);
        return (
          <span key={i} className="botaozinho" data-aberta={isOpen} data-da-vez={isNext} style={{ left: `${x}%`, top: `${y}%` }}>
            <img src={assetUrl('objeto.botaozinho') ?? undefined} alt="" style={{ scale: isNext ? 1 + 0.4 * reach : 1 }} />
            <img src={assetUrl(`objeto.aberta.${cor}`) ?? undefined} alt="" />
          </span>
        );
      })}
      <img className="abelhinha-da-flor" data-pousou={phase === 'abriu' || over} src={assetUrl('objeto.abelhinha') ?? undefined} alt="" style={{ left: `${bee.x}%`, top: `${bee.y}%` }} />
      </div>
      {line && !asking && <p className="fala legenda" aria-live="polite">{lineText(line)}</p>}
      {Object.entries(FRIENDS).map(([id, { x, h, art, feliz }]) => {
        const happy = over || (phase === 'abriu' && who === id);
        return (
          <span key={id} className="amigo-do-caramanchao" data-feliz={happy} data-convida={who === id && !over} style={{ left: `${x}%`, height: `${h}vh` }}>
            <img src={assetUrl(happy ? feliz : art) ?? undefined} alt="" data-vira={x > 50} />
          </span>
        );
      })}
      <button type="button" className="menina-da-flor" autoFocus aria-label="Esticar os braços" onClick={() => { if (playing) apply(game.current!.press()); }}>
        {camera && !over ? (
          <svg viewBox="-0.578 -1.28 1.156 1.3" role="img" aria-label="Você no caramanchão"><LiveChild session={session} hold={pose} /></svg>
        ) : <img src={assetUrl(pose ? `crianca.${pose}` : 'crianca.parada') ?? undefined} alt="" />}
      </button>
      {wanted && (
        <div className="demonstracao" role="img" aria-label="Demonstração do movimento" key={wanted}>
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
