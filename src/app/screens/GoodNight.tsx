import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import data from '../../../content/activities/sossego.json';
import lengths from '../../../content/dialogue/duracoes.json';
import { lineText, narrator, type LineId } from '../../audio/narrator';
import { assetUrl, isPlaceholder, PlaceholderTag, SceneryOf, type AssetId } from '../../components/AssetSlot';
import { Fireflies } from '../../components/Fireflies';
import { StorySession, type Friend } from '../../engine/calmSession';
import { ArtButton, Overlay, useSession, type ScreenProps } from './common';
import { PlayOverlays, usePause } from './play';

const FRIENDS: readonly { id: Friend; name: string; awake: AssetId; asleep: AssetId }[] = [
  { id: 'ursinho', name: 'ursinho', awake: 'personagem.ursinho.tres-quartos', asleep: 'personagem.ursinho.dormindo' },
  { id: 'coelhinha', name: 'coelhinha', awake: 'personagem.coelhinha.tres-quartos', asleep: 'personagem.coelhinha.dormindo' },
  { id: 'ourico', name: 'porco-espinho', awake: 'personagem.ourico.tres-quartos', asleep: 'personagem.ourico.dormindo' },
  { id: 'raposa', name: 'raposa', awake: 'raposa.corpo.calma', asleep: 'raposa.descansando' },
];

/** Boa noite, amigos: história para só ouvir, sem câmera. */
export function GoodNight(props: ScreenProps) {
  const [round, setRound] = useState(0);
  return <Round key={round} {...props} again={() => setRound(round + 1)} />;
}

function Round({ session, settings, go, change, tour, again }: ScreenProps & { again: () => void }) {
  const snap = useSession(session);
  const game = useRef<StorySession | null>(null);
  game.current ??= new StorySession(data.noite, lengths);
  const [{ over, night, asleep, out }, setState] = useState(() => game.current!.state);
  const [line, setLine] = useState<LineId | null>(null);
  const { paused, pause, resume } = usePause(session, settings, snap.phase, false);
  const live = !paused && !over;

  const apply = useCallback((lines: string[]) => {
    if (lines.length > 0) {
      setLine(lines[0] as LineId);
      narrator.say(lines[0] as LineId);
      setState(game.current!.state);
    } else if (game.current!.state.over) setState(game.current!.state);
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

  useEffect(() => {
    narrator.setBirds(!night);
    return () => narrator.setBirds(true);
  }, [night]);

  // Um tempinho só com todos dormindo, antes de perguntar.
  const [asking, setAsking] = useState(false);
  useEffect(() => {
    if (!over) return;
    const t = setTimeout(() => (tour ? tour.onEnd() : setAsking(true)), 6000);
    return () => clearTimeout(t);
  }, [over, tour]);

  const putOut = (friend: Friend) => {
    if (!live) return;
    game.current!.putOut(friend);
    setState(game.current!.state);
  };

  const missing = FRIENDS.some((f) => isPlaceholder(f.asleep));
  return (
    <main className="tela piano sossego noite" data-noite={night} data-dormindo={asleep.length} data-apagadas={out.filter((f) => f !== 'raposa').length} data-fim={over}>
      <SceneryOf ids={['cenario.sossego', 'cenario.clareira-noite']} current={night ? 'cenario.clareira-noite' : 'cenario.sossego'} />
      {night && <Fireflies />}
      {line && !over && <p className="fala legenda" aria-live="polite">{lineText(line).split(' ').map((w, i) => <Fragment key={i}><span>{w}</span>{' '}</Fragment>)}</p>}
      <div className="turma">
        {FRIENDS.map((f) => {
          const sleeping = asleep.includes(f.id) ? assetUrl(f.asleep) : null;
          return (
            <div key={f.id} className="amigo-da-noite" data-quem={f.id} data-dorme={sleeping !== null}>
              <img src={sleeping ?? assetUrl(f.awake) ?? undefined} alt="" key={sleeping ? 'dorme' : 'acorda'} />
              {night && f.id !== 'raposa' && (
                <button type="button" className="lanterna-da-noite" autoFocus={f.id === 'ursinho'} aria-label={`Apagar a lanterna: ${f.name}`} aria-pressed={out.includes(f.id)} onClick={() => putOut(f.id)}>
                  <img src={assetUrl('objeto.lanterna-apagada') ?? undefined} alt="" />
                  <img src={assetUrl('objeto.lanterna-acesa') ?? undefined} alt="" className="acesa" />
                </button>
              )}
            </div>
          );
        })}
      </div>
      <div className="canto-direito"><ArtButton art="botao.pausar" label="Pausar" focus onClick={pause} /></div>
      <PlaceholderTag>{missing ? 'Em teste, poses provisórias' : 'Em teste'}</PlaceholderTag>
      {/* Sem fala no fim: quem pegou no sono continua dormindo. */}
      {asking && (
        <Overlay title="Boa noite!">
          <div className="linha">
            <ArtButton art="botao.casa" label="Voltar ao bosque" showLabel focus onClick={() => go('mapa')} />
            <ArtButton art="botao.de-novo" label="Ouvir de novo" showLabel onClick={again} />
          </div>
        </Overlay>
      )}
      <PlayOverlays session={session} settings={settings} go={go} change={change} link={null} tour={tour} camera={false} paused={paused} lost={false}
        resume={resume} skip={() => { game.current!.end(); setState(game.current!.state); }} skipLabel="Terminar a história" />
    </main>
  );
}
