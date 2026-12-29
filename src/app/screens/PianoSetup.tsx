import { sceneStyle } from '../../components/AssetSlot';
import type { Settings } from '../../storage/settings';
import { SONGS, type SongId } from './Piano';
import { Button, type ScreenProps } from './common';

/** O adulto prepara o espaço e escolhe como a criança vai tocar. */
export function PianoSetup({ settings, change, go, begin, garden, guided, song, setSong }: ScreenProps & { garden: boolean; guided: boolean; song: SongId; setSong: (s: SongId) => void; begin: (camera: boolean) => void }) {
  return (
    <main className="tela preparo" style={sceneStyle('cenario.clareira-musical')}>
      <section className="cartao preparo-piano">
        <h1>{garden ? 'Prepare o jardim' : 'Prepare o piano'}</h1>
        <ul className="lista-preparo">
          <li>Chão livre, firme e seco, longe da TV e dos móveis. Nada de papel ou tapete solto.</li>
          <li>Com a câmera, a criança inclina o corpo para um lado, e a menina da tela vai para a pedra daquele lado. A pedra acende e toca.</li>
          {garden && <li>Cada pisada toca uma nota e faz nascer uma flor. Não há certo nem errado, e a brincadeira se despede sozinha em dois minutos.</li>}
          {guided && <li>A pedra que brilha espera a criança. Cada pulo ou pisada nela toca a próxima nota, sem hora certa, e no fim a música toca inteira.</li>}
          <li>Para tocar de novo na mesma pedra, é só pisar ou pular no lugar. Um passo para o lado também vale.</li>
        </ul>
        {guided && (
          <label>Qual música
            <select value={song ?? ''} onChange={(e) => setSong(e.target.value || null)}>
              {SONGS.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}
              <option value="">Trechinhos: o amigo mostra, a criança repete</option>
            </select>
          </label>
        )}
        <label>Quantas teclas
          <select value={settings.pianoKeys} onChange={(e) => change({ ...settings, pianoKeys: Number(e.target.value) as Settings['pianoKeys'] })}>
            <option value={2}>2 teclas, para começar</option><option value={3}>3 teclas</option><option value={4}>4 teclas</option>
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
