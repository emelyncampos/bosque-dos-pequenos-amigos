import { useEffect, useRef, useState } from 'react';
import raw from '../../../content/activities/passeio.json';
import lengths from '../../../content/dialogue/duracoes.json';
import { lineText, narrator, type LineId } from '../../audio/narrator';
import { assetUrl, PlaceholderTag, sceneStyle } from '../../components/AssetSlot';
import { BodyCanvas } from '../../components/BodyCanvas';
import type { GameSession } from '../../engine/gameSession';
import type { TourScene, TourWatch } from '../../engine/tourSession';
import type { Activity } from '../universe';
import { ActivityFace, ArtButton, Button, useSession, type ScreenProps } from './common';
import { PlayOverlays, usePause } from './play';

const TIMES = raw.tempos;
export const TOUR_TIMES = raw.tempos;
export const TOUR_LAPS = raw.voltas;

export function TourSetup({ go, lap, begin }: ScreenProps & { lap: number; begin: (camera: boolean, laps: number) => void }) {
  const [laps, setLaps] = useState(1);
  return (
    <main className="tela preparo" style={sceneStyle('cenario.caminho')}>
      <section className="cartao preparo-piano">
        <h1>Passeio do bosque</h1>
        <ul className="lista-preparo">
          <li>As brincadeiras seguem sozinhas, e cada volta termina com uma calma.</li>
          <li>Chão livre, firme e seco, sem tapete solto e sem móveis por perto.</li>
          <li>Fique em casa e por perto: o jogo não cuida dela.</li>
          <li>Você liga a câmera uma vez. Ela apaga sozinha nas partes de só ouvir, nas pausas e no fim.</li>
          <li>No controle, a seta para baixo passa para a próxima.</li>
        </ul>
        <div className="linha" role="group" aria-label="Quantas voltas">
          {[1, 2, 3].map((n) => (
            <button key={n} type="button" className={`botao ${laps === n ? 'principal' : 'secundario'}`} aria-pressed={laps === n} onClick={() => setLaps(n)}>{n === 1 ? '1 volta' : `${n} voltas`}</button>
          ))}
        </div>
        <p className="miudo">Hoje começa pela volta {lap + 1} de {TOUR_LAPS.length}.</p>
        <div className="linha">
          <Button focus onClick={() => begin(true, laps)}>Passear com o corpo</Button>
          <Button kind="secundario" onClick={() => begin(false, laps)}>Passear com o controle, sem câmera</Button>
          <Button kind="secundario" onClick={() => go('mapa')}>Voltar</Button>
        </div>
      </section>
    </main>
  );
}

type Props = ScreenProps & {
  scene: TourScene;
  hello: LineId;
  options: readonly Activity[];
  camera: boolean;
  /** Depois de Boa noite, amigos, o passeio acaba em silêncio. */
  quiet: boolean;
  start: (a: Activity) => void;
  onward: () => void;
};

export function Tour(props: Props) {
  return props.scene === 'entre' ? <Between {...props} /> : <Rest {...props} />;
}

/** Entre uma brincadeira e outra: a raposa anuncia, e a criança pode escolher entre duas. */
function Between({ session, settings, go, change, hello, options, camera, start }: Props) {
  const { phase } = useSession(session);
  const { paused, pause, resume } = usePause(session, settings, phase, camera);
  const ready = !camera || phase === 'jogando';
  const lines: LineId[] = [hello, ...options.map((a) => a.fala), ...(options.length > 1 ? ['passeio.escolha' as const] : [])];
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [at, setAt] = useState(0);
  const cards = useRef<(HTMLButtonElement | null)[]>([]);
  const waiting = step >= lines.length;

  // A câmera pode estar apagada depois de uma parte calma ou de uma pausa. Não precisa preparar de novo.
  useEffect(() => {
    if (camera && session.getSnapshot().phase === 'desligada') void session.start(settings);
    // Só ao chegar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const line = picked === null ? lines[Math.min(step, lines.length - 1)]! : options[picked]!.fala;
  useEffect(() => {
    if (paused) return;
    if (picked !== null) {
      narrator.say(options[picked]!.fala);
      const t = setTimeout(() => start(options[picked]!), lengths[options[picked]!.fala] + TIMES.respiroMs);
      return () => clearTimeout(t);
    }
    if (!waiting) {
      const now = lines[step]!;
      narrator.say(now);
      const t = setTimeout(() => setStep(step + 1), lengths[now] + TIMES.respiroMs);
      return () => clearTimeout(t);
    }
    if (!ready) return;
    const t = setTimeout(() => start(options[at]!), options.length > 1 ? TIMES.escolhaMs : 0);
    return () => clearTimeout(t);
    // As falas e as opções não mudam enquanto a tela está aberta.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paused, picked, step, waiting, ready, at]);

  // Inclinar leva à brincadeira daquele lado.
  const open = !paused && step > 0 && options.length > 1;
  useEffect(() => {
    if (!camera || !open) return;
    session.expect(null);
    session.setAssist(settings.minAssist);
    return session.onLean((side) => setPicked((p) => p ?? (side < 0 ? 0 : 1)));
  }, [camera, open, session, settings.minAssist]);

  return (
    <main className="tela mapa passeio" data-cena="entre" data-opcoes={options.length} data-escolhida={picked ?? ''} style={sceneStyle('cenario.caminho')}>
      <h1 className="fala">{lineText(line)}</h1>
      <div className="escolhas">
        {options.map((a, i) => (
          <button key={a.id} ref={(el) => { cards.current[i] = el; }} type="button" className="escolha" data-vai={picked === i} autoFocus={i === 0} onFocus={() => setAt(i)} onClick={() => setPicked((p) => p ?? i)}>
            <ActivityFace activity={a} /><span className="nome">{a.nome}</span>
          </button>
        ))}
      </div>
      <img className="raposa-do-passeio" src={assetUrl('raposa.corpo.falando') ?? undefined} alt="" />
      {camera && <BodyCanvas session={session} showVideo={settings.showVideo} className="espelho-pequeno" />}
      <div className="canto-direito"><ArtButton art="botao.pausar" label="Pausar" onClick={pause} /></div>
      <PlaceholderTag>Em teste</PlaceholderTag>
      {(paused || waiting) && (
        <PlayOverlays session={session} settings={settings} go={go} change={change} link={null} camera={camera} paused={paused} lost={false}
          resume={resume} skip={() => setPicked((p) => p ?? at)} skipLabel="Começar a brincadeira" />
      )}
    </main>
  );
}

/** Descanso entre as voltas e despedida. A câmera fica apagada. */
function Rest({ session, go, scene, quiet, onward }: Props) {
  const over = scene === 'fim';
  const line: LineId = over ? 'passeio.fim' : 'passeio.descanso';
  useEffect(() => {
    session.stop();
    if (!quiet) narrator.say(line);
  }, [session, line, quiet]);
  const next = useRef(onward);
  next.current = onward;
  useEffect(() => {
    if (over) return;
    const t = setTimeout(() => next.current(), TIMES.descansoMs);
    return () => clearTimeout(t);
  }, [over]);
  return (
    <main className="tela centro mapa passeio" data-cena={scene} style={sceneStyle('cenario.sossego')}>
      <h1 className="fala">{lineText(line)}</h1>
      <img className="raposa-do-descanso" src={assetUrl(over ? 'raposa.corpo.feliz' : 'raposa.descansando') ?? undefined} alt="" />
      <div className="linha">
        {!over && <ArtButton art="botao.continuar" label="Continuar o passeio" showLabel focus onClick={onward} />}
        <ArtButton art="botao.casa" label="Voltar ao bosque" showLabel focus={over} onClick={() => go('mapa')} />
      </div>
      <PlaceholderTag>Em teste</PlaceholderTag>
    </main>
  );
}

/**
 * Cuida do passeio enquanto se brinca: seta para baixo passa para a próxima, quem não está
 * participando é convidado para outra, e sem ninguém por muito tempo a câmera apaga.
 */
export function TourGuard({ session, watch, playing, next, leave }: { session: GameSession; watch: TourWatch; playing: Activity | null; next: (invited: boolean) => void; leave: () => void }) {
  const now = useRef({ playing, next, leave });
  now.current = { playing, next, leave };

  useEffect(() => {
    const moved = () => watch.moved();
    const offs = [
      session.onMotion((e) => { if (e.phase === 'start') moved(); }),
      session.onZone(moved), session.onBeat(moved), session.onLean(moved),
      // Um gesto pela metade também é participar.
      session.onFrame(({ body, progress }) => { if (body && Math.max(...Object.values(progress)) > 0.5) moved(); }),
    ];
    return () => offs.forEach((off) => off());
  }, [session, watch]);

  useEffect(() => {
    let last = performance.now();
    const t = setInterval(() => {
      const ms = Math.min(1000, performance.now() - last);
      last = performance.now();
      const { phase, tracking } = session.getSnapshot();
      const id = now.current.playing?.id ?? null;
      const what = watch.tick(ms, {
        playing: id,
        calm: id !== null && raw.semConvite.includes(id),
        paused: document.querySelector('[role="dialog"]') !== null,
        talking: narrator.talking,
        camera: phase !== 'jogando' ? 'desligada' : tracking === 'ok' ? 'vendo' : 'sem-ninguem',
      });
      if (what === 'fim') now.current.leave();
      if (what === 'outra') now.current.next(true);
    }, 500);
    return () => clearInterval(t);
  }, [session, watch]);

  // Antes de todos: no piano e na navegação, esta seta tem outro uso.
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key !== 'ArrowDown' || !now.current.playing || document.querySelector('[role="dialog"]')) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) now.current.next(false);
    };
    window.addEventListener('keydown', down, true);
    return () => window.removeEventListener('keydown', down, true);
  }, []);
  return null;
}
