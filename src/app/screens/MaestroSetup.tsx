import { sceneStyle } from '../../components/AssetSlot';
import { Button, type ScreenProps } from './common';

/** O adulto prepara o espaço e escolhe como a criança vai comandar a orquestra. */
export function MaestroSetup({ go, begin }: ScreenProps & { begin: (camera: boolean) => void }) {
  return (
    <main className="tela preparo" style={sceneStyle('cenario.clareira-musical')}>
      <section className="cartao preparo-piano">
        <h1>Prepare o concerto</h1>
        <ul className="lista-preparo">
          <li>Braços para cima chamam os amigos para tocar. Braços para baixo deixam a música baixinha, até parar.</li>
          <li>Não precisa ficar com os braços no alto: a música continua um pouco depois que eles descem.</li>
          <li>Pode brincar de pé ou sentada, com espaço livre dos lados.</li>
          <li>No controle, a seta para cima chama a música e a seta para baixo abaixa.</li>
        </ul>
        <div className="linha">
          <Button focus onClick={() => begin(true)}>Comandar com os braços</Button>
          <Button kind="secundario" onClick={() => begin(false)}>Comandar com o controle, sem câmera</Button>
          <Button kind="secundario" onClick={() => go('mapa')}>Voltar</Button>
        </div>
      </section>
    </main>
  );
}
