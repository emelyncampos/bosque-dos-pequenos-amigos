import { expect, test, type Page } from '@playwright/test';

const game = (page: Page) => page.locator('main.ponte');
async function toSetup(page: Page) {
  await page.getByRole('button', { name: 'Trilha dos Movimentos' }).click();
  await page.getByRole('button', { name: 'Ponte do riacho' }).click();
  await expect(page.getByRole('button', { name: 'Brincar com o corpo' })).toBeFocused();
}

test('ponte do riacho só com o OK: os amigos atravessam, depois a criança, e termina', async ({ page }) => {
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
  for (const who of ['ourico', 'coelhinha', 'ursinho', 'crianca']) {
    for (let i = 0; i < 80 && (await game(page).getAttribute('data-quem')) !== who; i++) {
      await page.clock.runFor(500);
      await page.keyboard.press('Enter');
    }
    await expect(game(page)).toHaveAttribute('data-quem', who);
    await expect(page.locator('.menina-da-ponte')).toBeFocused();
    await expect(page.locator('[data-amigo][data-do-outro-lado="true"]')).toHaveCount(['ourico', 'coelhinha', 'ursinho', 'crianca'].indexOf(who));
  }
  for (let i = 0; i < 80 && (await game(page).getAttribute('data-fim')) !== 'true'; i++) {
    await page.clock.runFor(500);
    await page.keyboard.press('Enter');
  }
  await page.clock.runFor(8000);
  await expect(page.getByRole('button', { name: 'Brincar de novo' })).toBeFocused();
  expect(errors).toEqual([]);
});

test('ponte do riacho com a câmera: braços abertos e balanço levam os amigos', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/?simulador#bosque');
  await toSetup(page);
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Usar o simulador' }).click();
  for (const [who, step, key, made] of [['ourico', '0', '6', 'ARMS_OPEN'], ['coelhinha', '1', '4', 'LEAN_RIGHT'], ['coelhinha', '2', '3', 'LEAN_LEFT']] as const) {
    await expect(page.locator(`main.ponte[data-fase="pedindo"][data-quem="${who}"][data-passo="${step}"]`)).toBeVisible({ timeout: 30_000 });
    await page.keyboard.down(key);
    await expect(game(page)).toHaveAttribute('data-fez', made, { timeout: 10_000 });
    await page.keyboard.up(key);
  }
});
