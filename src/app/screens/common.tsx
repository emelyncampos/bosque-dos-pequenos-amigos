import { useSyncExternalStore, type ReactNode } from 'react';
import type { GameSession } from '../../engine/gameSession';
import { assetUrl, sceneStyle, type AssetId } from '../../components/AssetSlot';
import type { DeviceLink } from '../../link/deviceLink';
import type { Settings } from '../../storage/settings';
import { PROBLEM } from '../labels';
import type { Activity } from '../universe';

export type ScreenName = 'abertura' | 'camera' | 'calibracao' | 'historia' | 'movimentos' | 'piano' | 'piano-preparo' | 'eco' | 'eco-preparo' | 'orquestra' | 'orquestra-preparo' | 'folhinha-preparo' | 'folhinha' | 'plantar-preparo' | 'plantar' | 'contar-preparo' | 'contar' | 'tamanho-preparo' | 'tamanho' | 'cores-preparo' | 'cores' | 'formas-preparo' | 'formas' | 'casas-preparo' | 'casas' | 'espelho-preparo' | 'espelho' | 'flor-preparo' | 'flor' | 'ponte-preparo' | 'ponte' | 'poses-preparo' | 'poses' | 'baile-preparo' | 'baile' | 'sons' | 'noite' | 'alongar' | 'luzes' | 'maestro' | 'maestro-preparo' | 'danca' | 'danca-preparo' | 'mapa' | 'passeio-preparo' | 'passeio' | 'fim' | 'ajustes' | 'diagnostico' | 'laboratorio' | 'camera-da-tv';

export interface TourLink {
  onEnd: () => void;
  /** Avisa que a brincadeira avançou. Só as que esperam a criança sem prazo usam: parada demais, ela dá lugar a outra. */
  onStep: () => void;
}

export interface ScreenProps {
  session: GameSession;
  settings: Settings;
  go: (to: ScreenName) => void;
  change: (s: Settings) => void;
  /** Ligação com o aparelho da câmera. Nula quando a câmera é deste aparelho. */
  link: DeviceLink | null;
  /** No passeio, o fim da brincadeira leva à próxima, sem perguntar. */
  tour?: TourLink | undefined;
}

export const useSession = (s: GameSession) => useSyncExternalStore(s.subscribe, s.getSnapshot);

export function Button({ children, onClick, kind = 'principal', focus = false }: {
  children: ReactNode; onClick: () => void; kind?: 'principal' | 'secundario' | 'discreto'; focus?: boolean;
}) {
  // O foco inicial deixa o adulto começar só com Enter.
  return <button type="button" className={`botao ${kind}`} onClick={onClick} autoFocus={focus}>{children}</button>;
}

/** Botão desenhado. O nome é lido por leitores de tela e, com `showLabel`, aparece embaixo. */
export function ArtButton({ art, label, onClick, focus = false, showLabel = false }: {
  art: AssetId; label: string; onClick: () => void; focus?: boolean; showLabel?: boolean;
}) {
  return (
    <button type="button" className={`botao-arte ${art.replace('.', '-')}`} aria-label={label} onClick={onClick} autoFocus={focus}>
      <img src={assetUrl(art) ?? undefined} alt="" />
      {showLabel && <span>{label}</span>}
    </button>
  );
}

/** A figura de uma brincadeira: a capa inteira, ou a arte sobre o cenário. */
export function ActivityFace({ activity: { capa, cenario, arte } }: { activity: Activity }) {
  const scene = capa ?? cenario;
  return <span className="vista" style={scene && sceneStyle(scene, false)}>{!capa && <img src={assetUrl(arte) ?? undefined} alt="" />}</span>;
}

/** Liga e desliga a voz. */
export function SoundButton({ settings, change }: Pick<ScreenProps, 'settings' | 'change'>) {
  const on = settings.narration;
  return (
    <span className="som" data-ligado={on}>
      <ArtButton art="botao.som" label={on ? 'Desligar a voz' : 'Ligar a voz'} onClick={() => change({ ...settings, narration: !on })} />
    </span>
  );
}

export function Overlay({ title, children, companion }: { title: string; children: ReactNode; companion?: AssetId }) {
  return (
    <div className="sobreposicao" role="dialog" aria-modal="true" aria-label={title}>
      {companion && <img className="companhia" src={assetUrl(companion) ?? undefined} alt="" />}
      <div className="cartao">
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  );
}

/** Mostra o problema da câmera e como resolver. Aparece em qualquer tela que use a câmera. */
export function ProblemOverlay({ session, settings, go, other }: ScreenProps & { other?: { label: string; run: () => void } | null }) {
  const s = useSession(session);
  if (s.phase !== 'erro' || !s.problem) return null;
  const p = PROBLEM[s.problem];
  return (
    <Overlay title={p.title}>
      <ol>{p.steps.map((t) => <li key={t}>{t}</li>)}</ol>
      {s.problem === 'MOTOR_FALHOU' || s.problem === 'DESCONHECIDO' ? <p className="miudo">{s.problemDetail}</p> : null}
      <div className="linha">
        <Button focus onClick={() => void session.start(settings)}>Tentar de novo</Button>
        {other && <Button kind="secundario" onClick={other.run}>{other.label}</Button>}
        <Button kind="secundario" onClick={() => go('abertura')}>Voltar ao início</Button>
      </div>
    </Overlay>
  );
}
