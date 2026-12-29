import { useEffect, useRef, useState } from 'react';
import { MOTION_LABEL } from '../app/labels';
import { Button, useSession, type ScreenProps } from '../app/screens/common';
import { lineText } from '../audio/narrator';
import { BodyCanvas } from '../components/BodyCanvas';
import { motionConfig } from '../motion/config';
import { MOTION_TYPES, type MotionEvent } from '../motion/types';

/** Para o adulto ver, ao vivo, o quanto cada movimento está sendo lido. */
export function LabScreen({ session, settings, go }: ScreenProps) {
  const s = useSession(session);
  const bars = useRef<Record<string, HTMLDivElement | null>>({});
  const [assist, setAssist] = useState<number>(settings.minAssist);
  const [log, setLog] = useState<(MotionEvent & { id: number })[]>([]);
  const factor = motionConfig.assist.factors[assist] ?? 1;

  useEffect(() => session.onFrame(({ progress }) => {
    for (const t of MOTION_TYPES) {
      const el = bars.current[t];
      if (el) el.style.transform = `scaleX(${progress[t]})`;
    }
  }), [session]);
  useEffect(() => session.onMotion((e) => {
    if (e.phase === 'start') setLog((l) => [{ ...e, id: (l[0]?.id ?? 0) + 1 }, ...l].slice(0, 6));
  }), [session]);
  useEffect(() => session.setAssist(assist), [session, assist]);

  const on = s.phase !== 'desligada' && s.phase !== 'erro';
  const start = () => {
    session.expect(null);
    void session.start(settings, { recalibrate: true });
  };
  return (
    <main className="tela pagina">
      <h1>Laboratório de movimentos</h1>
      <div className="lab">
        <div>
          <BodyCanvas session={session} showVideo />
          <p aria-live="polite">
            {s.phase === 'desligada' && 'Câmera desligada.'}
            {(s.phase === 'abrindo' || s.phase === 'carregando') && 'Preparando a câmera…'}
            {s.phase === 'calibrando' && lineText(`calibracao.${s.hint}`)}
            {s.phase === 'jogando' && (s.tracking === 'ok' ? 'Lendo os movimentos.' : 'Ninguém à vista. Em pausa.')}
          </p>
          <dl className="medidas">
            <dt>Câmera</dt><dd>{s.video || 'não ligada'}</dd>
            <dt>Motor</dt><dd>{s.source || 'não ligado'}</dd>
            <dt>Leituras por segundo</dt><dd>{s.fps}</dd>
            <dt>Tempo de cada leitura</dt><dd>{s.inferenceMs} ms</dd>
            <dt>Pessoas à vista</dt><dd>{s.people}</dd>
            <dt>Luz da sala</dt><dd>{s.brightness === null ? 'sem leitura' : `${Math.round(s.brightness * 100)}%`}</dd>
          </dl>
        </div>
        <div>
          {MOTION_TYPES.map((t) => (
            <div key={t} className="medidor">
              <span>{MOTION_LABEL[t]}</span>
              <div className="barra">
                <div ref={(el) => void (bars.current[t] = el)} />
                <i style={{ left: `${motionConfig.movements[t].enter * factor * 100}%` }} />
              </div>
            </div>
          ))}
          <label>Nível de ajuda
            <select value={assist} onChange={(e) => setAssist(Number(e.target.value))}>
              {motionConfig.assist.factors.map((f, i) => <option key={f} value={i}>{i} (exige {Math.round(f * 100)}%)</option>)}
            </select>
          </label>
          <h2>Reconhecidos</h2>
          <ol className="registro">{log.map((e) => <li key={e.id}>{MOTION_LABEL[e.type]}</li>)}</ol>
        </div>
      </div>
      <p>Esta tela só mede os movimentos e não avança sozinha. Para brincar, vá para o jogo.</p>
      <div className="linha">
        <Button focus onClick={start}>{on ? 'Calibrar de novo' : 'Ligar a câmera'}</Button>
        {on && <Button kind="secundario" onClick={() => session.stop()}>Desligar a câmera</Button>}
        <Button kind="secundario" onClick={() => go('abertura')}>Ir para o jogo</Button>
        <Button kind="secundario" onClick={() => go('ajustes')}>Voltar</Button>
      </div>
    </main>
  );
}
