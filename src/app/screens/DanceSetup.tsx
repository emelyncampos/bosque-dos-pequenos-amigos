import { sceneStyle } from '../../components/AssetSlot';
import { Button, type ScreenProps } from './common';
import type { DanceOptions } from './Dance';

/** O adulto prepara o espaço e escolhe como a criança vai dançar. */
export function DanceSetup({ go, dance, setDance, begin }: ScreenProps & { dance: DanceOptions; setDance: (d: DanceOptions) => void; begin: (camera: boolean) => void }) {
  const statue = dance.script === 'estatua';
  const animals = dance.script === 'bichinhos';
  return (
    <main className="tela preparo" style={sceneStyle(animals ? 'cenario.caminho' : 'cenario.clareira-musical')}>
      <section className="cartao preparo-piano">
        <h1>{animals ? 'Prepare os bichinhos' : statue ? 'Prepare a estátua' : 'Prepare a dança'}</h1>
        <ul className="lista-preparo">
          <li>Chão livre, firme e seco, longe da TV e dos móveis.</li>
          <li>{animals ? 'Um bichinho de cada vez vem para a frente, e a criança imita no lugar. Os pulinhos são só para quem quiser.' : statue ? 'A música toca e a criança dança como quiser. Quando a música para, todos ficam parados.' : 'A criança imita os passos no lugar. Os pulinhos são só para quem quiser.'}</li>
          <li>A câmera é opcional: com ela, a menina da tela acompanha a criança.</li>
        </ul>
        {!statue && (
          <>
            <label>Como começar
              <select value={dance.learn ? 'aprender' : 'dancar'} onChange={(e) => setDance({ ...dance, learn: e.target.value === 'aprender' })}>
                <option value="aprender">{animals ? 'Conhecendo cada bichinho' : 'Aprendendo os passinhos'}</option><option value="dancar">Direto na música</option>
              </select>
            </label>
            <label>{animals ? 'Como brincar' : 'Como dançar'}
              <select value={dance.seated ? 'sentada' : 'de-pe'} onChange={(e) => setDance({ ...dance, seated: e.target.value === 'sentada' })}>
                <option value="de-pe">De pé</option><option value="sentada">Sentada, só com os braços e o corpo</option>
              </select>
            </label>
          </>
        )}
        <div className="linha">
          <Button focus onClick={() => begin(true)}>{animals ? 'Brincar com a câmera' : 'Dançar com a câmera'}</Button>
          <Button kind="secundario" onClick={() => begin(false)}>{animals ? 'Brincar sem câmera' : 'Dançar sem câmera'}</Button>
          <Button kind="secundario" onClick={() => go('mapa')}>Voltar</Button>
        </div>
      </section>
    </main>
  );
}
