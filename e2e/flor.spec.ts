import { expect, test, type Page } from '@playwright/test';

const game = (page: Page) => page.locator('main.caramanchao');
async function toSetup(page: Page) {
  await page.getByRole('button', { name: 'Trilha dos Movimentos' }).click();
  await page.getByRole('button', { name: 'Alcance a flor' }).click();
  await expect(page.getByRole('button', { name: 'Brincar com o corpo' })).toBeFocused();
}

test('alcance a flor só com o OK: as flores se abrem uma a uma e o caramanchão fica florido', async ({ page }) => {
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
  for (const n of [1, 3, 4, 5, 9]) {
    for (let i = 0; i < 80 && Number(await game(page).getAttribute('data-abertas')) < n; i++) {
      await page.clock.runFor(500);
      await page.keyboard.press('Enter');
    }
    expect(Number(await game(page).getAttribute('data-abertas'))).toBe(n);
    await expect(page.locator('.menina-da-flor')).toBeFocused();
  }
  await page.clock.runFor(15_000);
  await expect(page.locator('.botaozinho[data-aberta="true"]')).toHaveCount(9);
  await expect(page.getByRole('button', { name: 'Brincar de novo' })).toBeFocused();
  expect(errors).toEqual([]);
});

test('alcance a flor com a câmera: braços para a frente, para os lados e para o alto', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/?simulador#bosque');
  await toSetup(page);
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Usar o simulador' }).click();
  for (const [step, key, made, count] of [['0', '5', 'ARMS_EXTENDED', '1'], ['1', '6', 'ARMS_OPEN', '3'], ['2', '1', 'ARMS_RAISED', '4']] as const) {
    await expect(page.locator(`main.caramanchao[data-fase="pedindo"][data-passo="${step}"]`)).toBeVisible({ timeout: 30_000 });
    await page.keyboard.down(key);
    await expect(game(page)).toHaveAttribute('data-abertas', count, { timeout: 10_000 });
    await expect(game(page)).toHaveAttribute('data-fez', made);
    await page.keyboard.up(key);
  }
  // Na parte livre, o mesmo gesto pode se repetir.
  await expect(page.locator('main.caramanchao[data-fase="livre"]')).toBeVisible({ timeout: 30_000 });
  for (const count of ['5', '6']) {
    await page.keyboard.down('6');
    await expect(game(page)).toHaveAttribute('data-abertas', count, { timeout: 10_000 });
    await page.keyboard.up('6');
    await page.waitForTimeout(1200);
  }
});
