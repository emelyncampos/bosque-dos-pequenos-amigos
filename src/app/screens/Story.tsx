import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import lengths from '../../../content/dialogue/duracoes.json';
import { lineText, narrator, type LineId } from '../../audio/narrator';
import { Fireflies } from '../../components/Fireflies';
import { assetUrl, isPlaceholder, PlaceholderTag, SceneryOf, type AssetId } from '../../components/AssetSlot';
import { BodyCanvas } from '../../components/BodyCanvas';
import { Dancer, WalkingFox } from '../../components/Guide';
import { Demo, LiveChild } from '../../components/Stage';
import type { StepResult } from '../../engine/practiceSession';
import { StorySession, type Beat, type StageItem, type StoryCue } from '../../engine/storySession';
import { motionConfig } from '../../motion/config';
import { EPISODES, type EpisodeId } from '../episodes';
import { ArtButton, useSession, type ScreenProps } from './common';
import { PlayOverlays, usePause } from './play';

/** Que desenho cada personagem usa agora. A raposa muda de expressão; os amigos, de pose. */
function artOf(id: string, item: StageItem, beat: Beat | null, cue: StoryCue | null): AssetId {
  if (item.arte) return item.arte as AssetId;
  const speaking = cue?.quem === id;
  if (id !== 'raposa') {
    const happy = speaking && (cue.tipo === 'celebrar' || beat?.humor === 'contente');
    return `personagem.${id}.${happy ? 'oferecendo' : 'tres-quartos'}` as AssetId;
  }
  if (cue?.tipo === 'celebrar') return 'raposa.corpo.rindo';
  if (!speaking) return 'raposa.corpo.atenta';
  if (cue.tipo === 'facilitar' || cue.tipo === 'seguir') return 'raposa.corpo.calma';
  return `raposa.corpo.${beat?.humor ?? 'falando'}` as AssetId;
}

const place = (i: StageItem): CSSProperties => ({ left: `${i.x}%`, bottom: `${i.y}%`, height: `${i.h}%` });

export function Story({ session, settings, go, change, tour, episode, onFinish }: ScreenProps & { episode: EpisodeId; onFinish: (r: StepResult[]) => void }) {
  const tale = EPISODES[episode];
  const scenery = tale.cenas.flatMap((c) => [c.cenario, ...c.passos.flatMap((b) => b.luz ?? [])]) as AssetId[];
  const snap = useSession(session);
  const story = useRef<StorySession | null>(null);
  story.current ??= new StorySession(tale, motionConfig.practice, lengths);
  const [state, setState] = useState(() => story.current!.state);
  const [cue, setCue] = useState<StoryCue | null>(null);
  const { paused, pause, resume } = usePause(session, settings, snap.phase);
  const playing = snap.phase === 'jogando' && !paused;
  const tracking = snap.tracking === 'ok';

  const apply = useCallback((cues: StoryCue[]) => {
    const now = story.current!.state;
    for (const c of cues) {
      if (c.tipo === 'contar') {
        narrator.hop();
        continue;
      }
      setCue(c);
      narrator.say(c.fala as LineId);
      if (c.tipo === 'celebrar') narrator.celebrate();
      if (c.tipo === 'convite') session.expect(now.beat?.movimento ?? null);
      if (c.tipo === 'fala' || c.tipo === 'danca') session.expect(null);
    }
    if (cues.length > 0) {
      session.setAssist(Math.max(now.phase === 'tentando' ? now.level : 0, settings.minAssist));
      setState(now);
    }
    if (now.phase === 'fim') onFinish(now.results);
  }, [session, settings.minAssist, onFinish]);

  useEffect(() => session.onMotion((e) => apply(story.current!.onMotion(e))), [session, apply]);

  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    const t = setInterval(() => {
      const now = performance.now();
      apply(story.current!.tick(Math.min(500, now - last), tracking));
      last = now;
    }, 100);
    return () => clearInterval(t);
  }, [playing, tracking, apply]);

  // Depois de uma pausa ou de a câmera voltar, a última fala se repete.
  const stopped = useRef(false);
  const applyNow = useRef(apply);
  applyNow.current = apply;
  useEffect(() => {
    if (!playing) {
      stopped.current = true;
      narrator.stop();
    } else if (stopped.current) {
      stopped.current = false;
      applyNow.current(story.current!.again());
    }
  }, [playing]);

  // A criança só faz falta quando é a vez dela. Durante as falas, pode andar pela sala.
  const lost = playing && !tracking && state.phase !== 'narrando' && state.phase !== 'dancando';
  const wasLost = useRef(false);
  useEffect(() => {
    if (lost) {
      wasLost.current = true;
      narrator.say('perdida');
      const t = setInterval(() => narrator.say('perdida'), 12000);
      return () => clearInterval(t);
    }
    if (wasLost.current && playing) {
      wasLost.current = false;
      narrator.say('voltou');
      setCue({ fala: 'voltou', quem: 'raposa', tipo: 'fala' });
      // Depois do reencontro, repete o convite, para a criança lembrar o que estava fazendo.
      const t = setTimeout(() => story.current!.state.phase === 'tentando' && applyNow.current(story.current!.again()), lengths.voltou + 400);
      return () => clearTimeout(t);
    }
  }, [lost, playing]);

  const { beat, stage, phase } = state;
  const dancing = phase === 'dancando';
  useEffect(() => {
    narrator.setDance(dancing ? 'animada' : null);
    return () => narrator.setDance(null);
  }, [dancing]);
  const strolls = tale.cenas[state.scene]!.passos.some((b) => b.passeio);
  const type = beat?.movimento ?? null;
  const done = phase === 'celebrando';
  return (
    <main className="tela historia" data-episodio={episode} data-cena={state.scene} data-movimento={type ?? ''} data-fase={phase} data-vezes={state.count} data-ajuda={state.level} data-aviso={paused || !playing || lost}>
      <SceneryOf ids={scenery} current={state.scenery as AssetId} walk={strolls ? state.walk : null} />
      {state.scenery === 'cenario.clareira-noite' && <Fireflies />}
      <PlaceholderTag>{scenery.some(isPlaceholder) ? 'Em teste, visual provisório' : 'Falas e vozes provisórias'}</PlaceholderTag>
      <div className="teatro" key={state.scene}>
        {Object.entries(stage).map(([id, item]) => {
          if (id === 'crianca') {
            return (
              <div key={id} className="item crianca" style={place(item)}>
                <svg viewBox="-0.578 -1.28 1.156 1.3" role="img" aria-label="Você no bosque">
                  <LiveChild session={session} hold={done && type === 'ARMS_EXTENDED' ? type : null} dance={dancing} />
                </svg>
              </div>
            );
          }
          const speaking = cue?.quem === id && !item.arte;
          const walking = id === 'raposa' && !!beat?.anda?.includes(id) && (done || !!beat.passeio);
          const jumps = state.count > 0 && beat?.pula?.includes(id);
          const dances = dancing && !item.arte;
          return (
            <div key={id} className="item" data-item={id} data-frente={item.frente} data-entra={item.entra} data-fala={speaking && !dances && !jumps} data-danca={dances} data-pulo={jumps ? state.count % 2 : undefined} style={place(item)}>
              <div className="pose" style={{ transform: `${item.virado ? 'scaleX(-1) ' : ''}rotate(${item.giro ?? 0}deg)` }}>
                {walking ? <WalkingFox /> : dances ? <Dancer id={id} /> : <img src={assetUrl(artOf(id, item, beat, cue)) ?? undefined} alt="" />}
              </div>
            </div>
          );
        })}
      </div>
      {phase === 'tentando' && type && <Demo type={beat?.mostrar?.[state.count % beat.mostrar.length] ?? type} />}
      {cue && <p className="fala legenda" aria-live="polite">{lineText(cue.fala as LineId)}</p>}
      <BodyCanvas session={session} showVideo={settings.showVideo} className="espelho-pequeno" />
      <div className="canto-direito"><ArtButton art="botao.pausar" label="Pausar" onClick={pause} /></div>
      <PlayOverlays session={session} settings={settings} go={go} change={change} link={null} tour={tour} paused={paused} lost={lost}
        resume={resume} skip={() => apply(story.current!.skip())} skipLabel="Pular esta parte" />
    </main>
  );
}
