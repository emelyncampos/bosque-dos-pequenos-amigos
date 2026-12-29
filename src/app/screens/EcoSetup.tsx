import { sceneStyle } from '../../components/AssetSlot';
import { Button, type ScreenProps } from './common';

/** O adulto prepara o espaço e escolhe como a criança vai responder. */
export function EcoSetup({ go, begin }: ScreenProps & { begin: (camera: boolean) => void }) {
  return (
    <main className="tela preparo" style={sceneStyle('cenario.clareira-musical')}>
      <section className="cartao preparo-piano">
        <h1>Prepare o eco</h1>
        <ul className="lista-preparo">
          <li>Chão livre, firme e seco, longe da TV e dos móveis.</li>
          <li>O porco-espinho toca uma ou duas batidas, e a criança responde.</li>
          <li>Com a câmera, vale bater o pé, pular ou levantar uma das mãos, em qualquer lugar. Sentada, é só levantar a mão.</li>
        </ul>
        <div className="linha">
          <Button focus onClick={() => begin(true)}>Responder com o corpo</Button>
          <Button kind="secundario" onClick={() => begin(false)}>Responder com o controle, sem câmera</Button>
          <Button kind="secundario" onClick={() => go('mapa')}>Voltar</Button>
        </div>
      </section>
    </main>
  );
}
