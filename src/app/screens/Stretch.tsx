import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import data from '../../../content/activities/sossego.json';
import lengths from '../../../content/dialogue/duracoes.json';
import { lineText, narrator, type LineId } from '../../audio/narrator';
import { assetUrl, isPlaceholder, PlaceholderTag, SceneryOf, type AssetId } from '../../components/AssetSlot';
import { StorySession, type Friend } from '../../engine/calmSession';
import { ArtButton, Overlay, useSession, type ScreenProps } from './common';
import { PlayOverlays, usePause } from './play';

const PLAN = data.alongar;
const POSES = [...new Set(PLAN.passos.map((s) => s.gesto))] as AssetId[];
const FRIENDS: readonly { id: Friend; art: AssetId }[] = [
  { id: 'raposa', art: 'raposa.corpo.calma' },
  { id: 'ourico', art: 'personagem.ourico.tres-quartos' },
  { id: 'coelhinha', art: 'personagem.coelhinha.tres-quartos' },
  { id: 'ursinho', art: 'personagem.ursinho.tres-quartos' },
];

/** Alongamento dos amigos: gestos leves para acompanhar ou só olhar, sem câmera. */
export function Stretch(props: ScreenProps) {
  const [round, setRound] = useState(0);
  return <Round key={round} {...props} again={() => setRound(round + 1)} />;
}

function Round({ session, settings, go, change, tour, again }: ScreenProps & { again: () => void }) {
  const snap = useSession(session);
  const game = useRef<StorySession | null>(null);
  game.current ??= new StorySession(PLAN, lengths);
  const [{ over, step }, setState] = useState(() => game.current!.state);
  const { paused, pause, resume } = usePause(session, settings, snap.phase, false);
  const live = !paused && !over;
  useEffect(() => { if (over) tour?.onEnd(); }, [over, tour]);

  const apply = useCallback((lines: string[]) => {
    if (lines.length > 0) narrator.say(lines[0] as LineId);
    if (lines.length > 0 || game.current!.state.over) setState(game.current!.state);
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

  const now = PLAN.passos[step]!;
  const wanted = now.gesto as AssetId;
  // Sem a pose pintada, a menina espera parada.
  const pose: AssetId = isPlaceholder(wanted) ? 'crianca.parada' : wanted;
  return (
    <main className="tela piano sossego alongar" data-passo={step} data-gesto={wanted} data-fim={over}>
      <SceneryOf ids={['cenario.sossego']} current="cenario.sossego" />
      {!over && <p className="fala legenda" aria-live="polite">{lineText(now.fala as LineId).split(' ').map((w, i) => <Fragment key={i}><span>{w}</span>{' '}</Fragment>)}</p>}
      <div className="roda">
        {FRIENDS.map((f) => <img key={f.id} className="amigo-da-roda" data-quem={f.id} data-fala={!over && now.quem === f.id} src={assetUrl(f.art) ?? undefined} alt="" />)}
        <div className="menina-da-roda" data-pose={pose}>
          {POSES.map((p) => assetUrl(p) && <img key={p} src={assetUrl(p)!} alt="" data-visivel={p === pose} />)}
        </div>
      </div>
      <div className="canto-direito"><ArtButton art="botao.pausar" label="Pausar" focus onClick={pause} /></div>
      <PlaceholderTag>{POSES.some(isPlaceholder) ? 'Em teste, uma pose provisória' : 'Em teste'}</PlaceholderTag>
      {over && !tour && (
        <Overlay title="Que gostoso!">
          <div className="linha">
            <ArtButton art="botao.casa" label="Voltar ao bosque" showLabel focus onClick={() => go('mapa')} />
            <ArtButton art="botao.de-novo" label="Espreguiçar de novo" showLabel onClick={again} />
          </div>
        </Overlay>
      )}
      <PlayOverlays session={session} settings={settings} go={go} change={change} link={null} tour={tour} camera={false} paused={paused} lost={false}
        resume={resume} skip={() => { game.current!.end(); setState(game.current!.state); }} skipLabel="Terminar o alongamento" />
    </main>
  );
}
