import { useCallback, useEffect, useRef, useState } from 'react';
import data from '../../../content/activities/eco.json';
import lengths from '../../../content/dialogue/duracoes.json';
import { lineText, narrator, type LineId } from '../../audio/narrator';
import { assetUrl, PlaceholderTag, SceneryOf, type AssetId } from '../../components/AssetSlot';
import { BodyCanvas } from '../../components/BodyCanvas';
import { EcoSession, type EcoCue } from '../../engine/ecoSession';
import { ArtButton, Overlay, useSession, type ScreenProps } from './common';
import { PlayOverlays, usePause } from './play';

type Props = ScreenProps & { camera: boolean };

export function Eco(props: Props) {
  const [turn, setTurn] = useState(0);
  const again = () => {
    if (props.camera) void props.session.start(props.settings);
    setTurn(turn + 1);
  };
  return <Round key={turn} {...props} again={again} />;
}

function Round({ session, settings, go, change, tour, camera, again }: Props & { again: () => void }) {
  const snap = useSession(session);
  const game = useRef<EcoSession | null>(null);
  game.current ??= new EcoSession(data.rodadas, data.tempos, lengths, camera);
  const [state, setState] = useState(() => game.current!.state);
  const [line, setLine] = useState<LineId | null>(null);
  /** A última nota: muda a cada batida e recomeça o brilho. */
  const [hit, setHit] = useState({ n: 0, quem: '' });
  const { paused, pause, resume } = usePause(session, settings, snap.phase, camera);
  const over = state.phase === 'fim';
  const playing = !paused && !over && (!camera || snap.phase === 'jogando');
  const tracking = !camera || snap.tracking === 'ok';

  const apply = useCallback((cues: EcoCue[]) => {
    const now = game.current!.state;
    for (const c of cues) {
      if (c.tipo === 'fala') {
        setLine(c.fala);
        narrator.say(c.fala);
        continue;
      }
      narrator.note(data.rodadas[now.round]!.nota);
      setHit((h) => ({ n: h.n + 1, quem: c.quem }));
    }
    setState((s) => (s.phase === now.phase && s.round === now.round && s.friend === now.friend && s.child === now.child ? s : now));
  }, []);

  const live = useRef(playing);
  live.current = playing;
  const tap = useCallback(() => { if (live.current) apply(game.current!.tap()); }, [apply]);

  // Vale pisar ou pular em qualquer lugar, ou levantar uma das mãos.
  useEffect(() => {
    if (!camera) return;
    session.setZones(0);
    session.expect(null);
    return session.onBeat(tap);
  }, [session, camera, tap]);

  // Fim da brincadeira: a câmera apaga e o amigo pergunta se quer mais.
  const [asking, setAsking] = useState(false);
  useEffect(() => {
    if (!over) return;
    if (camera && !tour) session.stop();
    const t = setTimeout(() => {
      if (tour) return tour.onEnd();
      setAsking(true);
      narrator.say('mus.depois');
    }, lengths['mus.eco.fim'] + 500);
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

  // Depois de uma pausa ou de reencontrar a criança, o amigo toca de novo.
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

  const { phase } = state;
  const friend: AssetId = phase === 'tocando' ? 'personagem.ourico.tocando' : phase === 'respondendo' || over ? 'personagem.ourico.comemorando' : 'personagem.ourico.tres-quartos';
  const beats = (quem: 'amigo' | 'crianca', n: number, art: AssetId) => (
    <div className="batidas" data-quem={quem} aria-hidden="true">{Array.from({ length: Math.min(n, 6) }, (_, i) => <img key={i} src={assetUrl(art) ?? undefined} alt="" />)}</div>
  );
  return (
    <main className="tela piano eco" data-fase={phase} data-rodada={state.round} data-amigo={state.friend} data-crianca={state.child} data-notas={hit.n}>
      <SceneryOf ids={['cenario.clareira-musical']} current="cenario.clareira-musical" />
      {line && !asking && <p className="fala legenda" aria-live="polite">{lineText(line)}</p>}
      {beats('amigo', state.friend, 'tecla.folha')}
      <div className="amigo">
        <img key={phase === 'tocando' ? state.friend : 'parado'} data-toca={phase === 'tocando'} src={assetUrl(friend) ?? undefined} alt="" />
      </div>
      {beats('crianca', state.child, 'tecla.flor')}
      <div className="teclas">
        <button type="button" className="tecla folha" data-convida={phase === 'escutando'} data-arte aria-label="Tocar" autoFocus
          onKeyDown={(e) => { if (e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault(); }}
          onClick={(e) => { if (e.detail === 0) tap(); }} onPointerDown={tap}>
          <span className="simbolo"><img src={assetUrl('tecla.folha') ?? undefined} alt="" /></span>
          {hit.n > 0 && <span key={hit.n} className="brilho" data-quem={hit.quem} />}
        </button>
      </div>
      {camera && <BodyCanvas session={session} showVideo={settings.showVideo} className="espelho-pequeno" />}
      <div className="canto-direito">
        <ArtButton art="botao.de-novo" label="Ouvir de novo" onClick={() => { if (live.current) apply(game.current!.hear()); }} />
        <ArtButton art="botao.pausar" label="Pausar" onClick={pause} />
      </div>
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
        resume={resume} skip={() => apply(game.current!.skip())} skipLabel="Pular esta batida" />
    </main>
  );
}
