import { Fragment, useEffect, useRef, useState } from 'react';
import data from '../../../content/activities/sossego.json';
import lengths from '../../../content/dialogue/duracoes.json';
import { lineText, narrator, type LineId } from '../../audio/narrator';
import { assetUrl, PlaceholderTag, SceneryOf } from '../../components/AssetSlot';
import { Fireflies } from '../../components/Fireflies';
import { StorySession } from '../../engine/calmSession';
import { ArtButton, Overlay, useSession, type ScreenProps } from './common';
import { PlayOverlays, usePause } from './play';

const PLAN = data.luzes;
const STEPS: readonly { fala?: string; acende?: string; vagalumes?: boolean }[] = PLAN.passos;

/** Luzes do fim de tarde: cena curta de despedida, para olhar. Sem câmera. */
export function DuskLights(props: ScreenProps) {
  const [round, setRound] = useState(0);
  return <Round key={round} {...props} again={() => setRound(round + 1)} />;
}

function Round({ session, settings, go, change, tour, again }: ScreenProps & { again: () => void }) {
  const snap = useSession(session);
  const game = useRef<StorySession | null>(null);
  game.current ??= new StorySession({ respiroMs: PLAN.respiroMs, passos: STEPS }, lengths);
  const [{ over, step }, setState] = useState(() => game.current!.state);
  const [early, setEarly] = useState<readonly string[]>([]);
  const { paused, pause, resume } = usePause(session, settings, snap.phase, false);
  const live = !paused && !over;
  useEffect(() => { if (over) tour?.onEnd(); }, [over, tour]);

  useEffect(() => {
    if (!live) return;
    let last = performance.now();
    const t = setInterval(() => {
      const now = performance.now();
      for (const l of game.current!.tick(Math.min(500, now - last))) narrator.say(l as LineId);
      last = now;
      const next = game.current!.state;
      setState((s) => (s.over === next.over && s.step === next.step ? s : next));
    }, 50);
    return () => clearInterval(t);
  }, [live]);

  const told = over ? STEPS : STEPS.slice(0, step + 1);
  const lit = [...new Set([...told.flatMap((s) => (s.acende ? [s.acende] : [])), ...early])];
  const fireflies = told.some((s) => s.vagalumes);
  useEffect(() => {
    narrator.setBirds(!fireflies);
    return () => narrator.setBirds(true);
  }, [fireflies]);

  const line = over ? undefined : STEPS[step]?.fala;
  return (
    <main className="tela piano sossego luzes" data-passo={step} data-acesas={lit.length} data-vagalumes={fireflies} data-fim={over}>
      <SceneryOf ids={['cenario.clareira-tarde']} current="cenario.clareira-tarde" />
      <img className="anoitecer" src={assetUrl('cenario.clareira-noite') ?? undefined} alt="" style={{ opacity: over ? 1 : Math.min(1, step / (STEPS.length - 3)) }} />
      {fireflies && <Fireflies />}
      <img className="raposa-da-tarde" src={assetUrl('raposa.corpo.calma') ?? undefined} alt="" />
      {PLAN.lanternas.map((l, i) => (
        <button key={l.id} type="button" className="lanterna-da-noite" autoFocus={i === 0} style={{ left: `${l.x}%`, top: `${l.y}%` }}
          aria-label={`Acender a lanterna ${i + 1}`} aria-pressed={lit.includes(l.id)} onClick={() => live && setEarly([...early, l.id])}>
          <img src={assetUrl('objeto.lanterna-apagada') ?? undefined} alt="" />
          <img src={assetUrl('objeto.lanterna-acesa') ?? undefined} alt="" className="acesa" />
        </button>
      ))}
      {line && <p className="fala legenda" aria-live="polite">{lineText(line as LineId).split(' ').map((w, i) => <Fragment key={i}><span>{w}</span>{' '}</Fragment>)}</p>}
      <div className="canto-direito"><ArtButton art="botao.pausar" label="Pausar" onClick={pause} /></div>
      <PlaceholderTag>Em teste</PlaceholderTag>
      {over && !tour && (
        <Overlay title="Até logo!">
          <div className="linha">
            <ArtButton art="botao.casa" label="Voltar ao bosque" showLabel focus onClick={() => go('mapa')} />
            <ArtButton art="botao.de-novo" label="Ver de novo" showLabel onClick={again} />
          </div>
        </Overlay>
      )}
      <PlayOverlays session={session} settings={settings} go={go} change={change} link={null} tour={tour} camera={false} paused={paused} lost={false}
        resume={resume} skip={() => { game.current!.end(); setState(game.current!.state); }} skipLabel="Terminar" />
    </main>
  );
}
