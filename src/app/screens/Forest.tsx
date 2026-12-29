import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import lengths from '../../../content/dialogue/duracoes.json';
import { lineText, narrator, type LineId } from '../../audio/narrator';
import { assetUrl, PlaceholderTag, sceneStyle } from '../../components/AssetSlot';
import { BodyCanvas } from '../../components/BodyCanvas';
import { WalkingFox } from '../../components/Guide';
import { Demo } from '../../components/Stage';
import { GESTURES, PLACES, TRAIL, type Activity, type Place } from '../universe';
import { ActivityFace, ArtButton, Button, useSession, type ScreenProps } from './common';

const LEG_MS = 420;
const stopOf = (id: string) => TRAIL.findIndex((p) => p.lugar === id);

/** A raposa anda pela trilha pintada, ponto por ponto, até o lugar escolhido. */
function useFox(target: string) {
  const [at, setAt] = useState(() => stopOf(target));
  const [left, setLeft] = useState(false);
  const goal = stopOf(target);
  useEffect(() => {
    if (at === goal) return;
    const next = at + Math.sign(goal - at);
    const t = setTimeout(() => {
      setLeft(TRAIL[next]!.x < TRAIL[at]!.x);
      setAt(next);
    }, LEG_MS);
    return () => clearTimeout(t);
  }, [at, goal]);
  return { ...TRAIL[at]!, left, walking: at !== goal };
}

type Props = ScreenProps & {
  place: Place | null;
  setPlace: (p: Place | null) => void;
  play: (a: Activity) => void;
  spot: { id: string; onward: boolean };
  setSpot: (id: string) => void;
  body: boolean;
  setBody: (on: boolean) => void;
};

/**
 * O bosque inteiro, com a trilha entre os lugares, e dentro de cada lugar as brincadeiras dele.
 * Escolhe-se com setas e OK ou, se o adulto ligar a câmera, inclinando o corpo e levantando os braços.
 * EM TESTE: só o adulto abre.
 */
export function Forest({ session, settings, go, place, setPlace, play, spot, setSpot, body, setBody }: Props) {
  const { phase } = useSession(session);
  const live = body && phase === 'jogando';
  const fox = useFox(spot.id);
  const [at, setAt] = useState(0);
  const options = useRef<(HTMLButtonElement | null)[]>([]);
  // A primeira opção já nasce escolhida, sem cortar a fala de boas-vindas.
  const quiet = useRef(true);

  useEffect(() => narrator.prepare(), []);
  // Depois de uma brincadeira, a câmera volta para a próxima escolha, sem preparar de novo.
  useEffect(() => {
    if (body && session.getSnapshot().phase === 'desligada') void session.start(settings);
    // Só ao chegar ao mapa.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const enter = useCallback((p: Place) => {
    setSpot(p.id);
    if (p.brincadeiras.length === 1) play(p.brincadeiras[0]!);
    else setPlace(p);
  }, [setSpot, setPlace, play]);

  // Boas-vindas. Quem acabou de brincar segue pela trilha até o próximo lugar.
  const hello: LineId = place ? place.fala : live ? 'mapa.corpo' : 'mapa.convite';
  useEffect(() => {
    quiet.current = true;
    narrator.say(hello);
    const ready = setTimeout(() => (quiet.current = false), 300);
    const onward = !place && spot.onward ? setTimeout(() => {
      const i = PLACES.findIndex((p) => p.id === spot.id);
      options.current[(i + 1) % PLACES.length]?.focus();
    }, lengths[hello] + 300) : undefined;
    return () => {
      clearTimeout(ready);
      clearTimeout(onward);
    };
    // A fala é uma só por tela: mudar de lugar na trilha não a repete.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hello, place]);

  const focused = (i: number, line: LineId, id?: string) => {
    setAt(i);
    if (quiet.current) return;
    if (id) setSpot(id);
    narrator.say(line);
  };

  // Com o corpo: inclinar leva à opção daquele lado; braços para cima, à escolha.
  const count = place ? place.brincadeiras.length : PLACES.length;
  const now = useRef({ at, count, walking: fox.walking });
  now.current = { at, count, walking: fox.walking };
  const here = place?.id ?? 'mapa';
  const [arrivedAt, setArrivedAt] = useState('');
  const arrived = arrivedAt === here;
  useEffect(() => {
    if (!live) return;
    session.expect(null);
    session.setAssist(settings.minAssist);
    let calm = performance.now() + GESTURES.respiroMs;
    const offLean = session.onLean((side) => {
      if (performance.now() < calm || now.current.walking) return;
      calm = performance.now() + GESTURES.respiroMs;
      setArrivedAt(here);
      const { at, count } = now.current;
      options.current[(at + side + count) % count]?.focus();
    });
    const offMotion = session.onMotion((e) => {
      if (e.phase !== 'start' || performance.now() < calm || now.current.walking) return;
      if (e.type === 'ARMS_RAISED') options.current[now.current.at]?.click();
    });
    return () => {
      offLean();
      offMotion();
    };
  }, [live, here, session, settings.minAssist]);
  // Ao chegar, e de vez em quando, lembra como se entra.
  useEffect(() => {
    if (!live || fox.walking) return;
    const remind = () => narrator.say('mapa.entrar');
    const first = arrived ? setTimeout(remind, 2200) : undefined;
    const again = setInterval(remind, GESTURES.lembrarMs);
    return () => {
      clearTimeout(first);
      clearInterval(again);
    };
  }, [live, fox.walking, arrived, at, place]);

  /** Para os lados, o controle segue a trilha, e não a posição na tela: ela faz curvas. */
  const follow = (e: KeyboardEvent) => {
    const side = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    const next = side && options.current[at + side];
    if (!next) return;
    e.preventDefault();
    next.focus();
  };
  return (
    <main className="tela mapa" data-lugar={place?.id ?? ''} data-raposa={fox.walking ? 'andando' : spot.id} data-corpo={live} style={place ? sceneStyle(place.cenario) : undefined}>
      {!place && <div className="bosque" style={sceneStyle('interface.mapa', false)} />}
      <h1 className="fala">{place ? place.nome : lineText(hello)}</h1>
      {place ? (
        <div className="escolhas" data-muitas={place.brincadeiras.length > 3} data-fila-de-quatro={place.brincadeiras.length > 6} data-fila-de-cinco={place.brincadeiras.length > 8} key={place.id}>
          {place.brincadeiras.map((a, i) => (
            <button key={a.id} ref={(el) => { options.current[i] = el; }} type="button" className="escolha" autoFocus={i === 0} onClick={() => play(a)} onFocus={() => focused(i, a.fala)}>
              <ActivityFace activity={a} /><span className="nome">{a.nome}</span>
            </button>
          ))}
        </div>
      ) : (
        <div className="trilha" key="mapa" onKeyDown={follow}>
          {PLACES.map((p, i) => (
            <button key={p.id} ref={(el) => { options.current[i] = el; }} type="button" className="lugar" data-letreiro={p.letreiro} autoFocus={p.id === spot.id}
              style={{ left: `${p.area.x}%`, top: `${p.area.y}%`, width: `${p.area.w}%`, height: `${p.area.h}%` }} onClick={() => enter(p)} onFocus={() => focused(i, p.fala, p.id)}>
              <span className="nome">{p.nome}</span>
            </button>
          ))}
          <div className="viajante" style={{ left: `${fox.x}%`, top: `${fox.y}%`, height: `${6 + fox.y * 0.17}%`, transitionDuration: `${LEG_MS}ms` }} aria-hidden="true">
            <div style={fox.left ? { transform: 'scaleX(-1)' } : undefined}>
              {fox.walking ? <WalkingFox /> : <img src={assetUrl('raposa.corpo.feliz') ?? undefined} alt="" />}
            </div>
          </div>
        </div>
      )}
      {live && <Demo type={arrived ? 'ARMS_RAISED' : 'LEAN_RIGHT'} />}
      {live && <BodyCanvas session={session} showVideo={settings.showVideo} className="espelho-pequeno" />}
      <div className="canto-esquerdo">
        <Button kind="discreto" onClick={() => (place ? setPlace(null) : go('abertura'))}>{place ? 'Voltar ao bosque' : 'Início'}</Button>
        <Button kind="discreto" onClick={() => setBody(!body)}>{body ? 'Desligar a câmera' : 'Escolher com o corpo'}</Button>
      </div>
      {!place && (
        <div className="abre-passeio" onFocus={() => { if (!quiet.current) narrator.say('atividade.passeio'); }}>
          <ArtButton art="botao.continuar" label="Passeio do bosque" showLabel onClick={() => go('passeio-preparo')} />
        </div>
      )}
      <PlaceholderTag>Em teste</PlaceholderTag>
    </main>
  );
}
