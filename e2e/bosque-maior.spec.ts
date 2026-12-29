import { expect, test, type Page } from '@playwright/test';

const TV = 'Mozilla/5.0 (SMART-TV; Linux; Tizen 10.0) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/9.0 Chrome/130.0.6723.116 TV Safari/537.36';
const notes = async (page: Page) => Number(await page.locator('.piano').getAttribute('data-notas'));

/** Só setas e OK, como no controle da TV. */
async function toPiano(page: Page, which: 'livre' | 'guiado') {
  await expect(page.getByRole('button', { name: 'Vila dos Amigos' })).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('button', { name: 'Clareira Musical' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Piano do Bosque' })).toBeFocused();
  if (which === 'guiado') await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Tocar com o corpo' })).toBeFocused();
}

test('o bosque maior fica fora do caminho da criança e se abre pelos ajustes', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Começar' })).toBeFocused();
  await expect(page.getByText('em teste')).toHaveCount(0);
  await page.getByRole('button', { name: 'Visitar o bosque' }).click();
  await page.getByRole('button', { name: 'Início' }).click();
  await page.getByRole('button', { name: 'Ajustes do adulto' }).click();
  await page.getByRole('button', { name: 'Visitar o bosque maior (em teste)' }).click();
  await expect(page.locator('.lugar')).toHaveCount(5);
  await page.getByRole('button', { name: 'Início' }).click();
  await expect(page.getByRole('button', { name: 'Começar' })).toBeVisible();
});

test('pelo mapa, a história abre como sempre e a saída volta ao mapa', async ({ page }) => {
  await page.goto('/?simulador#bosque');
  await expect(page.getByRole('button', { name: 'Vila dos Amigos' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'A cesta de maçãs' })).toBeFocused();
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Usar o simulador' }).click();
  await expect(page.locator('.historia')).toBeVisible({ timeout: 20_000 });
  // Botão Voltar da TV: na história vale como pausa, não fecha o aplicativo.
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'XF86Back', keyCode: 10009 } as KeyboardEventInit)));
  await page.getByRole('button', { name: 'Sair' }).click();
  await expect(page.locator('.mapa[data-lugar=""]')).toHaveAttribute('data-raposa', 'vila');
});

test('piano livre, sem câmera, só com o controle', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/#bosque');
  await toPiano(page, 'livre');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(page.locator('.tecla')).toHaveCount(2);
  await expect(page.locator('.tecla').first()).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('1');
  await page.locator('.tecla').nth(1).click();
  await expect.poll(() => notes(page)).toBe(4);
  await expect(page.locator('.tecla').nth(1)).toHaveAttribute('data-toques', '2');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Vamos descansar' })).toBeVisible();
  await expect(page.getByText('A câmera está desligada.')).toHaveCount(0);
  await page.getByRole('button', { name: 'Terminar a brincadeira' }).click();
  await expect(page.getByRole('dialog', { name: 'Quer brincar de novo ou voltar ao bosque?' })).toBeVisible({ timeout: 8000 });
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  // De volta ao mapa inteiro, a raposa segue sozinha para o próximo lugar.
  await expect(page.locator('.mapa[data-lugar=""]')).toBeVisible();
  await expect(page.locator('.mapa')).toHaveAttribute('data-raposa', 'jardim', { timeout: 15_000 });
  expect(errors).toEqual([]);
});

test('jardim dos sons: cada nota faz nascer uma flor, o passarinho vem, e de novo começa vazio', async ({ page }) => {
  await page.clock.install();
  await page.goto('/#bosque');
  await page.getByRole('button', { name: 'Clareira Musical' }).click();
  await page.getByRole('button', { name: 'Jardim dos Sons' }).click();
  await expect(page.getByRole('heading', { name: 'Prepare o jardim' })).toBeVisible();
  await page.getByRole('button', { name: 'Tocar com o controle, sem câmera' }).click();
  const flowers = page.locator('.flor-nasce');
  await expect(page.locator('.tecla')).toHaveCount(2);
  await expect(flowers).toHaveCount(0);
  for (let i = 0; i < 7; i++) await page.keyboard.press(i % 3 ? '1' : '2');
  await expect(flowers).toHaveCount(7);
  await expect(page.locator('.passarinho')).toHaveAttribute('data-pousado', 'false');
  await page.keyboard.press('1');
  await expect(page.locator('.passarinho')).toHaveAttribute('data-pousado', 'true');
  await page.keyboard.press('p');
  await page.getByRole('button', { name: 'Terminar a brincadeira' }).click();
  await expect(flowers).toHaveCount(8);
  await page.clock.runFor(8000);
  await page.getByRole('button', { name: 'Brincar de novo' }).click();
  await expect(flowers).toHaveCount(0);
});

test('siga o amiguinho: uma música inteira, um pulo por nota, depois ela toca sozinha e vem outra', async ({ page }) => {
  await page.clock.install();
  await page.goto('/#bosque');
  await toPiano(page, 'guiado');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  const piano = page.locator('.piano');
  await expect(piano).toHaveAttribute('data-musica', 'estrelinha');
  await expect(piano).toHaveAttribute('data-alvo', '0');
  // Outra pedra toca, mas quem espera continua esperando.
  await page.keyboard.press('2');
  await page.clock.runFor(30_000);
  await expect(piano).toHaveAttribute('data-passo', '0');
  for (let i = 0; i < 14; i++) await page.keyboard.press(String(Number(await piano.getAttribute('data-alvo')) + 1));
  await expect(piano).toHaveAttribute('data-notas', '15');
  await page.clock.runFor(6000);
  await expect(piano).toHaveAttribute('data-fase', 'mostrando');
  await page.clock.runFor(16_000);
  await expect(piano).toHaveAttribute('data-fase', 'fim');
  await expect(page.getByRole('button', { name: 'Outra: Jingle Bells' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(piano).toHaveAttribute('data-musica', 'jingle-bells');
  await expect(piano).toHaveAttribute('data-notas', '0');
});

test('siga o amiguinho em trechinhos, com quatro teclas, até o fim', async ({ page }) => {
  await page.clock.install();
  await page.goto('/#bosque');
  await toPiano(page, 'guiado');
  await page.getByLabel('Qual música').selectOption('');
  await page.getByLabel('Quantas teclas').selectOption('4');
  await page.getByRole('button', { name: 'Tocar com o controle, sem câmera' }).click();
  const piano = page.locator('.piano');
  await expect(page.locator('.tecla')).toHaveCount(4);
  let wrong = false;
  for (let i = 0; i < 300 && (await piano.getAttribute('data-fase')) !== 'fim'; i++) {
    const target = await piano.getAttribute('data-alvo');
    if (target) {
      if (!wrong) {
        // Outra tecla toca, e o convite continua esperando.
        wrong = true;
        await page.keyboard.press(target === '0' ? '4' : '1');
        await page.clock.runFor(60_000);
        await expect(piano).toHaveAttribute('data-alvo', target);
      }
      await page.keyboard.press(String(Number(target) + 1));
    }
    await page.clock.runFor(300);
  }
  await expect(piano).toHaveAttribute('data-notas', '11');
  await page.clock.runFor(4000);
  await page.getByRole('button', { name: 'Brincar de novo' }).click();
  await expect(piano).toHaveAttribute('data-notas', '0');
});

test('na TV, os pés na frente do Mac tocam o piano, e a câmera apaga no fim', async ({ browser }) => {
  const tvContext = await browser.newContext({ userAgent: TV });
  const macContext = await browser.newContext();
  const tv = await tvContext.newPage();
  await tv.goto('/#bosque');
  await toPiano(tv, 'livre');
  await tv.keyboard.press('Enter');
  await expect(tv.getByText('Esperando a câmera…')).toBeVisible();
  const mac = await macContext.newPage();
  const sent: string[] = [];
  mac.on('websocket', (ws) => ws.on('framesent', (f) => sent.push(String(f.payload))));
  await mac.goto('/?simulador#camera');
  await mac.getByLabel('Código que aparece na TV').fill((await tv.getByLabel('Código').textContent())!);
  await mac.getByRole('button', { name: 'Conectar à TV' }).click();
  await expect(tv.getByRole('button', { name: 'Começar a brincadeira' })).toBeFocused();
  await tv.keyboard.press('Enter');
  await expect(tv.locator('.piano')).toBeVisible({ timeout: 15_000 });
  await mac.waitForTimeout(1500);
  expect(await notes(tv)).toBe(0);
  // Ela vai para a direita: a menina vai junto, a pedra acende e toca. Pisar ali repete a mesma nota.
  const right = tv.locator('.tecla').nth(1);
  await mac.keyboard.down('4');
  await expect(tv.locator('.menina-nas-pedras')).toHaveAttribute('data-pedra', '1');
  await expect(right).toHaveAttribute('data-aqui', '');
  await expect(right).toHaveAttribute('data-toques', '1');
  await mac.waitForTimeout(600);
  for (let i = 2; i <= 4; i++) {
    await mac.keyboard.down('8');
    await mac.waitForTimeout(350);
    await mac.keyboard.up('8');
    await expect(right).toHaveAttribute('data-toques', String(i));
    await mac.waitForTimeout(400);
  }
  expect(await notes(tv)).toBe(4);
  await mac.keyboard.up('4');
  await mac.keyboard.down('3');
  await expect(tv.locator('.tecla').first()).toHaveAttribute('data-toques', '1');
  await expect(tv.locator('.menina-nas-pedras')).toHaveAttribute('data-pedra', '0');
  await mac.keyboard.up('3');
  expect(sent.filter((s) => s.includes('"zona"')).every((s) => s.length < 60)).toBe(true);
  await tv.keyboard.press('p');
  await tv.getByRole('button', { name: 'Terminar a brincadeira' }).click();
  await expect(mac.getByText('A câmera está apagada')).toBeVisible();
  await Promise.all([tvContext.close(), macContext.close()]);
});

test('câmera negada: dá para tocar com o controle', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('não', 'NotAllowedError'));
  });
  await page.goto('/#bosque');
  await toPiano(page, 'livre');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Ligar a câmera' }).click();
  await page.getByRole('button', { name: 'Tocar com o controle' }).click();
  await page.keyboard.press('2');
  await expect.poll(() => notes(page)).toBe(1);
});

test('a raposa anda pela trilha até o lugar escolhido', async ({ page }) => {
  await page.goto('/#bosque');
  const map = page.locator('.mapa');
  await expect(map).toHaveAttribute('data-raposa', 'vila');
  await expect(page.getByRole('button', { name: 'Vila dos Amigos' })).toBeFocused();
  // Só depois das boas-vindas as setas passam a levar a raposa.
  await page.waitForTimeout(500);
  await page.keyboard.press('ArrowRight');
  await expect(map).toHaveAttribute('data-raposa', 'andando');
  await expect(map).toHaveAttribute('data-raposa', 'trilha', { timeout: 6000 });
});

test('com o corpo: inclinar leva a raposa, braços para cima entram, e o adulto desliga', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/?simulador#bosque');
  await page.getByRole('button', { name: 'Escolher com o corpo' }).click();
  await page.getByRole('button', { name: 'Usar o simulador' }).click();
  const map = page.locator('.mapa');
  await expect(map).toHaveAttribute('data-corpo', 'true', { timeout: 20_000 });
  const hold = async (key: string, ms: number) => {
    await page.keyboard.down(key);
    await page.waitForTimeout(ms);
    await page.keyboard.up(key);
    await page.waitForTimeout(400);
  };
  const walkTo = async (name: string) => {
    await page.waitForTimeout(2000);
    await expect(async () => {
      if (!(await page.getByRole('button', { name }).evaluate((el) => el === document.activeElement))) await hold('4', 350);
      await expect(page.getByRole('button', { name })).toBeFocused({ timeout: 100 });
    }).toPass({ timeout: 15_000 });
  };
  await walkTo('Trilha dos Movimentos');
  await expect(map).toHaveAttribute('data-raposa', 'trilha', { timeout: 6000 });
  await walkTo('Clareira Musical');
  await expect(map).toHaveAttribute('data-raposa', 'clareira-musical', { timeout: 6000 });
  await page.waitForTimeout(2000);
  await hold('1', 1200);
  await expect(page.locator('.mapa[data-lugar="clareira-musical"]')).toBeVisible();
  await page.getByRole('button', { name: 'Voltar ao bosque' }).click();
  await page.getByRole('button', { name: 'Desligar a câmera' }).click();
  await expect(map).toHaveAttribute('data-corpo', 'false');
  await expect(page.locator('.espelho-pequeno')).toHaveCount(0);
});

test('com o corpo, a festa começa direto do mapa, sem preparar a câmera de novo', async ({ page }) => {
  await page.goto('/?simulador#bosque');
  await page.getByRole('button', { name: 'Escolher com o corpo' }).click();
  await page.getByRole('button', { name: 'Usar o simulador' }).click();
  await expect(page.locator('.mapa')).toHaveAttribute('data-corpo', 'true', { timeout: 20_000 });
  await page.getByRole('button', { name: 'Vila dos Amigos' }).click();
  await page.getByRole('button', { name: 'A festa na clareira' }).click();
  await expect(page.locator('.historia[data-episodio="festa-na-clareira"]')).toBeVisible({ timeout: 3000 });
});
