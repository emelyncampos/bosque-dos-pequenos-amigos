import { useCallback, useEffect, useRef, useState } from 'react';
import data from '../../../content/activities/sossego.json';
import lengths from '../../../content/dialogue/duracoes.json';
import { lineText, narrator } from '../../audio/narrator';
import { assetUrl, isPlaceholder, PlaceholderTag, SceneryOf, type AssetId } from '../../components/AssetSlot';
import { SoundSession, type Nature, type SoundLine } from '../../engine/calmSession';
import { ArtButton, Overlay, useSession, type ScreenProps } from './common';
import { PlayOverlays, usePause } from './play';

const DROPS = Array.from({ length: 14 }, (_, i) => ({ x: (i * 37) % 100, late: (i * 0.53) % 2.6 }));
const LEAVES = Array.from({ length: 6 }, (_, i) => ({ x: 12 + (i * 29) % 60, late: i * 1.7 }));

/** Sons da natureza: sem câmera, só escolher e ouvir. */
export function NatureSounds(props: ScreenProps) {
  const [round, setRound] = useState(0);
  return <Round key={round} {...props} again={() => setRound(round + 1)} />;
}

function Round({ session, settings, go, change, tour, again }: ScreenProps & { again: () => void }) {
  const snap = useSession(session);
  const game = useRef<SoundSession | null>(null);
  game.current ??= new SoundSession(data.sons);
  const [{ over, playing }, setState] = useState(() => game.current!.state);
  const [line, setLine] = useState<SoundLine | null>(null);
  const { paused, pause, resume } = usePause(session, settings, snap.phase, false);
  const live = !paused && !over;

  const apply = useCallback((lines: SoundLine[]) => {
    for (const l of lines) {
      setLine(l);
      narrator.say(l);
    }
    const now = game.current!.state;
    setState((s) => (s.over === now.over && s.playing === now.playing ? s : now));
  }, []);

  useEffect(() => {
    if (!live) return;
    let last = performance.now();
    const t = setInterval(() => {
      const now = performance.now();
      apply(game.current!.tick(Math.min(500, now - last)));
      last = now;
    }, 50);
    return () => clearInterval(t);
  }, [live, apply]);

  // Só o som escolhido: os passarinhos de fundo e a música saem.
  useEffect(() => {
    narrator.setForest(false);
    narrator.setNature(live ? playing : null);
  }, [live, playing]);
  useEffect(() => () => narrator.setNature(null), []);

  const [asking, setAsking] = useState(false);
  useEffect(() => {
    if (!over) return;
    const t = setTimeout(() => {
      if (tour) return tour.onEnd();
      setAsking(true);
      narrator.say('mus.depois');
    }, lengths['sos.sons.fim'] + 1500);
    return () => clearTimeout(t);
  }, [over, tour]);

  const picture = (c: (typeof data.sons.escolhas)[number]) => {
    const painted = assetUrl(c.arte as AssetId);
    if (painted) return <img src={painted} alt="" />;
    const url = assetUrl(c.enquanto as AssetId) ?? undefined;
    return c.id === 'riacho' ? <span className="medalhao"><img src={url} alt="" /></span> : <img src={url} alt="" />;
  };
  return (
    <main className="tela piano sossego sons" data-som={playing ?? ''} data-fim={over}>
      <SceneryOf ids={['cenario.sossego', 'cenario.ponte']} current={playing === 'riacho' ? 'cenario.ponte' : 'cenario.sossego'} />
      {live && playing === 'chuva' && <div className="chuvinha" aria-hidden="true">{DROPS.map((d) => <i key={d.x} style={{ left: `${d.x}%`, animationDelay: `${-d.late}s` }} />)}</div>}
      {live && playing === 'vento' && (
        <div className="folhas-ao-vento" aria-hidden="true">
          {LEAVES.map((l) => <img key={l.late} src={assetUrl('objeto.folhinha') ?? undefined} alt="" style={{ top: `${l.x}%`, animationDelay: `${-l.late}s` }} />)}
        </div>
      )}
      <img className="passarinho" data-pousado={live && playing === 'passaros'} src={assetUrl('objeto.ARMS_RAISED') ?? undefined} alt="" />
      {line && !asking && <p className="fala legenda" aria-live="polite">{lineText(line)}</p>}
      <img className="raposa-descansa" src={assetUrl('raposa.descansando') ?? undefined} alt="" />
      <div className="sons-escolhas">
        {data.sons.escolhas.map((c, i) => (
          <button key={c.id} type="button" className="som" autoFocus={i === 0} aria-pressed={playing === c.id} onClick={() => { if (live) apply(game.current!.choose(c.id as Nature)); }}>
            <span className="figura">{picture(c)}</span><span className="nome">{c.nome}</span>
          </button>
        ))}
      </div>
      <div className="canto-direito"><ArtButton art="botao.pausar" label="Pausar" onClick={pause} /></div>
      <PlaceholderTag>{data.sons.escolhas.some((c) => isPlaceholder(c.arte as AssetId)) ? 'Em teste, figuras provisórias' : 'Em teste'}</PlaceholderTag>
      {asking && (
        <Overlay title={lineText('mus.depois')}>
          <div className="linha">
            <ArtButton art="botao.de-novo" label="Brincar de novo" showLabel focus onClick={again} />
            <ArtButton art="botao.casa" label="Voltar ao bosque" showLabel onClick={() => go('mapa')} />
          </div>
        </Overlay>
      )}
      <PlayOverlays session={session} settings={settings} go={go} change={change} link={null} tour={tour} camera={false} paused={paused} lost={false}
        resume={resume} skip={() => apply(game.current!.end())} skipLabel="Terminar a brincadeira" />
    </main>
  );
}
