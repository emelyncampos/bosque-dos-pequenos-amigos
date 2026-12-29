import { useCallback, useEffect, useState } from 'react';
import { narrator } from '../../audio/narrator';
import { assetUrl } from '../../components/AssetSlot';
import type { GameSession, SessionPhase } from '../../engine/gameSession';
import type { Settings } from '../../storage/settings';
import { ArtButton, Button, Overlay, SoundButton, useSession, type ScreenProps, type TourLink } from './common';

/** Pausa da história e do treino: apaga a câmera e cala os sons. Esc, P e Voltar também pausam. */
export function usePause(session: GameSession, settings: Settings, phase: SessionPhase, camera = true) {
  const [paused, setPaused] = useState(false);
  const pause = useCallback(() => {
    setPaused(true);
    narrator.stop();
    narrator.setForest(false);
    if (camera) session.stop();
  }, [session, camera]);
  const resume = useCallback(() => {
    setPaused(false);
    narrator.setForest(true);
    if (camera) void session.start(settings);
  }, [session, settings, camera]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'p' && e.key !== 'Escape') return;
      if (paused) resume();
      else if (phase !== 'erro') pause();
    };
    const hidden = () => document.hidden && !paused && pause();
    window.addEventListener('keydown', key);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      window.removeEventListener('keydown', key);
      document.removeEventListener('visibilitychange', hidden);
    };
  }, [paused, pause, resume, phase]);
  return { paused, pause, resume };
}

/** Para brincadeiras que esperam a criança sem prazo: conta ao passeio cada avanço. */
export function useTourStep(tour: TourLink | undefined, ...progress: readonly number[]) {
  const at = progress.join('-');
  useEffect(() => tour?.onStep(), [tour, at]);
}

/** Avisos por cima da brincadeira: criança fora da imagem, câmera voltando e pausa. */
export function PlayOverlays({ session, settings, go, change, tour, paused, lost, resume, skip, skipLabel, camera = true }: ScreenProps & {
  paused: boolean; lost: boolean; resume: () => void; skip: () => void; skipLabel: string; camera?: boolean;
}) {
  const { phase } = useSession(session);
  return (
    <>
      {lost && (
        <Overlay title="Vamos fazer uma pausa" companion="raposa.corpo.surpresa">
          <p>Fique onde a câmera possa ver você.</p>
          <div className="quadro"><img src={assetUrl('crianca.parada') ?? undefined} alt="" /></div>
        </Overlay>
      )}
      {!paused && (phase === 'abrindo' || phase === 'carregando') && (
        <Overlay title="Um instante"><p>Ligando a câmera de novo…</p></Overlay>
      )}
      {paused && (
        <Overlay title="Vamos descansar" companion="raposa.descansando">
          {camera && <p>A câmera está desligada.</p>}
          <div className="linha">
            <ArtButton art="botao.continuar" label="Continuar" showLabel focus onClick={resume} />
            <ArtButton art="botao.sair" label="Sair" showLabel onClick={() => go('abertura')} />
          </div>
          <div className="linha para-adulto">
            <Button kind="secundario" onClick={() => { skip(); resume(); }}>{skipLabel}</Button>
            {tour && <Button kind="secundario" onClick={tour.onEnd}>Próxima brincadeira</Button>}
            {camera && <Button kind="secundario" onClick={() => { void session.start(settings, { recalibrate: true }); go('calibracao'); }}>Preparar a câmera de novo</Button>}
            <SoundButton settings={settings} change={change} />
          </div>
        </Overlay>
      )}
    </>
  );
}
