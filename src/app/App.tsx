import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { narrator, type LineId } from '../audio/narrator';
import { BodySession } from '../engine/bodySession';
import { RemoteSession } from '../engine/remoteSession';
import type { StepResult } from '../engine/practiceSession';
import { DeviceLink } from '../link/deviceLink';
import { newPairing } from '../link/pairing';
import { DiagnosticsScreen } from '../settings/DiagnosticsScreen';
import { LabScreen } from '../settings/LabScreen';
import { SettingsScreen } from '../settings/SettingsScreen';
import { loadLap, loadPairing, loadSettings, saveLap, savePairing, saveSettings, usesRemoteCamera, type Settings } from '../storage/settings';
import { Calibration } from './screens/Calibration';
import { CameraForTv } from './screens/CameraForTv';
import { CameraPermission } from './screens/CameraPermission';
import { ProblemOverlay, type ScreenName } from './screens/common';
import { Finish } from './screens/Finish';
import { Movements } from './screens/Movements';
import { Story } from './screens/Story';
import { Forest } from './screens/Forest';
import { Piano, SONGS, type SongId } from './screens/Piano';
import { PianoSetup } from './screens/PianoSetup';
import { Dance, type DanceOptions } from './screens/Dance';
import { DanceSetup } from './screens/DanceSetup';
import { Eco } from './screens/Eco';
import { EcoSetup } from './screens/EcoSetup';
import { Orchestra } from './screens/Orchestra';
import { OrchestraSetup } from './screens/OrchestraSetup';
import { Maestro } from './screens/Maestro';
import { MaestroSetup } from './screens/MaestroSetup';
import { Leaf, LeafSetup } from './screens/Leaf';
import { GoodNight } from './screens/GoodNight';
import { DuskLights } from './screens/DuskLights';
import { Stretch } from './screens/Stretch';
import { Counting, CountingSetup } from './screens/Counting';
import { Sizes, SizesSetup } from './screens/Sizes';
import { Colors, ColorsSetup, HomesSetup, ShapesSetup } from './screens/Colors';
import { Poses, PosesSetup } from './screens/Poses';
import { Flower, FlowerSetup } from './screens/Flower';
import { Baile, BaileSetup } from './screens/Baile';
import { Bridge, BridgeSetup } from './screens/Bridge';
import { Mirror, MirrorSetup } from './screens/Mirror';
import { Planting, PlantingSetup } from './screens/Planting';
import { NatureSounds } from './screens/NatureSounds';
import { Tour, TourGuard, TourSetup, TOUR_LAPS, TOUR_TIMES } from './screens/Tour';
import { TourSession, TourWatch, type TourScene } from '../engine/tourSession';
import { Opening } from './screens/Opening';
import type { EpisodeId } from './episodes';
import { activityById, NEED_CAMERA, PLACES, type Activity, type Place, type Play } from './universe';
import type { Together } from '../engine/orchestraSession';
import type { PianoMode } from '../engine/pianoSession';
import { enableArrowNavigation, enableBackKey } from './tv';
import { useCalmScreen } from './update';

const WITH_CAMERA: readonly ScreenName[] = ['passeio', 'calibracao', 'historia', 'movimentos', 'piano', 'danca', 'eco', 'orquestra', 'maestro', 'folhinha', 'plantar', 'contar', 'tamanho', 'cores', 'formas', 'casas', 'flor', 'ponte', 'espelho', 'poses', 'baile', 'laboratorio'];
/** Telas de uma brincadeira. Quem veio pelo mapa volta para ele. */
const PLAYING: readonly ScreenName[] = ['passeio-preparo', 'passeio', 'camera', 'calibracao', 'historia', 'movimentos', 'piano-preparo', 'piano', 'danca-preparo', 'danca', 'eco-preparo', 'eco', 'orquestra-preparo', 'orquestra', 'maestro-preparo', 'maestro', 'folhinha-preparo', 'folhinha', 'plantar-preparo', 'plantar', 'contar-preparo', 'contar', 'tamanho-preparo', 'tamanho', 'cores-preparo', 'cores', 'formas-preparo', 'formas', 'casas-preparo', 'casas', 'flor-preparo', 'flor', 'ponte-preparo', 'ponte', 'espelho-preparo', 'espelho', 'poses-preparo', 'poses', 'baile-preparo', 'baile', 'sons', 'noite', 'alongar', 'luzes', 'fim'];
/** Telas que podem ser abertas direto pelo endereço, por exemplo /#diagnostico na TV. */
const LINKABLE: Record<string, ScreenName> = {
  '#diagnostico': 'diagnostico', '#laboratorio': 'laboratorio', '#ajustes': 'ajustes', '#camera': 'camera-da-tv', '#bosque': 'mapa',
};

/** O jogo é a história. O treino só dos movimentos fica com o adulto, nos ajustes ou em /#treino. */
const STORY: EpisodeId = 'a-cesta-de-macas';
const firstPlay = (): Play => (location.hash === '#treino' ? 'movimentos' : 'historia');

export function App() {
  /** O que começa depois de preparar a câmera. */
  const [activity, setActivity] = useState<Play | 'mapa' | 'passeio'>(firstPlay);
  const [episode, setEpisode] = useState<EpisodeId>(STORY);
  const [piano, setPiano] = useState<{ mode: PianoMode; camera: boolean; song: SongId }>({ mode: 'livre', camera: true, song: SONGS[0]!.id });
  const [dance, setDance] = useState<DanceOptions>({ script: 'danca', learn: true, seated: false, camera: true });
  const [ecoCamera, setEcoCamera] = useState(true);
  const [orchestra, setOrchestra] = useState<{ together: Together; camera: boolean }>({ together: 1, camera: true });
  const [maestroCamera, setMaestroCamera] = useState(true);
  const [leafCamera, setLeafCamera] = useState(true);
  const [plantCamera, setPlantCamera] = useState(true);
  const [countCamera, setCountCamera] = useState(true);
  const [sizeCamera, setSizeCamera] = useState(true);
  const [colorCamera, setColorCamera] = useState(true);
  const [shapeCamera, setShapeCamera] = useState(true);
  const [homeCamera, setHomeCamera] = useState(true);
  const [mirror, setMirror] = useState({ seated: false, camera: true });
  const [baile, setBaile] = useState({ seated: false, camera: true });
  const [flowerCamera, setFlowerCamera] = useState(true);
  const [bridgeCamera, setBridgeCamera] = useState(true);
  const [poseCamera, setPoseCamera] = useState(true);
  const [fromMap, setFromMap] = useState(() => location.hash === '#bosque');
  const [place, setPlace] = useState<Place | null>(null);
  /** Onde a raposa está no mapa. Depois de uma brincadeira, ela segue para o próximo lugar. Só na memória. */
  const [spot, setSpot] = useState({ id: PLACES[0]!.id, onward: false });
  /** O adulto deixou a criança escolher os lugares com o corpo. */
  const [bodyMap, setBodyMap] = useState(false);
  /** O passeio em que as brincadeiras seguem sozinhas. */
  const [tour, setTour] = useState<{ route: TourSession; camera: boolean; scene: TourScene; hello: LineId; quiet: boolean } | null>(null);
  const [lap, setLap] = useState(0);
  const [watch] = useState(() => new TourWatch(TOUR_TIMES));
  const [settings, setSettings] = useState<Settings | null>(null);
  const [results, setResults] = useState<StepResult[]>([]);
  const [screen, setScreen] = useState<ScreenName>(() => LINKABLE[location.hash] ?? 'abertura');
  const remote = settings !== null && usesRemoteCamera(settings);
  const link = useMemo(() => (remote ? new DeviceLink('tv', (p) => void savePairing('tv', p)) : null), [remote]);
  const session = useMemo(() => (link ? new RemoteSession(link) : new BodySession()), [link]);

  useCalmScreen(screen === 'abertura');
  useEffect(enableArrowNavigation, []);
  // Na TV, o código é sorteado uma vez e guardado, para o adulto não digitar a cada brincadeira.
  useEffect(() => {
    if (!link) return;
    let left = false;
    void loadPairing('tv').then((saved) => {
      if (left) return;
      const pairing = saved ?? newPairing();
      if (!saved) void savePairing('tv', pairing);
      link.open(pairing);
    });
    return () => {
      left = true;
      link.close();
    };
  }, [link]);
  useEffect(() => void loadSettings().then(setSettings), []);
  useEffect(() => void loadLap().then((n) => setLap(n % TOUR_LAPS.length)), []);
  useEffect(() => {
    if (settings) narrator.configure({ enabled: settings.narration, volume: settings.volume });
  }, [settings]);

  // Passarinhos ao fundo da preparação até a despedida.
  useEffect(() => {
    narrator.setForest(['passeio', 'calibracao', 'historia', 'movimentos', 'fim', 'mapa', 'piano', 'danca', 'eco', 'orquestra', 'maestro', 'folhinha', 'plantar', 'contar', 'tamanho', 'cores', 'formas', 'casas', 'flor', 'ponte', 'espelho', 'poses', 'baile', 'noite', 'alongar', 'luzes'].includes(screen));
    narrator.setMusic(!['piano', 'danca', 'eco', 'orquestra', 'maestro', 'baile'].includes(screen) && !(screen === 'calibracao' && ['piano', 'eco', 'orquestra', 'maestro', 'baile'].includes(activity)));
  }, [screen, activity]);

  const go = useCallback((wanted: ScreenName, next: Play | 'mapa' | 'passeio' = activity) => {
    const home = wanted === 'abertura' && fromMap && PLAYING.includes(screen) ? 'mapa' : wanted;
    const to = home === 'historia' ? next : home;
    const chosen = to === 'mapa' && (bodyMap || screen === 'calibracao') && wanted !== 'abertura';
    if (chosen) setBodyMap(true);
    // Fora das telas de câmera, a câmera fica desligada.
    if (!WITH_CAMERA.includes(to) && !chosen) session.stop();
    if (to !== 'calibracao' && to !== 'fim') narrator.stop();
    if (!PLAYING.includes(to)) setTour(null);
    if (to === 'abertura' || to === 'mapa') setResults([]);
    if (to === 'mapa') {
      setPlace(null);
      setSpot((s) => ({ ...s, onward: ['fim', 'piano', 'danca', 'eco', 'orquestra', 'maestro', 'folhinha', 'plantar', 'contar', 'tamanho', 'cores', 'formas', 'casas', 'flor', 'ponte', 'espelho', 'poses', 'baile', 'sons', 'noite', 'alongar', 'luzes'].includes(screen) }));
    }
    if (to === 'abertura') {
      setActivity(firstPlay());
      setEpisode(STORY);
      setPlace(null);
      setSpot({ id: PLACES[0]!.id, onward: false });
      setBodyMap(false);
    }
    setFromMap(to === 'mapa' || (fromMap && to !== 'abertura'));
    setScreen(to);
  }, [session, activity, fromMap, screen, bodyMap]);

  const prepare = (a: Activity, camera: boolean) => {
    setActivity(a.tela);
    if (a.episodio) setEpisode(a.episodio);
    if (a.modo) setPiano({ ...piano, mode: a.modo, camera });
    if (a.roteiro) setDance({ script: a.roteiro, learn: true, seated: false, camera });
    if (a.tela === 'eco') setEcoCamera(camera);
    if (a.tela === 'orquestra') setOrchestra({ together: 1, camera });
    if (a.tela === 'maestro') setMaestroCamera(camera);
    if (a.tela === 'folhinha') setLeafCamera(camera);
    if (a.tela === 'plantar') setPlantCamera(camera);
    if (a.tela === 'contar') setCountCamera(camera);
    if (a.tela === 'tamanho') setSizeCamera(camera);
    if (a.tela === 'cores') setColorCamera(camera);
    if (a.tela === 'formas') setShapeCamera(camera);
    if (a.tela === 'casas') setHomeCamera(camera);
    if (a.tela === 'espelho') setMirror({ seated: false, camera });
    if (a.tela === 'flor') setFlowerCamera(camera);
    if (a.tela === 'ponte') setBridgeCamera(camera);
    if (a.tela === 'poses') setPoseCamera(camera);
    if (a.tela === 'baile') setBaile({ seated: false, camera });
  };

  const play = (a: Activity) => {
    prepare(a, true);
    // Com a câmera já preparada no mapa, a brincadeira começa direto.
    if (bodyMap && session.getSnapshot().phase === 'jogando') go('historia', a.tela);
    else go(a.tela === 'piano' ? 'piano-preparo' : a.tela === 'danca' ? 'danca-preparo' : a.tela === 'eco' ? 'eco-preparo' : a.tela === 'orquestra' ? 'orquestra-preparo' : a.tela === 'maestro' ? 'maestro-preparo' : a.tela === 'folhinha' ? 'folhinha-preparo' : a.tela === 'plantar' ? 'plantar-preparo' : a.tela === 'contar' ? 'contar-preparo' : a.tela === 'tamanho' ? 'tamanho-preparo' : a.tela === 'cores' ? 'cores-preparo' : a.tela === 'formas' ? 'formas-preparo' : a.tela === 'casas' ? 'casas-preparo' : a.tela === 'espelho' ? 'espelho-preparo' : a.tela === 'flor' ? 'flor-preparo' : a.tela === 'ponte' ? 'ponte-preparo' : a.tela === 'poses' ? 'poses-preparo' : a.tela === 'baile' ? 'baile-preparo' : a.tela === 'sons' || a.tela === 'noite' || a.tela === 'alongar' || a.tela === 'luzes' ? a.tela : 'camera');
  };
  const beginPiano = (camera: boolean) => {
    setPiano({ ...piano, camera });
    if (!camera) session.stop();
    go(camera ? 'camera' : 'piano');
  };

  const beginDance = (camera: boolean) => {
    setDance({ ...dance, camera });
    if (!camera) session.stop();
    go(camera ? 'camera' : 'danca');
  };

  const beginEco = (camera: boolean) => {
    setEcoCamera(camera);
    if (!camera) session.stop();
    go(camera ? 'camera' : 'eco');
  };

  const beginOrchestra = (camera: boolean) => {
    setOrchestra({ ...orchestra, camera });
    if (!camera) session.stop();
    go(camera ? 'camera' : 'orquestra');
  };

  const beginMaestro = (camera: boolean) => {
    setMaestroCamera(camera);
    if (!camera) session.stop();
    go(camera ? 'camera' : 'maestro');
  };

  const beginLeaf = (camera: boolean) => {
    setLeafCamera(camera);
    if (!camera) session.stop();
    go(camera ? 'camera' : 'folhinha');
  };

  const beginPlanting = (camera: boolean) => {
    setPlantCamera(camera);
    if (!camera) session.stop();
    go(camera ? 'camera' : 'plantar');
  };

  const beginCounting = (camera: boolean) => {
    setCountCamera(camera);
    if (!camera) session.stop();
    go(camera ? 'camera' : 'contar');
  };

  const beginSizes = (camera: boolean) => {
    setSizeCamera(camera);
    if (!camera) session.stop();
    go(camera ? 'camera' : 'tamanho');
  };

  const beginColors = (camera: boolean) => {
    setColorCamera(camera);
    if (!camera) session.stop();
    go(camera ? 'camera' : 'cores');
  };

  const beginShapes = (camera: boolean) => {
    setShapeCamera(camera);
    if (!camera) session.stop();
    go(camera ? 'camera' : 'formas');
  };

  const beginHomes = (camera: boolean) => {
    setHomeCamera(camera);
    if (!camera) session.stop();
    go(camera ? 'camera' : 'casas');
  };

  const beginMirror = (camera: boolean) => {
    setMirror({ ...mirror, camera });
    if (!camera) session.stop();
    go(camera ? 'camera' : 'espelho');
  };

  const beginBaile = (camera: boolean) => {
    setBaile({ ...baile, camera });
    if (!camera) session.stop();
    go(camera ? 'camera' : 'baile');
  };

  const beginFlower = (camera: boolean) => {
    setFlowerCamera(camera);
    if (!camera) session.stop();
    go(camera ? 'camera' : 'flor');
  };

  const beginBridge = (camera: boolean) => {
    setBridgeCamera(camera);
    if (!camera) session.stop();
    go(camera ? 'camera' : 'ponte');
  };

  const beginPoses = (camera: boolean) => {
    setPoseCamera(camera);
    if (!camera) session.stop();
    go(camera ? 'camera' : 'poses');
  };

  // Passeio: uma brincadeira acaba, a raposa anuncia a próxima, e ela começa.
  const beginTour = (camera: boolean, laps: number) => {
    const ready = bodyMap && session.getSnapshot().phase === 'jogando';
    setTour({ route: new TourSession(TOUR_LAPS, lap, laps, camera ? [] : NEED_CAMERA), camera, scene: 'entre', hello: 'passeio.comeco', quiet: false });
    setActivity('passeio');
    setBodyMap(false);
    if (!camera) session.stop();
    go(camera && !ready ? 'camera' : 'passeio');
  };
  const startInTour = (a: Activity) => {
    if (!tour) return;
    tour.route.start(a.id);
    prepare(a, tour.camera);
    go('historia', a.tela);
  };
  const nextInTour = (invited: boolean) => {
    if (!tour) return;
    const last = tour.route.state.now;
    const scene = tour.route.finish();
    if (!scene) return;
    if (scene !== 'entre') {
      const at = tour.route.state.lap;
      setLap(at);
      void saveLap(at);
    }
    setTour({ ...tour, scene, hello: invited ? 'passeio.outra' : tour.hello === 'passeio.proxima' ? 'passeio.mais' : 'passeio.proxima', quiet: scene === 'fim' && last !== null && activityById(last).tela === 'noite' });
    go('passeio');
  };
  const tourWithoutCamera = () => {
    if (!tour) return;
    tour.route.block(NEED_CAMERA);
    session.stop();
    setTour({ ...tour, camera: false, scene: 'entre' });
    go('passeio');
  };
  const nextRef = useRef(nextInTour);
  nextRef.current = nextInTour;
  const tourEnd = useMemo(() => ({ onEnd: () => nextRef.current(false), onStep: () => watch.stepped() }), [watch]);

  const chooseByBody = (on: boolean) => {
    if (on) {
      setActivity('mapa');
      return go('camera');
    }
    setBodyMap(false);
    session.stop();
  };

  // Endereço direto digitado com o jogo já aberto: o navegador não recarrega a página.
  useEffect(() => {
    const changed = () => {
      const to = LINKABLE[location.hash];
      if (to) go(to);
    };
    window.addEventListener('hashchange', changed);
    return () => window.removeEventListener('hashchange', changed);
  }, [go]);
  useEffect(() => enableBackKey(() => {
    if (['abertura', 'passeio', 'historia', 'movimentos', 'piano', 'danca', 'eco', 'orquestra', 'maestro', 'folhinha', 'plantar', 'contar', 'tamanho', 'cores', 'formas', 'casas', 'flor', 'ponte', 'espelho', 'poses', 'baile', 'sons', 'noite', 'alongar', 'luzes'].includes(screen)) return false;
    if (screen === 'mapa' && place) {
      setPlace(null);
      return true;
    }
    go('abertura');
    return true;
  }), [screen, go, place]);

  // Aba escondida nas outras telas de câmera: apaga a câmera e volta ao começo. Na história e no treino, vira pausa.
  useEffect(() => {
    const hidden = () => {
      if (!document.hidden) return;
      if (screen === 'calibracao') go('abertura');
      if (screen === 'laboratorio') session.stop();
      if (screen === 'mapa') {
        setBodyMap(false);
        session.stop();
      }
    };
    document.addEventListener('visibilitychange', hidden);
    return () => document.removeEventListener('visibilitychange', hidden);
  }, [screen, session, go]);

  // Impede o computador de apagar a tela no meio da brincadeira.
  useEffect(() => {
    if (!(WITH_CAMERA.includes(screen) || screen === 'camera-da-tv' || screen === 'sons' || screen === 'noite' || screen === 'alongar' || screen === 'luzes') || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let left = false;
    navigator.wakeLock.request('screen').then((l) => (left ? void l.release() : (lock = l)), () => {});
    return () => {
      left = true;
      void lock?.release();
    };
  }, [screen]);

  const touring = tour !== null;
  const finish = useCallback((r: StepResult[]) => {
    if (touring) return nextRef.current(false);
    setResults(r);
    go('fim');
  }, [go, touring]);

  // Espera os ajustes guardados, para uma leitura atrasada nunca desfazer uma escolha.
  if (!settings) return null;
  const change = (s: Settings) => {
    setSettings(s);
    void saveSettings(s);
  };
  const props = { session, settings, go, change, link, tour: tour ? tourEnd : undefined };
  const current = tour?.route.state.now ?? null;
  return (
    <>
      {screen === 'abertura' && <Opening {...props} />}
      {screen === 'camera' && <CameraPermission {...props} />}
      {screen === 'calibracao' && <Calibration {...props} />}
      {screen === 'historia' && <Story {...props} episode={episode} onFinish={finish} />}
      {screen === 'movimentos' && <Movements {...props} onFinish={finish} />}
      {screen === 'mapa' && <Forest {...props} place={place} setPlace={setPlace} play={play} spot={spot} setSpot={(id) => setSpot({ id, onward: false })} body={bodyMap} setBody={chooseByBody} />}
      {screen === 'piano-preparo' && <PianoSetup {...props} garden={piano.mode === 'jardim'} guided={piano.mode === 'guiado'} song={piano.song} setSong={(song) => setPiano({ ...piano, song })} begin={beginPiano} />}
      {screen === 'piano' && <Piano {...props} mode={piano.mode} song={piano.song} camera={piano.camera} />}
      {screen === 'danca-preparo' && <DanceSetup {...props} dance={dance} setDance={setDance} begin={beginDance} />}
      {screen === 'danca' && <Dance {...props} options={dance} />}
      {screen === 'eco-preparo' && <EcoSetup {...props} begin={beginEco} />}
      {screen === 'eco' && <Eco {...props} camera={ecoCamera} />}
      {screen === 'orquestra-preparo' && <OrchestraSetup {...props} together={orchestra.together} setTogether={(together) => setOrchestra({ ...orchestra, together })} begin={beginOrchestra} />}
      {screen === 'orquestra' && <Orchestra {...props} together={orchestra.together} camera={orchestra.camera} />}
      {screen === 'maestro-preparo' && <MaestroSetup {...props} begin={beginMaestro} />}
      {screen === 'maestro' && <Maestro {...props} camera={maestroCamera} />}
      {screen === 'folhinha-preparo' && <LeafSetup {...props} begin={beginLeaf} />}
      {screen === 'folhinha' && <Leaf {...props} camera={leafCamera} />}
      {screen === 'plantar-preparo' && <PlantingSetup {...props} begin={beginPlanting} />}
      {screen === 'plantar' && <Planting {...props} camera={plantCamera} />}
      {screen === 'contar-preparo' && <CountingSetup {...props} begin={beginCounting} />}
      {screen === 'contar' && <Counting {...props} camera={countCamera} />}
      {screen === 'tamanho-preparo' && <SizesSetup {...props} begin={beginSizes} />}
      {screen === 'tamanho' && <Sizes {...props} camera={sizeCamera} />}
      {screen === 'cores-preparo' && <ColorsSetup {...props} begin={beginColors} />}
      {screen === 'cores' && <Colors {...props} which="cores" camera={colorCamera} />}
      {screen === 'formas-preparo' && <ShapesSetup {...props} begin={beginShapes} />}
      {screen === 'formas' && <Colors {...props} which="formas" camera={shapeCamera} />}
      {screen === 'casas-preparo' && <HomesSetup {...props} begin={beginHomes} />}
      {screen === 'casas' && <Colors {...props} which="casas" camera={homeCamera} />}
      {screen === 'espelho-preparo' && <MirrorSetup {...props} seated={mirror.seated} setSeated={(seated) => setMirror({ ...mirror, seated })} begin={beginMirror} />}
      {screen === 'espelho' && <Mirror {...props} seated={mirror.seated} camera={mirror.camera} />}
      {screen === 'flor-preparo' && <FlowerSetup {...props} begin={beginFlower} />}
      {screen === 'flor' && <Flower {...props} camera={flowerCamera} />}
      {screen === 'ponte-preparo' && <BridgeSetup {...props} begin={beginBridge} />}
      {screen === 'ponte' && <Bridge {...props} camera={bridgeCamera} />}
      {screen === 'poses-preparo' && <PosesSetup {...props} begin={beginPoses} />}
      {screen === 'poses' && <Poses {...props} camera={poseCamera} />}
      {screen === 'baile-preparo' && <BaileSetup {...props} seated={baile.seated} setSeated={(seated) => setBaile({ ...baile, seated })} begin={beginBaile} />}
      {screen === 'baile' && <Baile {...props} seated={baile.seated} camera={baile.camera} />}
      {screen === 'sons' && <NatureSounds {...props} />}
      {screen === 'noite' && <GoodNight {...props} />}
      {screen === 'alongar' && <Stretch {...props} />}
      {screen === 'luzes' && <DuskLights {...props} />}
      {screen === 'passeio-preparo' && <TourSetup {...props} lap={lap} begin={beginTour} />}
      {tour && <TourGuard session={session} watch={watch} playing={current ? activityById(current) : null} next={nextInTour} leave={() => go('mapa')} />}
      {screen === 'passeio' && tour && <Tour {...props} scene={tour.scene} hello={tour.hello} quiet={tour.quiet} camera={tour.camera} options={tour.route.state.options.map(activityById)} start={startInTour} onward={() => setTour({ ...tour, scene: 'entre', hello: 'passeio.proxima' })} />}
      {screen === 'fim' && <Finish {...props} results={results} />}
      {screen === 'ajustes' && <SettingsScreen {...props} onChange={change} onPractice={() => { setActivity('movimentos'); go('camera'); }} />}
      {screen === 'diagnostico' && <DiagnosticsScreen {...props} />}
      {screen === 'laboratorio' && <LabScreen {...props} />}
      {screen === 'camera-da-tv' && <CameraForTv {...props} />}
      {screen === 'mapa' && bodyMap && <ProblemOverlay {...props} other={{ label: 'Escolher com o controle', run: () => chooseByBody(false) }} />}
      {WITH_CAMERA.includes(screen) && <ProblemOverlay {...props} other={screen === 'laboratorio' ? null
        : tour ? { label: 'Seguir sem câmera', run: tourWithoutCamera }
        : activity === 'piano' ? { label: 'Tocar com o controle', run: () => beginPiano(false) }
          : activity === 'danca' ? { label: 'Dançar sem câmera', run: () => beginDance(false) }
            : activity === 'eco' ? { label: 'Responder com o controle', run: () => beginEco(false) }
              : activity === 'orquestra' ? { label: 'Tocar com o controle', run: () => beginOrchestra(false) }
                : activity === 'maestro' ? { label: 'Comandar com o controle', run: () => beginMaestro(false) }
                  : activity === 'folhinha' ? { label: 'Descansar sem câmera', run: () => beginLeaf(false) }
                    : activity === 'plantar' ? { label: 'Plantar com o controle', run: () => beginPlanting(false) }
                    : activity === 'contar' ? { label: 'Contar com o controle', run: () => beginCounting(false) }
                    : activity === 'tamanho' ? { label: 'Brincar com o controle', run: () => beginSizes(false) }
                    : activity === 'cores' ? { label: 'Passear com o controle', run: () => beginColors(false) }
                    : activity === 'formas' ? { label: 'Procurar com o controle', run: () => beginShapes(false) }
                    : activity === 'casas' ? { label: 'Levar com o controle', run: () => beginHomes(false) }
                    : activity === 'espelho' ? { label: 'Brincar com o controle', run: () => beginMirror(false) }
                    : activity === 'flor' ? { label: 'Brincar com o controle', run: () => beginFlower(false) }
                    : activity === 'ponte' ? { label: 'Brincar com o controle', run: () => beginBridge(false) }
                    : activity === 'poses' ? { label: 'Brincar com o controle', run: () => beginPoses(false) }
                    : activity === 'baile' ? { label: 'Dançar sem câmera', run: () => beginBaile(false) } : null} />}
    </>
  );
}
