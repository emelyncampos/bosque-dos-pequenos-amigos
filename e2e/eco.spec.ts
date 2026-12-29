import { expect, test, type Page } from '@playwright/test';

const eco = (page: Page) => page.locator('.eco');
async function runTo(page: Page, phase: string) {
  for (let i = 0; i < 400; i++) {
    if ((await eco(page).getAttribute('data-fase')) === phase) return;
    await page.clock.runFor(200);
  }
  throw new Error(`não chegou a ${phase}`);
}

test('eco sem câmera, só com o controle: ouvir, responder, ouvir de novo, pausar e chegar ao fim', async ({ page }) => {
  await page.clock.install();
  await page.goto('/#bosque');
  await expect(page.getByRole('button', { name: 'Vila dos Amigos' })).toBeFocused();
  for (const key of ['ArrowRight', 'ArrowRight', 'Enter']) await page.keyboard.press(key);
  await expect(page.getByRole('button', { name: 'Piano do Bosque' })).toBeFocused();
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('button', { name: 'Eco Musical' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Responder com o corpo' })).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Tocar' })).toBeFocused();

  await runTo(page, 'escutando');
  await page.keyboard.press('Enter');
  await expect(eco(page)).toHaveAttribute('data-crianca', '1');
  await runTo(page, 'respondendo');
  await expect(page.getByText('Fizemos igualzinho!')).toBeVisible();
  await runTo(page, 'escutando');
  await expect(eco(page)).toHaveAttribute('data-rodada', '1');
  await expect(eco(page)).toHaveAttribute('data-amigo', '2');

  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('button', { name: 'Ouvir de novo' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(eco(page)).toHaveAttribute('data-fase', 'falando');
  await runTo(page, 'escutando');
  await page.keyboard.press('p');
  await expect(page.getByText('Vamos descansar')).toBeVisible();
  await page.clock.runFor(30_000);
  await expect(eco(page)).toHaveAttribute('data-rodada', '1');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await runTo(page, 'escutando');
  await expect(eco(page)).toHaveAttribute('data-rodada', '1');

  for (let i = 0; i < 6 && (await eco(page).getAttribute('data-fase')) !== 'fim'; i++) {
    await page.keyboard.press('p');
    await page.getByRole('button', { name: 'Pular esta batida' }).click();
    await page.clock.runFor(200);
  }
  await expect(eco(page)).toHaveAttribute('data-fase', 'fim');
  await page.clock.runFor(8000);
  await expect(page.getByRole('button', { name: 'Brincar de novo' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(eco(page)).toHaveAttribute('data-rodada', '0');
});

test('eco com a câmera: uma pisada é uma batida, e levantar os braços também', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/?simulador#bosque');
  await page.getByRole('button', { name: 'Clareira Musical' }).click();
  await page.getByRole('button', { name: 'Eco Musical' }).click();
  await page.getByRole('button', { name: 'Responder com o corpo' }).click();
  await page.getByRole('button', { name: 'Usar o simulador' }).click();
  await expect(eco(page)).toBeVisible({ timeout: 20_000 });
  for (const [round, key] of [['0', '8'], ['1', '1']] as const) {
    await expect(page.locator(`.eco[data-fase="escutando"][data-rodada="${round}"]`)).toBeVisible({ timeout: 25_000 });
    await expect(eco(page)).toHaveAttribute('data-crianca', '0');
    await page.keyboard.down(key);
    await page.waitForTimeout(500);
    await page.keyboard.up(key);
    await expect(page.locator('.eco[data-fase="respondendo"]')).toBeVisible({ timeout: 6000 });
    await expect(eco(page)).toHaveAttribute('data-crianca', '1');
  }
});
