import { readFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';

/** Serve a pasta dist como o site publicado, e "publica" uma versão nova quando o teste manda. */
let server: Server;
let url = '';
let published = 1;
/** Uma TV com pouca internet: cada arte ou voz leva 3 s, e o jogo inteiro levaria mais de vinte minutos. */
let slow = false;
const TYPE: Record<string, string> = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2',
};

test.beforeEach(async () => {
  published = 1;
  slow = false;
  server = createServer(async (req, res) => {
    const path = new URL(req.url!, 'http://x').pathname;
    const file = path === '/' ? '/index.html' : path;
    if (slow && /\.(webp|png|mp3|wasm|task)$/.test(file)) await new Promise((r) => setTimeout(r, 3000));
    try {
      let body: Buffer | string = await readFile(join('dist', file));
      if (file === '/index.html') body = body.toString().replace('</head>', `<meta name="versao" content="${published}"></head>`);
      if (file === '/sw.js') body = body.toString().replace(/(url:"index\.html",revision:")/, `$1v${published}-`);
      res.writeHead(200, { 'content-type': TYPE[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-cache' }).end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise<void>((ready) => server.listen(0, '127.0.0.1', ready));
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
test.afterEach(() => {
  server.closeAllConnections();
  server.close();
});

const version = (page: Page) => page.locator('meta[name="versao"]');
async function openInstalled(page: Page, path: string) {
  await page.goto(url + path);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await expect(version(page)).toHaveAttribute('content', '1');
}

test('versão nova entra sozinha na abertura', async ({ page }) => {
  await openInstalled(page, '/');
  published = 2;
  await page.reload();
  await expect(version(page)).toHaveAttribute('content', '2', { timeout: 20_000 });
  await expect(page.getByRole('button', { name: 'Começar' })).toBeVisible();
});

test('versão nova espera a brincadeira acabar', async ({ page }) => {
  await openInstalled(page, '/?simulador');
  await page.getByRole('button', { name: 'Começar' }).click();
  published = 2;
  await page.evaluate(async () => void (await (await navigator.serviceWorker.ready).update()));
  await page.waitForFunction(async () => !!(await navigator.serviceWorker.ready).waiting, null, { timeout: 20_000 });
  await page.waitForTimeout(1000);
  await expect(version(page)).toHaveAttribute('content', '1');
  await page.getByRole('button', { name: 'Voltar' }).click();
  await expect(version(page)).toHaveAttribute('content', '2', { timeout: 20_000 });
});

test('se o navegador deixa a troca parada, o jogo reabre sozinho e fica na versão nova', async ({ page }) => {
  // Imita o navegador que recebe o pedido de troca e não troca: só a página reaberta consegue.
  await page.addInitScript(() => {
    if (!(history.state as { trocando?: boolean } | null)?.trocando) ServiceWorker.prototype.postMessage = () => {};
  });
  await openInstalled(page, '/');
  published = 2;
  await page.evaluate(async () => void (await (await navigator.serviceWorker.ready).update()));
  await expect(version(page)).toHaveAttribute('content', '2', { timeout: 25_000 });
  await page.waitForTimeout(6000);
  await expect(page.getByRole('button', { name: 'Começar' })).toBeVisible();
});

test('na página da câmera, não apaga o código que está sendo digitado', async ({ page }) => {
  await openInstalled(page, '/#camera');
  await page.getByLabel('Código que').fill('123');
  published = 2;
  await page.evaluate(async () => void (await (await navigator.serviceWorker.ready).update()));
  await page.waitForFunction(async () => !!(await navigator.serviceWorker.ready).waiting, null, { timeout: 20_000 });
  await page.waitForTimeout(1000);
  await expect(page.getByLabel('Código que')).toHaveValue('123');
  await expect(version(page)).toHaveAttribute('content', '1');
});

test('na TV lenta, a versão nova entra sem esperar as artes e as vozes', async ({ page }) => {
  test.setTimeout(90_000);
  slow = true;
  await page.goto(url, { waitUntil: 'commit' });
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30_000 });
  published = 2;
  await page.reload({ waitUntil: 'commit' });
  await expect(version(page)).toHaveAttribute('content', '2', { timeout: 30_000 });
});

test('aparelho preso numa versão antiga é resgatado: a nova assume e reabre o jogo sozinha', async ({ page }) => {
  await openInstalled(page, '/?simulador');
  // As versões antigas guardavam as vozes no pacote obrigatório. Fora da abertura, a página não troca por conta própria.
  await page.evaluate(async () => {
    const name = (await caches.keys()).find((n) => n.includes('precache'))!;
    await (await caches.open(name)).put('/assets/antiga.mp3', new Response('x'));
  });
  await page.getByRole('button', { name: 'Começar' }).click();
  published = 2;
  await page.evaluate(async () => void (await (await navigator.serviceWorker.ready).update()));
  await expect(version(page)).toHaveAttribute('content', '2', { timeout: 20_000 });
});
