import { useEffect } from 'react';
import { registerSW } from 'virtual:pwa-register';

/**
 * Versão nova do jogo. Ela baixa por trás e só entra numa tela parada, como a abertura:
 * nunca recarrega no meio da brincadeira nem enquanto o adulto digita o código.
 */
let calmScreens = 0;
let apply: (() => void) | null = null;

const CHECK_MS = 20 * 60_000;
/** Às vezes o navegador deixa a troca parada, sem motivo. Reabrir a página destrava. */
const STUCK_MS = 4000;

const applyIfCalm = () => {
  if (calmScreens === 0 || !apply) return;
  const run = apply;
  apply = null;
  run();
};
const whenCalm = (action: () => void) => {
  apply = action;
  applyIfCalm();
};

/** A página reaberta para destravar ainda é a antiga: com a versão nova no comando, reabre mais uma vez, e só. */
async function finishSwitch() {
  if (!(history.state as { trocando?: boolean } | null)?.trocando) return;
  history.replaceState(null, '');
  const { waiting } = await navigator.serviceWorker.ready;
  if (!waiting) whenCalm(() => location.reload());
}

export function startUpdates() {
  if ('serviceWorker' in navigator) void finishSwitch();
  const activate = registerSW({
    immediate: true,
    onNeedRefresh: () => whenCalm(() => {
      // Na primeira visita a biblioteca não avisa a troca, então a página escuta o navegador direto.
      navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
      void activate();
      setTimeout(() => whenCalm(() => {
        history.replaceState({ trocando: true }, '');
        location.reload();
      }), STUCK_MS);
    }),
    // Pode ter sido outra aba que ativou a versão: esta também só recarrega quando estiver parada.
    onNeedReload: () => whenCalm(() => location.reload()),
    onRegisteredSW: (_url, registration) => {
      if (registration) void keepForOffline(registration);
      // A página da câmera fica aberta e à vista por horas: procura versão nova de tempos em tempos.
      setInterval(() => registration?.update().catch(() => {}), CHECK_MS);
      // Na TV, o aplicativo pode passar dias aberto por trás. Ao voltar, procura versão nova.
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) registration?.update().catch(() => {});
      });
    },
  });
}

const MEDIA = 'artes-e-vozes';
const ENGINE = 'motor-1';
const SPARE_BYTES = 20_000_000;

const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

/**
 * Guarda artes, vozes e motor aos poucos, para jogar sem internet. Um arquivo por vez, só com a tela parada, e nada aqui
 * impede o jogo: se faltar espaço ou rede, ele busca na hora o que precisar e tenta guardar de novo na próxima abertura.
 * Primeiro vem a versão nova: enquanto o service worker trabalha, o navegador adia a troca. Por isso o pedido leva
 * "?guardar", que ele deixa passar direto, e quem guarda é a página.
 */
async function keepForOffline(registration: ServiceWorkerRegistration) {
  try {
    await registration.update().catch(() => {});
    await navigator.serviceWorker.ready;
    const list = (await (await fetch('/guardar.json', { cache: 'no-store' })).json() as string[]).map((f) => new URL(`/${f}`, location.href).href);
    const [media, engine] = await Promise.all([caches.open(MEDIA), caches.open(ENGINE)]);
    const wanted = new Set(list);
    for (const old of await media.keys()) if (!wanted.has(old.url)) await media.delete(old);
    for (const url of list) {
      while (calmScreens === 0) await pause(2000);
      // Há versão nova chegando: a página vai recarregar e continua dali.
      if (registration.installing || registration.waiting) return;
      const cache = /\/(mediapipe|models)\//.test(url) ? engine : media;
      if (await cache.match(url)) continue;
      const { quota, usage } = await navigator.storage?.estimate?.() ?? {};
      if (quota && quota - (usage ?? 0) < SPARE_BYTES) return;
      const response = await fetch(`${url}?guardar`);
      // O site responde a página inicial quando o arquivo não existe.
      if (response.ok && !response.headers.get('content-type')?.includes('text/html')) await cache.put(url, response);
    }
  } catch { /* sem rede agora */ }
}

/** A tela avisa quando está parada e pode ser recarregada sem atrapalhar ninguém. */
export function useCalmScreen(calm: boolean) {
  useEffect(() => {
    if (!calm) return;
    calmScreens++;
    applyIfCalm();
    return () => void calmScreens--;
  }, [calm]);
}
