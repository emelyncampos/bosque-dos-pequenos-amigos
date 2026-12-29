import { expect, test, type Page } from '@playwright/test';

const ball = (page: Page) => page.locator('main.baile');
async function toSetup(page: Page) {
  await page.getByRole('button', { name: 'Clareira Musical' }).click();
  await page.getByRole('button', { name: 'Baile do Bosque' }).click();
  await expect(page.getByRole('button', { name: 'Dançar com a câmera' })).toBeFocused();
}
async function until(page: Page, attr: string, value: string) {
  for (let i = 0; i < 400; i++) {
    if ((await ball(page).getAttribute(attr)) === value) return;
    await page.clock.runFor(500);
  }
  throw new Error(`não chegou em ${attr}=${value}`);
}

test('baile sem câmera: as cinco músicas seguem sozinhas, o OK acende as luzes e a pausa passa de música', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => { throw new Error('não devia pedir a câmera'); };
  });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.install();
  await page.goto('/#bosque');
  await toSetup(page);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await until(page, 'data-fase', 'cantada');
  await expect(ball(page)).toHaveAttribute('data-passo', 'marcha');
  await expect(page.locator('.menina-do-baile')).toBeFocused();
  await page.keyboard.press('Enter');
  await page.clock.runFor(200);
  await expect(ball(page)).toHaveAttribute('data-luzes', '3');
  await until(page, 'data-fase', 'livre');
  await until(page, 'data-musica', 'ciranda');
  for (const next of ['sapo', 'caranguejo', 'peixe']) {
    await page.keyboard.press('p');
    await page.getByRole('button', { name: 'Próxima música' }).click();
    await page.clock.runFor(200);
    await expect(ball(page)).toHaveAttribute('data-musica', next);
  }
  await until(page, 'data-fase', 'livre');
  await until(page, 'data-fase', 'fim');
  await expect(page.getByRole('button', { name: 'Brincar de novo' })).toBeFocused();
  await page.getByRole('button', { name: 'Voltar ao bosque' }).click();
  await expect(page.locator('.mapa')).toBeVisible();
  expect(errors).toEqual([]);
});

test('baile com a câmera: marchar acende as luzes, e a pausa apaga a câmera', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/?simulador#bosque');
  await toSetup(page);
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Usar o simulador' }).click();
  await expect(page.locator('main.baile[data-fase="cantada"]')).toBeVisible({ timeout: 40_000 });
  await expect(page.locator('.demonstracao')).toBeVisible();
  for (let i = 0; i < 8 && (await ball(page).getAttribute('data-viu')) !== 'true'; i++) {
    await page.keyboard.press('8', { delay: 350 });
    await page.waitForTimeout(250);
  }
  await expect(ball(page)).toHaveAttribute('data-luzes', '3');
  await page.keyboard.press('p');
  await expect(page.getByText('A câmera está desligada.')).toBeVisible();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.locator('main.baile[data-aviso="false"]')).toHaveAttribute('data-musica', 'marcha');
});
