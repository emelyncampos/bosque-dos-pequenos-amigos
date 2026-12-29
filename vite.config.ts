import { execSync } from 'node:child_process';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

/**
 * Trava de privacidade: o navegador recusa qualquer conexão para fora do próprio endereço do jogo.
 * Mesmo que uma biblioteca tente enviar algo, não sai deste aparelho.
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "media-src 'self' blob: mediastream:",
  "connect-src 'self'",
  "worker-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ');

const privacyLock: Plugin = {
  name: 'trava-de-privacidade',
  apply: 'build',
  transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' }],
};

/** No computador, a ponte entre TV e câmera roda à parte (npm run ponte). Na internet, é functions/ligacao/. */
const ponte = { '/ligacao': { target: 'http://127.0.0.1:4174', ws: true, changeOrigin: false } };

/** Artes, vozes e motor, que o jogo guarda aos poucos depois de abrir (src/app/update.ts). */
const keepList: Plugin = {
  name: 'lista-para-guardar',
  apply: 'build',
  generateBundle(_, bundle) {
    const media = Object.keys(bundle).filter((f) => /^assets\/.*\.(webp|png|jpg|svg|mp3)$/.test(f)).sort();
    const engine = ['mediapipe/vision_wasm_internal.js', 'mediapipe/vision_wasm_internal.wasm', 'models/pose_landmarker_lite.task'];
    this.emitFile({ type: 'asset', fileName: 'guardar.json', source: JSON.stringify([...media, ...engine]) });
  },
};

/** Data da versão, mostrada nos ajustes para conferir se a TV e o Mac estão iguais. */
const builtFrom = () => {
  try {
    return execSync('git log -1 --format=%cI', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return '';
  }
};

/** O site responde a página inicial quando um arquivo não existe. Ela não pode ser guardada como se fosse arte ou voz. */
const onlyRealFiles = {
  cacheWillUpdate: async ({ response }: { response: Response }) =>
    response.status === 200 && !(response.headers.get('content-type') || '').includes('text/html') ? response : null,
};

export default defineConfig({
  define: { __VERSAO__: JSON.stringify(builtFrom()) },
  server: { proxy: ponte },
  preview: { proxy: ponte },
  // Navegadores de TV são antigos: o código sai compatível para ao menos o diagnóstico abrir.
  build: { target: 'chrome76' },
  plugins: [
    react(),
    privacyLock,
    keepList,
    VitePWA({
      // Quem decide a hora de trocar de versão é src/app/update.ts: nunca no meio da brincadeira.
      registerType: 'prompt',
      injectRegister: false,
      includeManifestIcons: false,
      manifest: {
        name: 'O Bosque dos Pequenos Amigos',
        short_name: 'Bosque',
        lang: 'pt-BR',
        start_url: '/',
        display: 'fullscreen',
        orientation: 'any',
        background_color: '#eae3d4',
        theme_color: '#eae3d4',
        icons: [
          { src: '/icons/icone-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icone-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/icone-recorte-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // A versão só troca depois de baixar tudo o que está aqui. Por isso entra só o código: com artes e vozes, a TV nunca terminava.
        globPatterns: ['**/*.{js,woff2,css,html}'],
        globIgnores: ['mediapipe/**', 'resgate.js'],
        importScripts: ['/resgate.js'],
        runtimeCaching: [
          { urlPattern: /\/assets\/.*\.(?:webp|png|jpg|svg|mp3)$/, handler: 'CacheFirst', options: { cacheName: 'artes-e-vozes', plugins: [onlyRealFiles] } },
          // Estes endereços não mudam com o conteúdo. Ao trocar o motor ou o modelo, troque também o nome, aqui e em update.ts.
          { urlPattern: /\/(?:mediapipe|models)\/[^?]+$/, handler: 'CacheFirst', options: { cacheName: 'motor-1', plugins: [onlyRealFiles] } },
        ],
        clientsClaim: true,
        navigateFallback: 'index.html',
      },
    }),
  ],
});
