import { useCallback, useEffect, useRef, useState } from 'react';
import raw from '../../../content/activities/espelho.json';
import lengths from '../../../content/dialogue/duracoes.json';
import { lineText, narrator, type LineId } from '../../audio/narrator';
import { assetUrl, PlaceholderTag, sceneStyle, SceneryOf, type AssetId } from '../../components/AssetSlot';
import { BodyCanvas } from '../../components/BodyCanvas';
import { LiveChild } from '../../components/Stage';
import { MirrorSession, type MirrorGesture, type MirrorPlan } from '../../engine/mirrorSession';
import { ArtButton, Button, Overlay, useSession, type ScreenProps } from './common';
import { PlayOverlays, usePause } from './play';

const PLAN = raw as unknown as MirrorPlan;
/** A mesma inclinada serve para os dois lados: o jogo espelha o desenho. */
const FRIEND: Record<MirrorGesture, AssetId> = {
  ARMS_RAISED: 'personagem.coelhinha.bracos-cima', ARMS_OPEN: 'personagem.coelhinha.bracos-abertos', BODY_CROUCHED: 'personagem.coelhinha.abaixada',
  LEAN_LEFT: 'personagem.coelhinha.inclinada', LEAN_RIGHT: 'personagem.coelhinha.inclinada',
};
const GESTURES = Object.keys(FRIEND) as MirrorGesture[];
const isGesture = (t: string): t is MirrorGesture => t in FRIEND;
const ARROWS: Record<string, MirrorGesture> = { ArrowUp: 'ARMS_RAISED', ArrowDown: 'BODY_CROUCHED', ArrowLeft: 'LEAN_LEFT', ArrowRight: 'LEAN_RIGHT' };
/** Na dancinha, as duas balançam juntas para o mesmo lado da tela. */
const DANCE: readonly MirrorGesture[] = ['LEAN_RIGHT', 'ARMS_RAISED', 'LEAN_LEFT', 'ARMS_OPEN'];
const DANCE_STEP_MS = 1400;

type Props = ScreenProps & { seated: boolean; camera: boolean };

export function MirrorSetup({ go, seated, setSeated, begin }: ScreenProps & { seated: boolean; setSeated: (s: boolean) => void; begin: (camera: boolean) => void }) {
  return (
    <main className="tela preparo" style={sceneStyle('cenario.clareira')}>
      <section className="cartao preparo-piano">
        <h1>Espelho dos Amigos</h1>
        <ul className="lista-preparo">
          <li>Chão livre, firme e seco, longe da TV e dos móveis. Ela fica de frente para a câmera.</li>
          <li>Primeiro ela copia a coelhinha, bem devagar. Depois ela inventa, e a coelhinha copia.</li>
          <li>Com o controle, o OK faz o gesto. Quando ela inventar, use também as setas.</li>
        </ul>
        <label>Como brincar
          <select value={seated ? 'sentada' : 'de-pe'} onChange={(e) => setSeated(e.target.value === 'sentada')}>
            <option value="de-pe">De pé</option><option value="sentada">Sentada, só com os braços e o corpo</option>
          </select>
        </label>
        <div className="linha">
          <Button focus onClick={() => begin(true)}>Brincar com o corpo</Button>
          <Button kind="secundario" onClick={() => begin(false)}>Brincar com o controle, sem câmera</Button>
          <Button kind="secundario" onClick={() => go('mapa')}>Voltar</Button>
        </div>
      </section>
    </main>
  );
}

export function Mirror(props: Props) {
  const [round, setRound] = useState(0);
  const again = () => {
    if (props.camera) void props.session.start(props.settings);
    setRound(round + 1);
  };
  return <Round key={round} {...props} again={again} />;
}

function Round({ session, settings, go, change, tour, seated, camera, again }: Props & { again: () => void }) {
  const snap = useSession(session);
  const game = useRef<MirrorSession | null>(null);
  game.current ??= new MirrorSession(PLAN, lengths, seated);
  const [state, setState] = useState(() => game.current!.state);
  const [line, setLine] = useState<LineId | null>(null);
  const { paused, pause, resume } = usePause(session, settings, snap.phase, camera);
  const { phase } = state;
  const over = phase === 'fim';
  const dancing = phase === 'dancando';
  const inventing = phase === 'inventando';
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
  const wanted = phase === 'mostrando' ? state.friend : null;
  useEffect(() => { if (camera) session.expect(wanted); }, [session, camera, wanted]);

  // Na vez da criança, as setas são gestos. A pausa continua no botão Voltar.
  useEffect(() => {
    if (!inventing || !playing) return;
    const down = (e: KeyboardEvent) => {
      const g = ARROWS[e.key];
      if (!g || (seated && g === 'BODY_CROUCHED')) return;
      e.preventDefault();
      if (!e.repeat) apply(game.current!.move(g));
    };
    window.addEventListener('keydown', down, true);
    return () => window.removeEventListener('keydown', down, true);
  }, [inventing, playing, seated, apply]);

  const [beat, setBeat] = useState(0);
  const moving = dancing && playing;
  useEffect(() => {
    if (!moving) return;
    narrator.setDance('calma');
    const t = setInterval(() => setBeat((b) => b + 1), DANCE_STEP_MS);
    return () => {
      clearInterval(t);
      narrator.setDance(null);
    };
  }, [moving]);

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

  const swing = dancing ? DANCE[beat % DANCE.length]! : null;
  const friend = swing ?? (over ? 'ARMS_RAISED' : state.friend);
  const child = swing ?? (over ? 'ARMS_RAISED' : state.child);
  return (
    <main className="tela piano espelho" data-fase={phase} data-parte={state.part} data-passo={state.step} data-coelhinha={friend ?? ''} data-crianca={child ?? ''} data-fim={over}>
      <SceneryOf ids={['cenario.clareira']} current="cenario.clareira" />
      {line && !asking && <p className="fala legenda" aria-live="polite">{lineText(line)}</p>}
      <div className="quem-espelha" data-gesto={friend ?? ''}>
        <img src={assetUrl('personagem.coelhinha.espelho') ?? undefined} alt="" data-visivel={!friend} />
        {GESTURES.map((g) => <img key={g} src={assetUrl(FRIEND[g]) ?? undefined} alt="" data-qual={g} data-visivel={g === friend} />)}
      </div>
      <button type="button" className="menina-do-espelho" data-gesto={camera ? '' : child ?? ''} data-convida={inventing} autoFocus aria-label={inventing ? 'Abrir os braços' : 'Fazer igual'}
        onClick={() => { if (playing) apply(game.current!.press()); }}>
        {camera && !over ? (
          <svg viewBox="-0.578 -1.28 1.156 1.3" role="img" aria-label="Você no espelho"><LiveChild session={session} hold={state.child} dance={dancing} /></svg>
        ) : (
          <>
            <img src={assetUrl('crianca.parada') ?? undefined} alt="" data-visivel={!child} />
            {GESTURES.map((g) => <img key={g} src={assetUrl(`crianca.${g}`) ?? undefined} alt="" data-visivel={g === child} />)}
          </>
        )}
      </button>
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
