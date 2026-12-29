import { useCallback, useEffect, useRef, useState } from 'react';
import data from '../../../content/activities/orquestra.json';
import lengths from '../../../content/dialogue/duracoes.json';
import { lineText, narrator, type LineId } from '../../audio/narrator';
import { assetUrl, isPlaceholder, PlaceholderTag, SceneryOf, type AssetId } from '../../components/AssetSlot';
import { BodyCanvas } from '../../components/BodyCanvas';
import { FloorChild } from '../../components/FloorChild';
import { Dancer } from '../../components/Guide';
import { mix, OrchestraSession, type Instrument, type OrchestraLine, type Together } from '../../engine/orchestraSession';
import { ArtButton, Button, Overlay, useSession, type ScreenProps } from './common';
import { PlayOverlays, usePause } from './play';

const NAMES: Record<Instrument, string> = { xilofone: 'Xilofone', tambor: 'Tambor', flauta: 'Flauta', violao: 'Violão' };
const stoneArt = (i: Instrument): AssetId => `tecla.${i}`;

/** O instrumento na pedra. Sem a pedra pintada, um recorte redondo da própria clareira. */
function Stone({ instrument, crop }: { instrument: Instrument; crop: number[] }) {
  const url = assetUrl(stoneArt(instrument));
  if (url) return <img src={url} alt="" />;
  const [x, y, side] = crop as [number, number, number];
  return (
    <span className="medalhao">
      <img src={assetUrl('cenario.clareira-musical') ?? undefined} alt="" style={{ width: `${(1672 / side) * 100}%`, left: `${(-x / side) * 100}%`, top: `${(-y / side) * 100}%` }} />
    </span>
  );
}

type Props = ScreenProps & { camera: boolean; together: Together };

export function Orchestra(props: Props) {
  const [turn, setTurn] = useState(0);
  const again = () => {
    if (props.camera) void props.session.start(props.settings);
    setTurn(turn + 1);
  };
  return <Round key={turn} {...props} again={again} />;
}

function Round({ session, settings, go, change, tour, camera, together, again }: Props & { again: () => void }) {
  const snap = useSession(session);
  const count = settings.pianoKeys;
  const layers = data.camadas.slice(0, count);
  const game = useRef<OrchestraSession | null>(null);
  game.current ??= new OrchestraSession(layers.map((l) => l.instrumento as Instrument), together, data.tempos, lengths, camera);
  const [state, setState] = useState(() => game.current!.state);
  const [line, setLine] = useState<LineId | null>(null);
  /** Quantas vezes cada pedra foi pisada: recomeça o brilho. */
  const [hits, setHits] = useState<number[]>(() => layers.map(() => 0));
  const { paused, pause, resume } = usePause(session, settings, snap.phase, camera);
  const { over } = state;
  const playing = !paused && !over && (!camera || snap.phase === 'jogando');
  const tracking = !camera || snap.tracking === 'ok';

  const apply = useCallback((lines: OrchestraLine[]) => {
    for (const l of lines) {
      setLine(l);
      narrator.say(l);
    }
    const now = game.current!.state;
    setState((s) => (s.over === now.over && s.playing === now.playing ? s : now));
  }, []);

  const live = useRef(playing);
  live.current = playing;
  const call = useCallback((stone: number) => {
    if (!live.current) return;
    // O som responde na hora, mesmo que a camada entre no meio da frase. Quem já toca só brilha.
    if (!game.current!.state.playing.includes(stone)) narrator.note(data.camadas[stone]!.nota);
    setHits((h) => h.map((n, i) => (i === stone ? n + 1 : n)));
    apply(game.current!.call(stone));
  }, [apply]);
  const hush = useCallback(() => { if (live.current) apply(game.current!.hush()); }, [apply]);

  // As camadas andam sempre juntas; o que muda é quem se ouve. Na pausa, ninguém.
  useEffect(() => {
    narrator.openOrchestra(data.camadas.map((l) => l.instrumento as Instrument));
    return () => narrator.closeOrchestra();
  }, []);
  const heard = playing && tracking;
  useEffect(() => narrator.mixOrchestra(mix(heard ? state.playing : [], data.camadas.length)), [heard, state.playing]);

  useEffect(() => {
    if (!camera) return;
    session.setZones(count);
    session.expect(null);
    session.setAssist(settings.minAssist);
    const offZone = session.onZone(call);
    const offMotion = session.onMotion((e) => { if (e.type === 'BODY_CROUCHED' && e.phase === 'start') hush(); });
    return () => {
      offZone();
      offMotion();
      session.setZones(0);
    };
  }, [session, camera, count, settings.minAssist, call, hush]);

  // Fim da brincadeira: a câmera apaga e o amigo pergunta se quer mais.
  const [asking, setAsking] = useState(false);
  useEffect(() => {
    if (!over) return;
    if (camera && !tour) session.stop();
    const t = setTimeout(() => {
      if (tour) return tour.onEnd();
      setAsking(true);
      narrator.say('mus.depois');
    }, lengths['mus.orq.fim'] + 500);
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

  // Teclado: 1 a 4 chamam direto. Setas e OK passeiam pelas pedras e pelo Silêncio. Com a câmera, os números são do simulador.
  useEffect(() => {
    if (camera) return;
    const down = (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (!e.repeat && n >= 1 && n <= count && !document.querySelector('[role="dialog"]')) call(n - 1);
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, [camera, count, call]);

  return (
    <main className="tela piano orquestra" data-corpo={camera} data-tocando={state.playing.join(',')} data-fim={over}>
      <SceneryOf ids={['cenario.clareira-musical']} current="cenario.clareira-musical" />
      {line && !asking && <p className="fala legenda" aria-live="polite">{lineText(line)}</p>}
      <div className="musicos" aria-hidden="true">
        {layers.map((l, i) => (
          <div key={l.amigo} className="musico" data-toca={state.playing.includes(i)}>
            {state.playing.includes(i) || over ? <Dancer id={l.amigo} /> : <img src={assetUrl(l.parado as AssetId) ?? undefined} alt="" />}
          </div>
        ))}
      </div>
      <div className="teclas">
        {layers.map((l, i) => (
          <button key={l.instrumento} type="button" className="tecla" data-arte data-tocando={state.playing.includes(i)} aria-label={NAMES[l.instrumento as Instrument]} aria-pressed={state.playing.includes(i)} autoFocus={i === 0} onClick={() => call(i)}>
            <span className="simbolo"><Stone instrument={l.instrumento as Instrument} crop={l.recorte} /></span>
            {hits[i]! > 0 && <span key={hits[i]} className="brilho" />}
          </button>
        ))}
        {camera && !over && <FloorChild session={session} count={count} />}
      </div>
      {camera && <BodyCanvas session={session} showVideo={settings.showVideo} className="espelho-pequeno" />}
      <div className="canto-direito">
        <Button kind="secundario" onClick={hush}>Silêncio</Button>
        <ArtButton art="botao.pausar" label="Pausar" onClick={pause} />
      </div>
      <PlaceholderTag>{isPlaceholder('tecla.tambor') ? 'Em teste, pedras provisórias' : 'Em teste'}</PlaceholderTag>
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
