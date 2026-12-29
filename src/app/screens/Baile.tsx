import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import raw from '../../../content/activities/baile.json';
import dance from '../../../content/activities/danca.json';
import lengths from '../../../content/dialogue/duracoes.json';
import { lineText, narrator, type LineId } from '../../audio/narrator';
import { assetUrl, PlaceholderTag, SceneryOf, sceneStyle } from '../../components/AssetSlot';
import { BodyCanvas } from '../../components/BodyCanvas';
import { Fireflies } from '../../components/Fireflies';
import { LiveChild } from '../../components/Stage';
import { BaileSession, type BaileCue, type BailePlan } from '../../engine/baileSession';
import type { MotionType } from '../../motion/types';
import { ArtButton, Button, Overlay, useSession, type ScreenProps } from './common';
import { Teacher } from './Dance';
import { PlayOverlays, usePause } from './play';

const PLAN = raw as unknown as BailePlan;
const MOVES = Object.fromEntries(Object.entries(dance.passos).map(([id, s]) => [id, s.movimentos as MotionType[]]));
/** Em quantos tempos da música cada passo vai e volta. */
const BEATS: Record<string, number> = { marcha: 2, pulinhos: 2, livre: 2 };
/** Se a música demorar a carregar, a dança começa assim mesmo. */
const SONG_WAIT = 5000;

type Props = ScreenProps & { seated: boolean; camera: boolean };

export function BaileSetup({ go, seated, setSeated, begin }: ScreenProps & { seated: boolean; setSeated: (v: boolean) => void; begin: (camera: boolean) => void }) {
  return (
    <main className="tela preparo" style={sceneStyle('cenario.clareira-musical')}>
      <section className="cartao preparo-piano">
        <h1>Baile do Bosque</h1>
        <ul className="lista-preparo">
          <li>Chão livre, firme e seco, longe da TV e dos móveis.</li>
          <li>São cinco músicas, uns cinco minutos. Ela copia a menina e, em cada música, tem um pedaço para dançar como quiser. Os pulinhos são só para quem quiser.</li>
          <li>Para passar de música, abra a pausa.</li>
        </ul>
        <label>Como dançar
          <select value={seated ? 'sentada' : 'de-pe'} onChange={(e) => setSeated(e.target.value === 'sentada')}>
            <option value="de-pe">De pé</option><option value="sentada">Sentada, só com os braços e o corpo</option>
          </select>
        </label>
        <div className="linha">
          <Button focus onClick={() => begin(true)}>Dançar com a câmera</Button>
          <Button kind="secundario" onClick={() => begin(false)}>Dançar sem câmera</Button>
          <Button kind="secundario" onClick={() => go('mapa')}>Voltar</Button>
        </div>
      </section>
    </main>
  );
}

export function Baile(props: Props) {
  const [round, setRound] = useState(0);
  const again = () => {
    if (props.camera) void props.session.start(props.settings);
    setRound(round + 1);
  };
  return <Round key={round} {...props} again={again} />;
}

function Round({ session, settings, go, change, tour, seated, camera, again }: Props & { again: () => void }) {
  const snap = useSession(session);
  const game = useRef<BaileSession | null>(null);
  game.current ??= new BaileSession(PLAN, MOVES, lengths, { seated });
  const [state, setState] = useState(() => game.current!.state);
  const [line, setLine] = useState<LineId | null>(null);
  const { paused, pause, resume } = usePause(session, settings, snap.phase, camera);
  const { phase, step, song, verse } = state;
  const over = phase === 'fim';
  const playing = !paused && !over && (!camera || snap.phase === 'jogando');
  const { batidaMs, id } = PLAN.musicas[song]!;
  /** Até quando esperar a música carregar. */
  const waiting = useRef(0);

  const apply = useCallback((cues: BaileCue[]) => {
    for (const c of cues) {
      if (c.tipo === 'gostou') narrator.celebrate();
      else if (c.tipo === 'silencio') narrator.stopSong();
      else if (c.tipo === 'fala') {
        setLine(c.fala as LineId);
        narrator.say(c.fala as LineId);
      } else {
        setLine(null);
        const until = performance.now() + SONG_WAIT;
        waiting.current = until;
        narrator.playSong(c.musica, c.deMs, () => { if (waiting.current === until) waiting.current = 0; });
      }
    }
    const next = game.current!.state;
    setState((s) => (JSON.stringify(s) === JSON.stringify(next) ? s : next));
  }, []);

  useEffect(() => session.onMotion((e) => game.current!.onMotion(e)), [session]);

  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    const t = setInterval(() => {
      const now = performance.now();
      // A falta da criança na imagem não para nada: dançar fora do quadro também vale.
      if (waiting.current <= now) apply(game.current!.tick(now - last));
      last = now;
    }, 50);
    return () => clearInterval(t);
  }, [playing, apply]);

  const stopped = useRef(false);
  useEffect(() => {
    if (over) return;
    if (!playing) {
      stopped.current = true;
      narrator.stopSong();
    } else if (stopped.current) {
      stopped.current = false;
      apply(game.current!.again());
    }
  }, [playing, over, apply]);

  useEffect(() => {
    narrator.prepareSong(over ? undefined : id);
  }, [id, over]);
  useEffect(() => () => {
    narrator.stopSong();
    narrator.prepareSong(undefined);
  }, []);

  const wanted = phase === 'cantada' ? MOVES[step]?.[0] ?? null : null;
  useEffect(() => {
    session.setAssist(settings.minAssist);
    session.expect(wanted);
    return () => session.expect(null);
  }, [session, settings.minAssist, wanted]);

  useEffect(() => {
    if (!over) return;
    if (camera && !tour) session.stop();
    if (tour) tour.onEnd();
    else narrator.say('mus.depois');
  }, [over, camera, session, tour]);

  const dancing = phase === 'cantada' || phase === 'livre';
  const cycle = (BEATS[step] ?? 4) * batidaMs;
  const caption = verse ?? (line && lineText(line));
  return (
    <main className="tela historia danca baile" data-fase={phase} data-musica={id} data-parte={state.part} data-passo={step} data-luzes={dancing ? state.lights : 1} data-viu={state.liked} data-aviso={paused || over}
      style={{ '--compasso': `${batidaMs * 2}ms` } as CSSProperties}>
      <SceneryOf ids={['cenario.clareira-musical']} current="cenario.clareira-musical" />
      <div className="luzes-do-baile"><Fireflies /><Fireflies /></div>
      <PlaceholderTag>Em teste</PlaceholderTag>
      <div className="teatro">
        {/* As duas lanternas pintadas no cenário. */}
        <i className="lanterna-do-baile" style={{ left: '26.1%', top: '16%' }} />
        <i className="lanterna-do-baile" style={{ left: '81%', top: '16%' }} />
        <div className="item crianca" style={{ left: '50%', bottom: '18%', height: '64%' }}>
          <button type="button" className="menina-do-baile" autoFocus aria-label="Dançar junto" onClick={() => { if (playing) game.current!.press(); }}>
            {camera ? (
              <svg viewBox="-0.578 -1.28 1.156 1.3" role="img" aria-label="Você no baile">
                <LiveChild session={session} hold={null} dance={dancing} halfBarMs={batidaMs} />
              </svg>
            ) : dancing ? <Teacher step={step} ms={cycle} /> : <img src={assetUrl('crianca.parada') ?? undefined} alt="" />}
          </button>
        </div>
      </div>
      {camera && phase === 'cantada' && <div className="demonstracao" role="img" aria-label="Demonstração do movimento"><Teacher step={step} ms={cycle} /></div>}
      {caption && !over && <p className="fala legenda" aria-live="polite">{caption}</p>}
      {camera && <BodyCanvas session={session} showVideo={settings.showVideo} className="espelho-pequeno" />}
      <div className="canto-direito"><ArtButton art="botao.pausar" label="Pausar" onClick={pause} /></div>
      {over && !tour && (
        <Overlay title={lineText('mus.depois')}>
          <div className="linha">
            <ArtButton art="botao.de-novo" label="Brincar de novo" showLabel focus onClick={again} />
            <ArtButton art="botao.casa" label="Voltar ao bosque" showLabel onClick={() => go('mapa')} />
          </div>
        </Overlay>
      )}
      <PlayOverlays session={session} settings={settings} go={go} change={change} link={null} tour={tour} camera={camera} paused={paused} lost={false}
        resume={resume} skip={() => game.current!.skip()} skipLabel="Próxima música" />
    </main>
  );
}
