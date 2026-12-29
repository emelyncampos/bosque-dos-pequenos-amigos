import { assetUrl, sceneStyle, type AssetId } from '../../components/AssetSlot';
import { narrator } from '../../audio/narrator';
import { enterFullscreen } from '../tv';
import { ArtButton, Button, SoundButton, type ScreenProps } from './common';

const FRIENDS: readonly AssetId[] = [
  'raposa.corpo.rindo', 'personagem.ourico.tres-quartos', 'personagem.coelhinha.tres-quartos', 'personagem.ursinho.tres-quartos',
];

export function Opening({ go, settings, change }: ScreenProps) {
  const logo = assetUrl('interface.logo');
  return (
    <main className="tela abertura" style={sceneStyle('interface.fundo-abertura', false)}>
      <h1 className="logo">{logo ? <img src={logo} alt="O Bosque dos Pequenos Amigos" /> : 'O Bosque dos Pequenos Amigos'}</h1>
      <div className="amigos" aria-hidden="true">
        {FRIENDS.map((id) => <img key={id} src={assetUrl(id) ?? undefined} alt="" />)}
      </div>
      <ArtButton art="botao.comecar" label="Começar" focus onClick={() => { enterFullscreen(); narrator.prepare(); go('camera'); }} />
      <Button kind="secundario" onClick={() => { enterFullscreen(); narrator.prepare(); go('mapa'); }}>Visitar o bosque</Button>
      <div className="canto-direito"><SoundButton settings={settings} change={change} /></div>
      <div className="canto-esquerdo"><Button kind="discreto" onClick={() => go('ajustes')}>Ajustes do adulto</Button></div>
    </main>
  );
}
