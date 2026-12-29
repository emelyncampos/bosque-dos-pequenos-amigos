import { useEffect, useState } from 'react';
import { narrator } from '../audio/narrator';
import { Button, type ScreenProps } from '../app/screens/common';
import { listCameras, type VideoMode } from '../camera/camera';
import type { Settings } from '../storage/settings';

declare const __VERSAO__: string;
const VERSION = __VERSAO__ && new Date(__VERSAO__).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' });

export function SettingsScreen({ settings, go, onChange, onPractice, link }: ScreenProps & { onChange: (s: Settings) => void; onPractice: () => void }) {
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
  useEffect(() => void listCameras().then(setCameras, () => {}), []);
  const set = (patch: Partial<Settings>) => onChange({ ...settings, ...patch });
  const named = cameras.filter((c) => c.deviceId && c.label);
  return (
    <main className="tela pagina">
      <h1>Ajustes do adulto</h1>
      <div className="campos">
        <label>Falas
          <select value={settings.narration ? 'sim' : 'nao'} onChange={(e) => set({ narration: e.target.value === 'sim' })}>
            <option value="sim">Ligadas</option><option value="nao">Desligadas</option>
          </select>
        </label>
        <label>Volume das falas
          <input type="range" min={0} max={1} step={0.1} value={settings.volume}
            onChange={(e) => set({ volume: Number(e.target.value) })} onPointerUp={() => narrator.say('abertura')} />
        </label>
        <label>Facilidade dos movimentos
          <select value={settings.minAssist} onChange={(e) => set({ minAssist: Number(e.target.value) as Settings['minAssist'] })}>
            <option value={0}>Padrão</option><option value={1}>Mais fácil</option><option value={2}>Bem mais fácil</option>
          </select>
        </label>
        <label>Onde está a câmera
          <select value={settings.cameraPlace} onChange={(e) => set({ cameraPlace: e.target.value as Settings['cameraPlace'] })}>
            <option value="auto">Automático</option><option value="aqui">Neste aparelho</option><option value="outro">Em outro aparelho, por Wi-Fi</option>
          </select>
          <span className="miudo">{link ? 'A câmera fica em um computador, que manda só os movimentos.' : 'Este aparelho usa a própria câmera.'}</span>
        </label>
        {!link && <><label>Câmera
          <select value={settings.cameraId ?? ''} onChange={(e) => set({ cameraId: e.target.value || null })}>
            <option value="">Escolha automática</option>
            {named.map((c) => <option key={c.deviceId} value={c.deviceId}>{c.label}</option>)}
          </select>
          {named.length === 0 && <span className="miudo">Os nomes aparecem depois que a câmera for permitida uma vez.</span>}
        </label>
        <label>Imagem da câmera
          <select value={settings.videoMode} onChange={(e) => set({ videoMode: e.target.value as VideoMode })}>
            <option value="auto">Automática (720p a 30)</option><option value="720p60">720p a 60</option><option value="1080p30">1080p a 30</option>
          </select>
        </label>
        <label>Outra pessoa na sala
          <select value={settings.followOneChild ? 'sim' : 'nao'} onChange={(e) => set({ followOneChild: e.target.value === 'sim' })}>
            <option value="sim">Continuar seguindo a mesma criança</option><option value="nao">Só a criança na sala (mais leve)</option>
          </select>
        </label>
        <label>Espelho durante o jogo
          <select value={settings.showVideo ? 'sim' : 'nao'} onChange={(e) => set({ showVideo: e.target.value === 'sim' })}>
            <option value="nao">Só o desenho do corpo</option><option value="sim">Imagem da câmera</option>
          </select>
        </label></>}
      </div>
      <section className="privacidade">
        <h2>Privacidade</h2>
        <p>A imagem é lida só no aparelho da câmera e descartada na hora. Quando a câmera fica em outro aparelho, a TV recebe só os movimentos, pela internet, e nada disso é guardado. O jogo não grava vídeo, não reconhece rostos, não tem conta, anúncio nem compra. Só estes ajustes e o código da TV ficam guardados.</p>
      </section>
      <div className="linha">
        <Button focus onClick={() => go('abertura')}>Pronto</Button>
        <Button kind="secundario" onClick={() => go('diagnostico')}>Diagnóstico deste aparelho</Button>
        <Button kind="secundario" onClick={() => { narrator.prepare(); onPractice(); }}>Treinar os movimentos</Button>
        <Button kind="secundario" onClick={() => go('laboratorio')}>Laboratório de movimentos</Button>
        <Button kind="secundario" onClick={() => go('mapa')}>Visitar o bosque maior (em teste)</Button>
        {!link && <Button kind="secundario" onClick={() => go('camera-da-tv')}>Ser a câmera da TV</Button>}
      </div>
      {VERSION && <p>Versão de {VERSION}</p>}
    </main>
  );
}
