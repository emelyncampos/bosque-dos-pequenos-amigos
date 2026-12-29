import { useCallback, useEffect, useRef, useState } from 'react';
import data from '../../../content/activities/maestro.json';
import orchestra from '../../../content/activities/orquestra.json';
import lengths from '../../../content/dialogue/duracoes.json';
import { lineText, narrator, type LineId } from '../../audio/narrator';
import { assetUrl, PlaceholderTag, SceneryOf, type AssetId } from '../../components/AssetSlot';
import { BodyCanvas } from '../../components/BodyCanvas';
import { Dancer } from '../../components/Guide';
import { MaestroSession, type MaestroLine } from '../../engine/maestroSession';
import { mix, type Instrument } from '../../engine/orchestraSession';
import { ArtButton, Button, Overlay, useSession, type ScreenProps } from './common';
import { PlayOverlays, usePause } from './play';

const FRIENDS = orchestra.camadas;
const LEVEL = { silencio: 0, suave: data.suave, cheio: 1 };

type Props = ScreenProps & { camera: boolean };

export function Maestro(props: Props) {
  const [turn, setTurn] = useState(0);
  const again = () => {
    if (props.camera) void props.session.start(props.settings);
    setTurn(turn + 1);
  };
  return <Round key={turn} {...props} again={again} />;
}

function Round({ session, settings, go, change, tour, camera, again }: Props & { again: () => void }) {
  const snap = useSession(session);
  const game = useRef<MaestroSession | null>(null);
  game.current ??= new MaestroSession(FRIENDS.length, data.tempos, lengths);
  const [state, setState] = useState(() => game.current!.state);
  const [line, setLine] = useState<LineId | null>(null);
  const { paused, pause, resume } = usePause(session, settings, snap.phase, camera);
  const { over, volume } = state;
  const playing = !paused && !over && (!camera || snap.phase === 'jogando');
  const tracking = !camera || snap.tracking === 'ok';

  const apply = useCallback((lines: MaestroLine[]) => {
    for (const l of lines) {
      setLine(l);
      narrator.say(l);
    }
    const now = game.current!.state;
    setState((s) => (s.over === now.over && s.volume === now.volume && s.playing === now.playing ? s : now));
  }, []);

  const live = useRef(playing);
  live.current = playing;
  const raise = useCallback((held: boolean) => {
    if (!live.current) return;
    const before = game.current!.state.playing.length;
    const lines = game.current!.raise(held);
    const { playing: friends } = game.current!.state;
    // Quem entra dá a sua nota na hora, para o gesto ter resposta imediata.
    if (friends.length > before) narrator.note(FRIENDS[friends.at(-1)!]!.nota);
    apply(lines);
  }, [apply]);
  const lower = useCallback(() => { if (live.current) apply(game.current!.lower()); }, [apply]);

  useEffect(() => {
    narrator.openOrchestra(FRIENDS.map((f) => f.instrumento as Instrument));
    return () => narrator.closeOrchestra();
  }, []);
  const heard = playing && tracking;
  useEffect(() => {
    const level = heard ? LEVEL[volume] : 0;
    // Sobe depressa, para a criança perceber que foi ela; desce devagar. A pausa cala logo.
    narrator.mixOrchestra(mix(state.playing, FRIENDS.length).map((m) => m * level), volume === 'cheio' || !heard ? 'depressa' : 'devagar');
  }, [heard, state.playing, volume]);

  useEffect(() => {
    if (!camera) return;
    session.setZones(0);
    session.expect('ARMS_RAISED');
    session.setAssist(settings.minAssist);
    const off = session.onMotion((e) => {
      if (e.type !== 'ARMS_RAISED') return;
      if (e.phase === 'start') raise(true);
      else lower();
    });
    return () => {
      off();
      session.expect(null);
    };
  }, [session, camera, settings.minAssist, raise, lower]);

  // Fim da brincadeira: a câmera apaga e o amigo pergunta se quer mais.
  const [asking, setAsking] = useState(false);
  useEffect(() => {
    if (!over) return;
    if (camera && !tour) session.stop();
    const t = setTimeout(() => {
      if (tour) return tour.onEnd();
      setAsking(true);
      narrator.say('mus.depois');
    }, lengths['mus.maestro.fim'] + 500);
    return () => clearTimeout(t);
  }, [over, camera, session, tour]);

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

  // No controle, cima e baixo são os braços. Os lados passeiam pelos botões.
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if ((e.key !== 'ArrowUp' && e.key !== 'ArrowDown') || document.querySelector('[role="dialog"]')) return;
      e.preventDefault();
      if (e.repeat) return;
      if (e.key === 'ArrowUp') raise(false);
      else lower();
    };
    window.addEventListener('keydown', down, true);
    return () => window.removeEventListener('keydown', down, true);
  }, [raise, lower]);

  return (
    <main className="tela piano maestro" data-volume={volume} data-tocando={state.playing.join(',')} data-fim={over}>
      <SceneryOf ids={['cenario.clareira-musical']} current="cenario.clareira-musical" />
      {line && !asking && <p className="fala legenda" aria-live="polite">{lineText(line)}</p>}
      <div className="musicos" aria-hidden="true">
        {FRIENDS.map((f, i) => (
          <div key={f.amigo} className="musico" data-toca={state.playing.includes(i)}>
            {state.playing.includes(i) || over ? <Dancer id={f.amigo} /> : <img src={assetUrl(f.parado as AssetId) ?? undefined} alt="" />}
          </div>
        ))}
      </div>
      <div className="regente" aria-hidden="true">
        <img src={assetUrl('crianca.parada') ?? undefined} alt="" />
        <img src={assetUrl('crianca.ARMS_RAISED') ?? undefined} alt="" />
      </div>
      <div className="comandos">
        <Button focus onClick={() => raise(false)}>Braços para cima</Button>
        <Button onClick={lower}>Braços para baixo</Button>
      </div>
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
