import { useSyncExternalStore } from 'react';
import { isSimulated } from '../../engine/bodySession';
import { assetUrl, sceneStyle } from '../../components/AssetSlot';
import { narrator } from '../../audio/narrator';
import { cameraAddress, spacedCode } from '../../link/pairing';
import type { DeviceLink } from '../../link/deviceLink';
import { Button, type ScreenProps } from './common';

/** Tela do adulto: explica, e só então a câmera pode acender. */
export function CameraPermission(props: ScreenProps) {
  return props.link ? <RemoteCamera {...props} link={props.link} /> : <OwnCamera {...props} />;
}

function OwnCamera({ session, settings, go }: ScreenProps) {
  const begin = () => {
    narrator.say('abertura');
    void session.start(settings, { recalibrate: true });
    go('calibracao');
  };
  return (
    <main className="tela preparo" style={sceneStyle('cenario.casinha-dentro')}>
      <section className="cartao">
        <h1>Prepare a câmera</h1>
        <p className="sub">Deixe espaço livre. Mostre o corpo inteiro.</p>
        <ul className="lista-preparo">
          <li>Livre 2 metros na frente da TV, sem tapete solto nem quinas.</li>
          <li>Câmera na altura da TV, com folga acima da cabeça da criança.</li>
          <li>Luz acesa e nenhuma janela clara atrás dela.</li>
          <li>Na preparação, só a criança na frente da câmera.</li>
        </ul>
        <p className="privacidade">A imagem é lida só neste aparelho. Nada é gravado nem enviado, e a câmera apaga nas pausas e no fim.</p>
        <div className="linha">
          <Button focus onClick={begin}>{isSimulated() ? 'Usar o simulador' : 'Ligar a câmera'}</Button>
          <Button kind="secundario" onClick={() => go('abertura')}>Voltar</Button>
        </div>
      </section>
      <div className="quadro" aria-hidden="true"><img src={assetUrl('crianca.parada') ?? undefined} alt="" /></div>
      <img className="companhia" src={assetUrl('raposa.corpo.falando') ?? undefined} alt="" />
    </main>
  );
}

/** Na TV: mostra como ligar o aparelho da câmera e espera por ele. */
function RemoteCamera({ session, settings, go, link }: ScreenProps & { link: DeviceLink }) {
  const { phase, code } = useSyncExternalStore(link.subscribe, link.getStatus);
  const ready = phase === 'ligada';
  const begin = () => {
    narrator.say('abertura');
    void session.start(settings, { recalibrate: true });
    go('calibracao');
  };
  return (
    <main className="tela preparo" style={sceneStyle('cenario.casinha-dentro')}>
      <section className="cartao" data-ligada={ready}>
        <h1>{ready ? 'Câmera conectada' : 'Ligue a câmera'}</h1>
        {ready ? (
          <ul className="lista-preparo">
            <li>Computador perto da TV, com a câmera virada para a criança.</li>
            <li>Livre 2 metros na frente da TV, sem tapete solto nem quinas.</li>
            <li>Luz acesa e nenhuma janela clara atrás dela.</li>
            <li>Na preparação, só a criança na frente da câmera.</li>
          </ul>
        ) : (
          <>
            <ol className="lista-preparo">
              <li>No computador, abra no Chrome:<br /><strong>{cameraAddress(location)}</strong></li>
              <li>Digite este código e clique em “Conectar à TV”:</li>
            </ol>
            <p className="codigo" aria-label="Código">{code ? spacedCode(code) : '…'}</p>
            <p aria-live="polite">{phase === 'trocada' ? 'O jogo está aberto em outra janela desta TV.' : phase === 'esperando' ? 'Esperando a câmera…' : 'Conectando…'}</p>
          </>
        )}
        <p className="privacidade">A imagem é lida só no computador. Para a TV vêm só os movimentos. Nada é gravado, e a câmera apaga nas pausas e no fim.</p>
        <div className="linha">
          {ready && <Button key="comecar" focus onClick={begin}>Começar a brincadeira</Button>}
          <Button key="voltar" kind="secundario" focus={!ready} onClick={() => go('abertura')}>Voltar</Button>
        </div>
      </section>
      <div className="quadro" aria-hidden="true"><img src={assetUrl('crianca.parada') ?? undefined} alt="" /></div>
      <img className="companhia" src={assetUrl('raposa.corpo.falando') ?? undefined} alt="" />
    </main>
  );
}
