import { expect, test, type Page } from '@playwright/test';

const KEY: Record<string, string> = {
  ARMS_RAISED: '1', BODY_CROUCHED: '2', LEAN_LEFT: '3', LEAN_RIGHT: '4', ARMS_EXTENDED: '5', ARMS_OPEN: '6',
};

async function toMovements(page: Page) {
  await page.goto('/?simulador#treino');
  await page.getByRole('button', { name: 'Começar' }).click();
  await page.getByRole('button', { name: 'Usar o simulador' }).click();
  await expect(page.locator('.movimentos')).toBeVisible({ timeout: 15_000 });
}

test('da abertura ao fim, fazendo os cinco movimentos', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await toMovements(page);
  const screen = page.locator('.movimentos');
  for (const [type, key] of Object.entries(KEY)) {
    await expect(screen).toHaveAttribute('data-movimento', type, { timeout: 10_000 });
    await expect(screen).toHaveAttribute('data-fase', 'tentando');
    await page.keyboard.down(key);
    await expect(screen).toHaveAttribute('data-fase', 'celebrando', { timeout: 5_000 });
    await page.keyboard.up(key);
  }
  await expect(page.getByRole('button', { name: 'Brincar de novo' })).toBeVisible({ timeout: 10_000 });
  await page.getByText('Resumo técnico').click();
  await expect(page.getByText('Reconhecido de primeira')).toHaveCount(6);
  expect(errors).toEqual([]);
});

test('criança some: a história espera e depois continua do mesmo ponto', async ({ page }) => {
  await toMovements(page);
  await page.keyboard.down('0');
  await expect(page.getByRole('dialog', { name: 'Vamos fazer uma pausa' })).toBeVisible({ timeout: 5_000 });
  await page.waitForTimeout(1500);
  await page.keyboard.up('0');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('.movimentos')).toHaveAttribute('data-movimento', 'ARMS_RAISED');
});

test('pausar, retomar e pular um movimento', async ({ page }) => {
  await toMovements(page);
  await page.getByRole('button', { name: 'Pausar' }).click();
  await expect(page.getByText('A câmera está desligada.')).toBeVisible();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('.movimentos')).toHaveAttribute('data-movimento', 'ARMS_RAISED');
  await page.keyboard.press('p');
  await page.getByRole('button', { name: 'Pular este movimento' }).click();
  await expect(page.locator('.movimentos')).toHaveAttribute('data-movimento', 'BODY_CROUCHED', { timeout: 8_000 });
});

test('dá para usar só com setas e OK, como no controle da TV', async ({ page }) => {
  await page.goto('/?simulador#treino');
  await expect(page.getByRole('button', { name: 'Começar' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(true);
  await expect(page.getByRole('button', { name: 'Usar o simulador' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('.movimentos')).toBeVisible({ timeout: 15_000 });
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('button', { name: 'Pausar' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Continuar' })).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('button', { name: 'Sair' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Começar' })).toBeFocused();
});

test('ajustes ficam guardados', async ({ page }) => {
  await page.goto('/#ajustes');
  await page.getByLabel('Facilidade dos movimentos').selectOption({ label: 'Bem mais fácil' });
  await expect.poll(() => page.evaluate(() => new Promise((resolve) => {
    const open = indexedDB.open('bosque');
    open.onsuccess = () => {
      const get = open.result.transaction('ajustes').objectStore('ajustes').get('adulto');
      get.onsuccess = () => { open.result.close(); resolve(get.result?.minAssist); };
    };
  }))).toBe(2);
  await page.reload();
  await expect(page.getByLabel('Facilidade dos movimentos')).toHaveValue('2');
});

test('câmera: só acende depois do botão, nada sai do endereço do jogo e ela apaga ao sair', async ({ page, context }) => {
  const outside: string[] = [];
  context.on('request', (r) => {
    if (!r.url().startsWith('http://localhost:4173/') && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) outside.push(r.url());
  });
  await page.addInitScript(() => {
    const w = window as unknown as { tracks: MediaStreamTrack[] };
    w.tracks = [];
    const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async (c) => {
      if (c?.audio) throw new Error('o jogo nunca pede microfone');
      const s = await real(c);
      w.tracks.push(...s.getTracks());
      return s;
    };
  });
  const tracks = () => page.evaluate(() => (window as unknown as { tracks: MediaStreamTrack[] }).tracks.map((t) => t.readyState));
  await page.goto('/');
  await page.getByRole('button', { name: 'Começar' }).click();
  expect(await tracks()).toEqual([]);
  await page.getByRole('button', { name: 'Ligar a câmera' }).click();
  // O vídeo falso do navegador não tem ninguém: o motor real roda e pede para a criança vir.
  await expect(page.getByText('Cadê você? Vem aqui na frente da televisão.')).toBeVisible({ timeout: 30_000 });
  expect(await tracks()).toEqual(['live']);
  await page.getByRole('button', { name: 'Sair' }).click();
  await expect.poll(tracks).toEqual(['ended']);
  // A trava do navegador recusa envio para fora, mesmo que algo tente.
  const blocked = await page.evaluate(() => fetch('https://example.com/').then(() => false, () => true));
  expect(blocked).toBe(true);
  expect(outside.filter((u) => !u.startsWith('https://example.com'))).toEqual([]);
});

test('sem permissão, explica como resolver', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('não', 'NotAllowedError'));
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Começar' }).click();
  await page.getByRole('button', { name: 'Ligar a câmera' }).click();
  await expect(page.getByRole('dialog', { name: 'A câmera está bloqueada' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Tentar de novo' })).toBeVisible();
});

test('navegador que recusa a câmera, como o da TV: não manda mexer no cabo', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('Not supported', 'NotSupportedError'));
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Começar' }).click();
  await page.getByRole('button', { name: 'Ligar a câmera' }).click();
  await expect(page.getByRole('dialog', { name: 'Este navegador não tem acesso à câmera' })).toBeVisible();
});

test('diagnóstico na TV Samsung explica que a câmera fica em outro aparelho', async ({ browser }) => {
  const page = await browser.newPage({ userAgent: 'Mozilla/5.0 (SMART-TV; Linux; Tizen 10.0) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/9.0 Chrome/130.0.6723.116 TV Safari/537.36' });
  await page.addInitScript(() => {
    navigator.permissions.query = () => Promise.resolve({ state: 'prompt' } as PermissionStatus);
  });
  await page.goto('/#diagnostico');
  await expect(page.getByText('Fica em outro aparelho, por Wi-Fi.')).toBeVisible();
  // Se o adulto insistir na câmera da própria TV, o diagnóstico continua sem prometer.
  await page.goto('/#ajustes');
  await page.getByLabel('Onde está a câmera').selectOption('aqui');
  await page.goto('/#diagnostico');
  await expect(page.getByText('o navegador da TV pode não deixar ligar')).toBeVisible();
  await expect(page.getByText('Este aparelho está pronto para jogar.')).toHaveCount(0);
  await page.close();
});

test('abre sem internet depois da primeira visita', async ({ page, context }) => {
  test.setTimeout(75_000);
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  // Artes, vozes e motor são guardados aos poucos, depois que o jogo abre.
  await expect.poll(() => page.evaluate(async () => {
    const list: string[] = await (await fetch('/guardar.json')).json();
    const kept = await Promise.all(list.map((f) => caches.match(`/${f}`)));
    return kept.length > 100 ? kept.filter((k) => !k).length : -1;
  }), { timeout: 45_000 }).toBe(0);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'O Bosque dos Pequenos Amigos' })).toBeVisible();
  const engine = await page.evaluate(async () => {
    const urls = ['/models/pose_landmarker_lite.task', '/mediapipe/vision_wasm_internal.wasm', '/mediapipe/vision_wasm_internal.js'];
    return Promise.all(urls.map((u) => fetch(u).then((r) => r.ok, () => false)));
  });
  expect(engine).toEqual([true, true, true]);
});
