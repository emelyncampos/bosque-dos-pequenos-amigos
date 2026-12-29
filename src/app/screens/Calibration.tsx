import { useEffect, useRef } from 'react';
import { lineText, narrator } from '../../audio/narrator';
import { sceneStyle } from '../../components/AssetSlot';
import { BodyCanvas } from '../../components/BodyCanvas';
import { GuideLine } from '../../components/Guide';
import { Button, useSession, type ScreenProps } from './common';

export function Calibration({ session, go }: ScreenProps) {
  const s = useSession(session);
  const lastSpoken = useRef<{ hint: string; at: number } | null>(null);

  // Fala a orientação quando ela se mantém, sem atropelar a criança.
  useEffect(() => {
    if (s.phase !== 'calibrando') return;
    const say = () => {
      const now = performance.now();
      // A primeira orientação espera a saudação terminar.
      const l = (lastSpoken.current ??= { hint: '', at: now });
      if (now - l.at < (l.hint === s.hint ? 8000 : 3500)) return;
      lastSpoken.current = { hint: s.hint, at: now };
      narrator.say(`calibracao.${s.hint}`);
    };
    const first = setTimeout(say, 900);
    const again = setInterval(say, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(again);
    };
  }, [s.phase, s.hint]);

  useEffect(() => {
    if (s.phase !== 'jogando') return;
    narrator.say('calibracao.pronta');
    const t = setTimeout(() => go('historia'), 3000);
    return () => clearTimeout(t);
  }, [s.phase, go]);

  const waiting = s.phase === 'abrindo' || s.phase === 'carregando';
  const line = waiting ? null : s.phase === 'jogando' ? 'calibracao.pronta' : (`calibracao.${s.hint}` as const);
  return (
    <main className="tela centro calibracao" style={sceneStyle('cenario.casinha-dentro')}>
      <GuideLine line={line} text={line ? lineText(line) : 'Preparando a câmera…'} walking={waiting} />
      <div className="espelho-grande" data-pronto={s.phase === 'jogando'}>
        <BodyCanvas session={session} showVideo />
      </div>
      <div className="barra" role="progressbar" aria-label="Preparação" aria-valuenow={Math.round(s.calibration * 100)}>
        <div style={{ transform: `scaleX(${s.calibration})` }} />
      </div>
      <p className="miudo">
        {s.people > 1 && 'Há mais de uma pessoa na imagem. '}
        {s.brightness !== null && s.brightness < 0.18 && 'A sala está escura. Acenda uma luz. '}
        {s.partialCalibration && 'O corpo inteiro não apareceu. Dá para jogar, mas agachar pode ser menos preciso. '}
      </p>
      <div className="canto-direito"><Button kind="discreto" onClick={() => go('abertura')}>Sair</Button></div>
    </main>
  );
}
