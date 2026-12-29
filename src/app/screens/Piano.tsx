import { useCallback, useEffect, useRef, useState } from 'react';
import songs from '../../../content/activities/musicas.json';
import piano from '../../../content/activities/piano.json';
import lengths from '../../../content/dialogue/duracoes.json';
import { lineText, narrator, type LineId } from '../../audio/narrator';
import { assetUrl, isPlaceholder, PlaceholderTag, SceneryOf, type AssetId } from '../../components/AssetSlot';
import { BodyCanvas } from '../../components/BodyCanvas';
import { FloorChild } from '../../components/FloorChild';
import { Fireflies } from '../../components/Fireflies';
import { Garden } from '../../components/Garden';
import { PianoSession, type PianoCue, type PianoMode } from '../../engine/pianoSession';
import { readSong, SongSession } from '../../engine/songSession';
import { ArtButton, Overlay, useSession, type ScreenProps } from './common';
import { PlayOverlays, usePause, useTourStep } from './play';

/** Formas simples: a folhinha que cai e o que aparece se faltar a pedra pintada (`tecla.*` no manifesto). */
const SHAPES: Record<string, string> = {
  folha: 'M50 8C86 22 90 62 50 92 10 62 14 22 50 8ZM50 30V78',
  flor: 'M50 50m-13 0a13 13 0 1 0 26 0a13 13 0 1 0-26 0M50 37a15 15 0 1 1 11 6a15 15 0 1 1 1 14a15 15 0 1 1-12 6a15 15 0 1 1-12-6a15 15 0 1 1 1-14a15 15 0 1 1 11-6',
  gota: 'M50 8C70 36 82 50 82 64A32 30 0 0 1 18 64C18 50 30 36 50 8Z',
  sol: 'M50 28a22 22 0 1 0 .1 0M50 6V16M50 84V94M6 50H16M84 50H94M19 19l7 7M74 74l7 7M81 19l-7 7M26 74l-7 7',
};

const stone = (name: string) => assetUrl(`tecla.${name}` as AssetId);
const Shape = ({ name }: { name: string }) => <svg viewBox="0 0 100 100" aria-hidden="true"><path d={SHAPES[name]} /></svg>;
function Symbol({ name }: { name: string }) {
  const url = stone(name);
  return url ? <img src={url} alt="" /> : <Shape name={name} />;
}

export const SONGS = songs.musicas;
/** `null` são os trechinhos: o amigo mostra, a criança repete. */
export type SongId = string | null;

type Props = ScreenProps & { mode: PianoMode; camera: boolean; song: SongId };

export function Piano(props: Props) {
  const [round, setRound] = useState(0);
  const [song, setSong] = useState(props.mode === 'guiado' ? props.song : null);
  const again = (next = song) => {
    setSong(next);
    if (props.camera) void props.session.start(props.settings);
    setRound(round + 1);
  };
  return <Round key={round} {...props} song={song} again={again} />;
}

function Round({ session, settings, go, change, tour, mode, camera, song: id, again }: Props & { again: (next?: SongId) => void }) {
  const snap = useSession(session);
  const count = settings.pianoKeys;
  const notes = piano.notas[count];
  const song = SONGS.find((s) => s.id === id);
  const next = song && SONGS[(SONGS.indexOf(song) + 1) % SONGS.length]!;
  const game = useRef<PianoSession | SongSession | null>(null);
  game.current ??= song ? new SongSession(readSong(song.trechos, count), song.batidaMs, songs.tempos, lengths) : new PianoSession(mode, piano.frases[count], piano.tempos, lengths);
  const [state, setState] = useState(() => game.current!.state);
  const [line, setLine] = useState<LineId | null>(null);
  /** Quantas vezes cada tecla tocou: muda a cada nota e recomeça o brilho. */
  const [hits, setHits] = useState<{ n: number; quem: string }[]>(() => notes.map(() => ({ n: 0, quem: '' })));
  /** As pedras tocadas pela criança, em ordem: é o desenho do jardim. */
  const [presses, setPresses] = useState<number[]>([]);
  const garden = mode === 'jardim';
  const [showing, setShowing] = useState<number | null>(null);
  const { paused, pause, resume } = usePause(session, settings, snap.phase, camera);
  useTourStep(tour, state.phrase, state.step);
  const over = state.phase === 'fim';
  const playing = !paused && !over && (!camera || snap.phase === 'jogando');
  const tracking = !camera || snap.tracking === 'ok';

  const apply = useCallback((cues: PianoCue[]) => {
    for (const c of cues) {
      if (c.tipo === 'fala') {
        setLine(c.fala);
        narrator.say(c.fala);
        if (c.fala === 'mus.guiado.repetir' || c.fala === 'mus.musica.repetir') setHits((h) => h.map((x, i) => (i === game.current!.state.target ? { n: x.n + 1, quem: 'amigo' } : x)));
        continue;
      }
      narrator.note(c.hz ?? notes[c.tecla]!);
      setHits((h) => h.map((x, i) => (i === c.tecla ? { n: x.n + 1, quem: c.quem } : x)));
      if (c.quem === 'amigo') setShowing(c.tecla);
      else setPresses((p) => [...p, c.tecla]);
    }
    const now = game.current!.state;
    if (now.phase !== 'mostrando') setShowing(null);
    setState(now);
  }, [notes]);

  const live = useRef(playing);
  live.current = playing;
  const press = useCallback((key: number) => { if (live.current) apply(game.current!.press(key)); }, [apply]);

  useEffect(() => {
    if (!camera) return;
    session.setZones(count);
    const off = session.onZone(press);
    return () => {
      off();
      session.setZones(0);
    };
  }, [session, camera, count, press]);

  // Fim da brincadeira: a câmera apaga e o amigo pergunta se quer mais.
  const [asking, setAsking] = useState(false);
  useEffect(() => {
    if (!over) return;
    if (camera && !tour) session.stop();
    const t = setTimeout(() => {
      if (tour) return tour.onEnd();
      setAsking(true);
      narrator.say('mus.depois');
    }, lengths[garden ? 'mus.jardim.fim' : 'mus.fim'] + 500);
    return () => clearTimeout(t);
  }, [over, camera, session, garden, tour]);

  useEffect(() => {
    if (!playing || !tracking) return;
    let last = performance.now();
    const t = setInterval(() => {
      const now = performance.now();
      const cues = game.current!.tick(Math.min(500, now - last));
      last = now;
      if (cues.length > 0 || game.current!.state.phase !== state.phase) apply(cues);
    }, 50);
    return () => clearInterval(t);
  }, [playing, tracking, apply, state.phase]);

  // Depois de uma pausa ou de reencontrar a criança, mostra de novo.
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

  // Controle remoto e teclado: cada seta para o lado já toca a tecla vizinha, OK repete, para cima vai à pausa.
  const keys = useRef<(HTMLButtonElement | null)[]>([]);
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (document.querySelector('[role="dialog"]')) return;
      const at = keys.current.indexOf(document.activeElement as HTMLButtonElement);
      const side = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      const number = camera ? 0 : Number(e.key);
      let to: number;
      if (side) to = at < 0 ? (side > 0 ? count - 1 : 0) : Math.min(count - 1, Math.max(0, at + side));
      else if (e.key === 'ArrowDown') to = at < 0 ? 0 : at;
      else if (number >= 1 && number <= count) to = number - 1;
      else return;
      e.preventDefault();
      keys.current[to]?.focus();
      if (!e.repeat && e.key !== 'ArrowDown') press(to);
    };
    window.addEventListener('keydown', down, true);
    return () => window.removeEventListener('keydown', down, true);
  }, [camera, count, press]);

  const spot = showing ?? state.target;
  const friend: AssetId = garden ? (state.notes === 0 || over ? 'personagem.coelhinha.oferecendo' : state.notes % 2 ? 'personagem.coelhinha.danca.1' : 'personagem.coelhinha.danca.2')
    : showing !== null ? 'personagem.ourico.tocando' : over ? 'personagem.ourico.comemorando' : 'personagem.ourico.tres-quartos';
  return (
    <main className="tela piano" data-corpo={camera} data-modo={mode} data-fase={state.phase} data-alvo={state.target ?? ''} data-notas={state.notes} data-frase={state.phrase} data-musica={id ?? ''} data-passo={state.step}>
      <SceneryOf ids={['cenario.clareira-musical']} current="cenario.clareira-musical" />
      {line && !asking && <p className="fala legenda" aria-live="polite">{lineText(line)}</p>}
      {song && state.phase === 'mostrando' && <Fireflies />}
      {garden && state.notes >= piano.tempos.visitaNotas * 2 && <Fireflies />}
      {garden && <img className="passarinho" data-pousado={state.notes >= piano.tempos.visitaNotas} src={assetUrl('objeto.ARMS_RAISED') ?? undefined} alt="" />}
      {garden && <Garden presses={presses} stones={count} />}
      <div className="amigo" style={{ left: `${spot === null ? 50 : ((spot + 0.5) / count) * 100}%`, ...(camera && spot !== null && { marginLeft: `${-26 / count}vw` }) }}>
        <img key={showing ?? 'parado'} data-toca={showing !== null} src={assetUrl(friend) ?? undefined} alt="" />
      </div>
      <div className="teclas">
        {hits.map((h, i) => (
          <button key={i} type="button" ref={(el) => { keys.current[i] = el; }} className={`tecla ${piano.simbolos[i]}`} data-tecla={i} data-toques={h.n}
            data-convida={state.target === i} data-arte={!!stone(piano.simbolos[i]!)} aria-label={`Tecla ${i + 1}`} autoFocus={i === 0} onClick={(e) => { if (e.detail === 0) press(i); }} onPointerDown={() => press(i)}>
            <span className="simbolo"><Symbol name={piano.simbolos[i]!} /></span>
            {h.n > 0 && <span key={h.n} className="brilho" data-quem={h.quem} />}
            {state.target === i && <span key={`${state.phrase}-${state.step}`} className="folhinha"><Shape name="folha" /></span>}
          </button>
        ))}
        {camera && !over && <FloorChild session={session} count={count} />}
      </div>
      {camera && <BodyCanvas session={session} showVideo={settings.showVideo} className="espelho-pequeno" />}
      <div className="canto-direito"><ArtButton art="botao.pausar" label="Pausar" onClick={pause} /></div>
      <PlaceholderTag>{garden && isPlaceholder('flor.rosa') ? 'Em teste, flores provisórias' : 'Em teste'}</PlaceholderTag>
      {asking && (
        <Overlay title={lineText('mus.depois')}>
          <div className="linha">
            {next && <ArtButton art="botao.continuar" label={`Outra: ${next.nome}`} showLabel focus onClick={() => again(next.id)} />}
            <ArtButton art="botao.de-novo" label="Brincar de novo" showLabel focus={!next} onClick={() => again()} />
            <ArtButton art="botao.casa" label="Voltar ao bosque" showLabel onClick={() => go('mapa')} />
          </div>
        </Overlay>
      )}
      <PlayOverlays session={session} settings={settings} go={go} change={change} link={null} tour={tour} camera={camera} paused={paused} lost={playing && !tracking}
        resume={resume} skip={() => apply(game.current!.skip())} skipLabel={song ? 'Terminar a música' : mode === 'guiado' ? 'Pular esta musiquinha' : 'Terminar a brincadeira'} />
    </main>
  );
}
