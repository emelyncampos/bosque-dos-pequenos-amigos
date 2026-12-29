import { useCallback, useEffect, useRef, useState } from 'react';
import { lineText, narrator, type LineId } from '../../audio/narrator';
import { isPlaceholder, PlaceholderTag, Scenery } from '../../components/AssetSlot';
import { BodyCanvas } from '../../components/BodyCanvas';
import { GuideLine } from '../../components/Guide';
import { Stage } from '../../components/Stage';
import { PRACTICE_STEPS, PracticeSession, type Cue, type PoseMotion, type StepResult } from '../../engine/practiceSession';
import { motionConfig } from '../../motion/config';
import { ArtButton, useSession, type ScreenProps } from './common';
import { PlayOverlays, usePause } from './play';

const lineOf = (c: Cue): LineId => (c.kind === 'fim' || c.kind === 'seguir' ? c.kind : `${c.type as PoseMotion}.${c.kind}`);

/** Treino dos seis movimentos, sem história. Abre pelos ajustes do adulto. */
export function Movements({ session, settings, go, change, onFinish }: ScreenProps & { onFinish: (r: StepResult[]) => void }) {
  const snap = useSession(session);
  const practice = useRef<PracticeSession | null>(null);
  practice.current ??= new PracticeSession(motionConfig.practice);
  const [state, setState] = useState(() => practice.current!.state);
  const [line, setLine] = useState<LineId | null>(null);
  const { paused, pause, resume } = usePause(session, settings, snap.phase);
  const playing = snap.phase === 'jogando' && !paused;
  const tracking = snap.tracking === 'ok';

  const apply = useCallback((cues: Cue[]) => {
    if (cues.length === 0) return;
    const p = practice.current!;
    const now = p.state;
    for (const cue of cues) {
      setLine(lineOf(cue));
      narrator.say(lineOf(cue));
      if (cue.kind === 'celebrar') narrator.celebrate();
      if (cue.kind === 'convite') session.expect(cue.type);
    }
    session.setAssist(Math.max(now.phase === 'tentando' ? now.level : 0, settings.minAssist));
    setState(now);
    if (now.phase === 'fim') onFinish(now.results);
  }, [session, settings.minAssist, onFinish]);

  useEffect(() => session.onMotion((e) => apply(practice.current!.onMotion(e))), [session, apply]);

  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    const t = setInterval(() => {
      const now = performance.now();
      apply(practice.current!.tick(Math.min(500, now - last), tracking));
      last = now;
    }, 100);
    return () => clearInterval(t);
  }, [playing, tracking, apply]);

  // Fala quando perde e quando reencontra a criança.
  const wasLost = useRef(false);
  useEffect(() => {
    if (!playing) return;
    if (!tracking) {
      wasLost.current = true;
      narrator.say('perdida');
      const t = setInterval(() => narrator.say('perdida'), 12000);
      return () => clearInterval(t);
    }
    if (wasLost.current) {
      wasLost.current = false;
      narrator.say('voltou');
    }
  }, [playing, tracking]);

  if (!state.type) return null;
  const type = state.type as PoseMotion;
  return (
    <main className="tela movimentos" data-movimento={state.type} data-fase={state.phase} data-ajuda={state.level} data-aviso={paused || !playing || !tracking}>
      <Scenery type={state.type} />
      {(isPlaceholder(`crianca.${type}`) || isPlaceholder(`objeto.${type}`)) && <PlaceholderTag />}
      <ol className="passos" aria-label="Movimentos">
        {PRACTICE_STEPS.map((t, i) => <li key={t} data-estado={i < state.index ? 'feito' : i === state.index ? 'agora' : 'depois'} />)}
      </ol>
      <Stage session={session} type={type} done={state.phase === 'celebrando'} />
      <GuideLine line={line} text={line ? lineText(line) : ''} />
      <BodyCanvas session={session} showVideo={settings.showVideo} className="espelho-pequeno" />
      <div className="canto-direito"><ArtButton art="botao.pausar" label="Pausar" onClick={pause} /></div>

      <PlayOverlays session={session} settings={settings} go={go} change={change} link={null} paused={paused} lost={playing && !tracking}
        resume={resume} skip={() => apply(practice.current!.skip())} skipLabel="Pular este movimento" />
    </main>
  );
}
