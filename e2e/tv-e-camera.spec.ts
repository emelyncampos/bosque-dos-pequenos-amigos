import { expect, test, type Browser, type Page } from '@playwright/test';

const TV = 'Mozilla/5.0 (SMART-TV; Linux; Tizen 10.0) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/9.0 Chrome/130.0.6723.116 TV Safari/537.36';
const KEYS = { ARMS_RAISED: '1', BODY_CROUCHED: '2', LEAN_LEFT: '3', LEAN_RIGHT: '4', ARMS_EXTENDED: '5', ARMS_OPEN: '6' };

async function openPairing(tv: Page) {
  await expect(tv.getByRole('button', { name: 'Começar' })).toBeFocused();
  await tv.keyboard.press('Enter');
}

/** Dois aparelhos separados, cada um com o próprio navegador, ligados pela ponte de verdade. */
async function devices(browser: Browser, macUrl = '/?simulador#camera') {
  const tvContext = await browser.newContext({ userAgent: TV });
  const macContext = await browser.newContext({ permissions: ['camera'] });
  const tv = await tvContext.newPage();
  await tv.goto('/#treino');
  await openPairing(tv);
  await expect(tv.getByText('Esperando a câmera…')).toBeVisible();
  const mac = await macContext.newPage();
  await mac.goto(macUrl);
  return { tv, mac, code: (await tv.getByLabel('Código').textContent())!, close: () => Promise.all([tvContext.close(), macContext.close()]) };
}

async function pair(tv: Page, mac: Page, code: string) {
  await mac.getByLabel('Código que aparece na TV').fill(code);
  await mac.getByRole('button', { name: 'Conectar à TV' }).click();
  await expect(mac.getByText('Conectado à TV.')).toBeVisible();
  await expect(tv.getByRole('button', { name: 'Começar a brincadeira' })).toBeFocused();
}

test('TV joga do começo ao fim com a câmera em outro aparelho', async ({ browser }) => {
  const { tv, mac, code, close } = await devices(browser);
  const sent: string[] = [];
  mac.on('websocket', (ws) => ws.on('framesent', (f) => sent.push(String(f.payload))));
  await pair(tv, mac, code);
  await expect(mac.getByText('A câmera está apagada')).toBeVisible();
  await tv.keyboard.press('Enter');
  const screen = tv.locator('.movimentos');
  await expect(screen).toBeVisible({ timeout: 15_000 });
  await expect(mac.getByText('Câmera ligada.')).toBeVisible();
  for (const [type, key] of Object.entries(KEYS)) {
    await expect(screen).toHaveAttribute('data-movimento', type, { timeout: 10_000 });
    await expect(screen).toHaveAttribute('data-fase', 'tentando');
    await mac.keyboard.down(key);
    await expect(screen).toHaveAttribute('data-fase', 'celebrando', { timeout: 5_000 });
    await mac.keyboard.up(key);
  }
  await expect(tv.getByRole('button', { name: 'Brincar de novo' })).toBeVisible({ timeout: 10_000 });
  await expect(mac.getByText('A câmera está apagada')).toBeVisible();
  expect(sent.length).toBeGreaterThan(20);
  expect(Math.max(...sent.map((s) => s.length))).toBeLessThan(400);
  await close();
});

test('TV pausa e a câmera apaga; a câmera some e volta sem perder o ponto', async ({ browser }) => {
  const { tv, mac, code, close } = await devices(browser);
  await pair(tv, mac, code);
  await tv.keyboard.press('Enter');
  const screen = tv.locator('.movimentos');
  await expect(screen).toBeVisible({ timeout: 15_000 });
  // Botão Voltar do controle da Samsung.
  await tv.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'XF86Back', keyCode: 10009 } as KeyboardEventInit)));
  await expect(tv.getByRole('dialog', { name: 'Vamos descansar' })).toBeVisible();
  await expect(mac.getByText('A câmera está apagada')).toBeVisible();
  await tv.keyboard.press('Enter');
  await expect(mac.getByText('Câmera ligada.')).toBeVisible();

  await mac.getByRole('button', { name: 'Desconectar' }).click();
  await expect(tv.getByRole('dialog', { name: 'A câmera não está ligada à TV' })).toBeVisible({ timeout: 15_000 });
  // O código ficou guardado: basta um clique.
  await expect(mac.getByLabel('Código que aparece na TV')).toHaveValue(code.replace(' ', ''));
  await mac.getByRole('button', { name: 'Conectar à TV' }).click();
  await expect(tv.getByRole('dialog')).toHaveCount(0, { timeout: 10_000 });
  // Recarregar a página é diferente: ela volta sozinha e a câmera acende de novo.
  await mac.reload();
  await expect(mac.getByText('Câmera ligada.')).toBeVisible({ timeout: 10_000 });
  await expect(tv.getByRole('dialog')).toHaveCount(0, { timeout: 10_000 });
  await expect(screen).toHaveAttribute('data-movimento', 'ARMS_RAISED');
  await mac.waitForTimeout(3000);
  await mac.keyboard.down('1');
  await expect(screen).toHaveAttribute('data-fase', 'celebrando', { timeout: 5_000 });
  await close();
});

test('a TV lembra o código, e um código errado é explicado', async ({ browser }) => {
  const { tv, mac, code, close } = await devices(browser);
  const wrong = code.replace(' ', '') === '000000' ? '000001' : '000000';
  await mac.getByLabel('Código que aparece na TV').fill(wrong);
  await mac.getByRole('button', { name: 'Conectar à TV' }).click();
  await expect(mac.getByText('Nenhuma TV usa este código.')).toBeVisible();
  await tv.reload();
  await openPairing(tv);
  await expect(tv.getByLabel('Código')).toHaveText(code);
  await close();
});

test('com câmera de verdade no outro aparelho: a imagem não sai dele', async ({ browser }) => {
  const { tv, mac, code, close } = await devices(browser, '/#camera');
  const requests: string[] = [];
  const sent: (string | Buffer)[] = [];
  mac.on('request', (r) => { if (r.method() !== 'GET') requests.push(r.url()); });
  mac.on('websocket', (ws) => ws.on('framesent', (f) => sent.push(f.payload)));
  await pair(tv, mac, code);
  await tv.keyboard.press('Enter');
  await expect(tv.getByText('Cadê você? Vem aqui na frente da televisão.')).toBeVisible({ timeout: 40_000 });
  await tv.getByRole('button', { name: 'Sair' }).click();
  // Sem placa de vídeo, uma leitura já começada pode levar mais de 7 s, e a página só apaga a câmera quando ela acaba.
  await expect(mac.getByText('A câmera está apagada')).toBeVisible({ timeout: 20_000 });
  expect(requests).toEqual([]);
  expect(sent.every((s) => typeof s === 'string' && s.length < 400)).toBe(true);
  await close();
});

test('andar em frente ao Mac anda na TV: a menina muda de lugar e chega à flor', async ({ browser }) => {
  test.setTimeout(90_000);
  const tvContext = await browser.newContext({ userAgent: TV });
  const macContext = await browser.newContext({ permissions: ['camera'] });
  const tv = await tvContext.newPage();
  await tv.goto('/#bosque');
  await tv.getByRole('button', { name: 'Jardim das Descobertas' }).click();
  await tv.getByRole('button', { name: 'Cores do bosque' }).click();
  await tv.getByRole('button', { name: 'Passear com o corpo' }).click();
  const mac = await macContext.newPage();
  await mac.goto('/?simulador#camera');
  await pair(tv, mac, (await tv.getByLabel('Código').textContent())!);
  await tv.keyboard.press('Enter');
  const game = tv.locator('.cores');
  for (let i = 0; i < 2; i++) {
    await expect(game).toHaveAttribute('data-chamada', String(i), { timeout: 30_000 });
    await expect(game).toHaveAttribute('data-fase', 'esperando', { timeout: 15_000 });
    const target = await game.getAttribute('data-alvo');
    // Uma inclinada por flor, voltando a ficar reta: a menina da tela não sai de onde chegou.
    for (let from = Number(await game.getAttribute('data-lugar')); from !== Number(target); from += Math.sign(Number(target) - from)) {
      const key = Number(target) > from ? '4' : '3';
      await mac.keyboard.down(key);
      await mac.waitForTimeout(600);
      await mac.keyboard.up(key);
      await mac.waitForTimeout(600);
    }
    await expect(game).toHaveAttribute('data-fase', 'achou', { timeout: 10_000 });
    await expect(game).toHaveAttribute('data-lugar', target!);
  }
  await Promise.all([tvContext.close(), macContext.close()]);
});

test('eco pela TV: uma mão responde, e dois levantes rápidos são duas batidas', async ({ browser }) => {
  test.setTimeout(90_000);
  const tvContext = await browser.newContext({ userAgent: TV });
  const macContext = await browser.newContext({ permissions: ['camera'] });
  const tv = await tvContext.newPage();
  await tv.goto('/#bosque');
  await tv.getByRole('button', { name: 'Clareira Musical' }).click();
  await tv.getByRole('button', { name: 'Eco Musical' }).click();
  await tv.getByRole('button', { name: 'Responder com o corpo' }).click();
  const mac = await macContext.newPage();
  await mac.goto('/?simulador#camera');
  await pair(tv, mac, (await tv.getByLabel('Código').textContent())!);
  await tv.keyboard.press('Enter');
  for (const [round, times] of [[0, 1], [1, 2]] as const) {
    await expect(tv.locator(`.eco[data-fase="escutando"][data-rodada="${round}"]`)).toBeVisible({ timeout: 25_000 });
    for (let i = 0; i < times; i++) {
      await mac.keyboard.down('1');
      await mac.waitForTimeout(350);
      await mac.keyboard.up('1');
      await mac.waitForTimeout(350);
    }
    await expect(tv.locator('.eco')).toHaveAttribute('data-fase', 'respondendo', { timeout: 5000 });
    await expect(tv.locator('.eco')).toHaveAttribute('data-crianca', String(times));
    await expect(tv.getByText('Fizemos igualzinho!')).toBeVisible();
  }
  // Recarregar a página da câmera não obriga o adulto a conectar de novo.
  await mac.reload();
  await expect(mac.getByText('Conectado à TV.')).toBeVisible();
  await Promise.all([tvContext.close(), macContext.close()]);
});

test('poses pela TV: um pé no alto em frente ao Mac faz a árvore na TV', async ({ browser }) => {
  test.setTimeout(90_000);
  const tvContext = await browser.newContext({ userAgent: TV });
  const macContext = await browser.newContext({ permissions: ['camera'] });
  const tv = await tvContext.newPage();
  await tv.goto('/#bosque');
  await tv.getByRole('button', { name: 'Trilha dos Movimentos' }).click();
  await tv.getByRole('button', { name: 'Poses do bosque' }).click();
  await tv.getByRole('button', { name: 'Fazer as poses com o corpo' }).click();
  const mac = await macContext.newPage();
  await mac.goto('/?simulador#camera');
  await pair(tv, mac, (await tv.getByLabel('Código').textContent())!);
  await tv.keyboard.press('Enter');
  for (const [pose, key] of [['montanha', '1'], ['arvore', '8']] as const) {
    await expect(tv.locator(`.poses[data-pose="${pose}"][data-fase="fazendo"]`)).toBeVisible({ timeout: 30_000 });
    await mac.keyboard.down(key);
    await expect(tv.locator('.poses')).toHaveAttribute('data-na-pose', 'true', { timeout: 8_000 });
    await expect(tv.locator('.poses')).toHaveAttribute('data-fase', 'olhando', { timeout: 12_000 });
    await mac.keyboard.up(key);
  }
  await Promise.all([tvContext.close(), macContext.close()]);
});
