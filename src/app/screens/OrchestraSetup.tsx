import { sceneStyle } from '../../components/AssetSlot';
import type { Together } from '../../engine/orchestraSession';
import type { Settings } from '../../storage/settings';
import { Button, type ScreenProps } from './common';

/** O adulto prepara o espaço e escolhe quantos instrumentos há e quantos tocam juntos. */
export function OrchestraSetup({ settings, change, go, begin, together, setTogether }: ScreenProps & {
  together: Together; setTogether: (n: Together) => void; begin: (camera: boolean) => void;
}) {
  return (
    <main className="tela preparo" style={sceneStyle('cenario.clareira-musical')}>
      <section className="cartao preparo-piano">
        <h1>Prepare a orquestra</h1>
        <ul className="lista-preparo">
          <li>Chão livre, firme e seco, longe da TV e dos móveis. O corpo inteiro precisa aparecer na câmera.</li>
          <li>A criança inclina o corpo para um lado, e a menina da tela vai para a pedra daquele lado e chama o amigo para tocar. Abaixar faz silêncio, e o botão Silêncio também.</li>
        </ul>
        <label>Quantos instrumentos
          <select value={settings.pianoKeys} onChange={(e) => change({ ...settings, pianoKeys: Number(e.target.value) as Settings['pianoKeys'] })}>
            <option value={2}>2 instrumentos, para começar</option><option value={3}>3 instrumentos</option><option value={4}>4 instrumentos</option>
          </select>
        </label>
        <label>Quantos tocam juntos
          <select value={together} onChange={(e) => setTogether(Number(e.target.value) as Together)}>
            <option value={1}>Um de cada vez, para começar</option><option value={2}>Até 2 juntos</option><option value={3}>Até 3 juntos</option>
          </select>
        </label>
        <div className="linha">
          <Button focus onClick={() => begin(true)}>Tocar com o corpo</Button>
          <Button kind="secundario" onClick={() => begin(false)}>Tocar com o controle, sem câmera</Button>
          <Button kind="secundario" onClick={() => go('mapa')}>Voltar</Button>
        </div>
      </section>
    </main>
  );
}
