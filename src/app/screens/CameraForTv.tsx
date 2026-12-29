import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { CameraError, openCamera } from '../../camera/camera';
import { BodyCanvas } from '../../components/BodyCanvas';
import { BodySession, isSimulated } from '../../engine/bodySession';
import { CameraHost } from '../../engine/cameraHost';
import type { SessionProblem } from '../../engine/gameSession';
import { DeviceLink, type LinkPhase } from '../../link/deviceLink';
import { cleanCode, isCode } from '../../link/pairing';
import { loadPairing, savePairing } from '../../storage/settings';
import { PROBLEM } from '../labels';
import { useCalmScreen } from '../update';
import { Button, useSession, type ScreenProps } from './common';

const LINK_TEXT: Record<LinkPhase, string> = {
  parada: '',
  conectando: 'Conectando…',
  esperando: 'Conectado. Esperando a TV abrir o jogo.',
  ligada: 'Conectado à TV.',
  'codigo-errado': 'Nenhuma TV usa este código. Confira os números na tela da TV.',
  trocada: 'Outra página ou outro aparelho virou a câmera da TV.',
};

/** O adulto já conectou nesta aba: depois de recarregar, a página volta a ser a câmera sem pedir de novo. */
const RELINK = 'bosque.religar';
/** A câmera apagada por este tempo quer dizer que ninguém está no meio de uma brincadeira. */
const IDLE_MS = 30_000;

/** Este aparelho vira a câmera da TV. Lê o corpo aqui e manda só os movimentos. */
export function CameraForTv({ settings, go }: ScreenProps) {
  const [session] = useState(() => new BodySession());
  const [link] = useState(() => new DeviceLink('camera'));
  const status = useSyncExternalStore(link.subscribe, link.getStatus);
  const snap = useSession(session);
  const [code, setCode] = useState('');
  const [touched, setTouched] = useState(false);
  const connected = status.phase === 'conectando' || status.phase === 'esperando' || status.phase === 'ligada';
  const cameraOn = snap.phase !== 'desligada' && snap.phase !== 'erro';
  // Conectada e com a câmera apagada há um tempo, a página pode trocar de versão: ela se liga de novo sozinha.
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    if (!connected || cameraOn) return;
    const t = setTimeout(() => setIdle(true), IDLE_MS);
    return () => {
      clearTimeout(t);
      setIdle(false);
    };
  }, [connected, cameraOn]);
  useCalmScreen((status.phase === 'parada' && !touched) || idle);
  const [problem, setProblem] = useState<SessionProblem | null>(null);
  const latest = useRef(settings);
  useEffect(() => void (latest.current = settings), [settings]);

  useEffect(() => {
    const host = new CameraHost(link, session, () => latest.current);
    const visibility = () => host.setVisible(!document.hidden);
    visibility();
    document.addEventListener('visibilitychange', visibility);
    return () => {
      document.removeEventListener('visibilitychange', visibility);
      host.dispose();
      link.close();
    };
  }, [link, session]);

  useEffect(() => void loadPairing('camera').then((p) => {
    if (!p) return;
    setCode((now) => now || p.code);
    if (sessionStorage.getItem(RELINK) === p.code) link.open({ code: p.code, key: '' });
  }), [link]);

  const connect = async () => {
    setTouched(true);
    setProblem(null);
    if (!isSimulated()) {
      // Pede a permissão agora, com o adulto aqui. A câmera apaga em seguida e só volta quando a TV chamar.
      try {
        (await openCamera(settings.videoMode, settings.cameraId)).getTracks().forEach((t) => t.stop());
      } catch (e) {
        setProblem(e instanceof CameraError ? e.problem : 'DESCONHECIDO');
        return;
      }
    }
    const pairing = { code, key: '' };
    void savePairing('camera', pairing);
    sessionStorage.setItem(RELINK, code);
    link.open(pairing);
  };

  const trouble = problem ?? (snap.phase === 'erro' ? snap.problem : null);
  return (
    <main className="tela pagina">
      <h1>Câmera da TV</h1>
      {!connected && (
        <form className="codigo-camera" onSubmit={(e) => { e.preventDefault(); if (isCode(code)) void connect(); }}>
          <label>Código que aparece na TV
            <input className="codigo" inputMode="numeric" autoComplete="off" autoFocus value={code} maxLength={7}
              onChange={(e) => { setTouched(true); setCode(cleanCode(e.target.value)); }} />
          </label>
          <button type="submit" className="botao principal" disabled={!isCode(code)}>Conectar à TV</button>
        </form>
      )}
      <p aria-live="polite" className="veredito" hidden={status.phase === 'parada'} data-veredito={connected ? 'pronto' : 'falta-algo'}>
        {LINK_TEXT[status.phase]}
        {status.phase === 'ligada' && (cameraOn ? ' Câmera ligada.' : ' A câmera está apagada e liga quando a brincadeira começar.')}
      </p>
      {trouble && (
        <section>
          <h2>{PROBLEM[trouble].title}</h2>
          <ol>{PROBLEM[trouble].steps.map((t) => <li key={t}>{t}</li>)}</ol>
        </section>
      )}
      {connected && (
        <>
          <p>Deixe esta página aberta na frente, com o computador na tomada, e a câmera virada para a criança.</p>
          <div className="lab">
            <div hidden={!cameraOn}><BodyCanvas session={session} showVideo /></div>
            <dl className="medidas">
              <dt>Leituras por segundo</dt><dd>{snap.fps}</dd>
              <dt>Tempo de cada leitura</dt><dd>{snap.inferenceMs} ms</dd>
              <dt>Pessoas à vista</dt><dd>{snap.people}</dd>
            </dl>
          </div>
        </>
      )}
      <p className="privacidade">A imagem é lida só neste aparelho e nunca é enviada nem gravada. Para a TV vão só avisos, como “levantou os braços”, pela internet. A TV liga e desliga a câmera durante o jogo.</p>
      <div className="linha">
        {connected && <Button kind="secundario" onClick={() => { sessionStorage.removeItem(RELINK); link.close(); session.stop(); }}>Desconectar</Button>}
        <Button kind="secundario" onClick={() => go('ajustes')}>Ajustes</Button>
      </div>
    </main>
  );
}
