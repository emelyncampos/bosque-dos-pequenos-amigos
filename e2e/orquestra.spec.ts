import { expect, test, type Page } from '@playwright/test';

const orq = (page: Page) => page.locator('.orquestra');

test('orquestra sem câmera, só com o controle: chamar, juntar, silenciar, pausar e terminar', async ({ page }) => {
  await page.clock.install();
  await page.goto('/#bosque');
  await expect(page.getByRole('button', { name: 'Vila dos Amigos' })).toBeFocused();
  for (const key of ['ArrowRight', 'ArrowRight', 'Enter']) await page.keyboard.press(key);
  await expect(page.getByRole('button', { name: 'Piano do Bosque' })).toBeFocused();
  for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('button', { name: 'Orquestra do Bosque' })).toBeFocused();
  await page.keyboard.press('Enter');
  await page.getByLabel('Quantos instrumentos').selectOption('4');
  await page.getByLabel('Quantos tocam juntos').selectOption('2');
  await page.getByRole('button', { name: 'Tocar com o controle, sem câmera' }).click();

  await expect(page.getByRole('button', { name: 'Xilofone' })).toBeFocused();
  await expect(orq(page)).toHaveAttribute('data-tocando', '');
  await page.keyboard.press('Enter');
  await expect(orq(page)).toHaveAttribute('data-tocando', '0');
  await page.keyboard.press('ArrowRight');
  await expect(orq(page)).toHaveAttribute('data-tocando', '0');
  await page.keyboard.press('Enter');
  await expect(orq(page)).toHaveAttribute('data-tocando', '0,1');
  await page.keyboard.press('3');
  await expect(orq(page)).toHaveAttribute('data-tocando', '1,2');
  await expect(page.locator('.musico[data-toca="true"]')).toHaveCount(2);

  await page.keyboard.press('p');
  await expect(page.getByText('Vamos descansar')).toBeVisible();
  await page.clock.runFor(200_000);
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(orq(page)).toHaveAttribute('data-tocando', '1,2');

  await page.getByRole('button', { name: 'Violão' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('button', { name: 'Silêncio' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(orq(page)).toHaveAttribute('data-tocando', '');
  await expect(page.getByText('Que silêncio gostoso.')).toBeVisible();

  await page.keyboard.press('1');
  await page.keyboard.press('p');
  await page.getByRole('button', { name: 'Terminar a brincadeira' }).click();
  await expect(orq(page)).toHaveAttribute('data-fim', 'true');
  await page.clock.runFor(8000);
  await expect(page.getByRole('button', { name: 'Brincar de novo' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(orq(page)).toHaveAttribute('data-fim', 'false');
  await expect(orq(page)).toHaveAttribute('data-tocando', '');
});

test('orquestra com a câmera: a pisada chama o amigo, e abaixar faz silêncio', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('/?simulador#bosque');
  await page.getByRole('button', { name: 'Clareira Musical' }).click();
  await page.getByRole('button', { name: 'Orquestra do Bosque' }).click();
  await page.getByRole('button', { name: 'Tocar com o corpo' }).click();
  await page.getByRole('button', { name: 'Usar o simulador' }).click();
  await expect(orq(page)).toBeVisible({ timeout: 20_000 });
  await expect(orq(page)).toHaveAttribute('data-tocando', '');
  await page.keyboard.down('8');
  await page.waitForTimeout(500);
  await page.keyboard.up('8');
  await expect(orq(page)).toHaveAttribute('data-tocando', /^[01]$/);
  await page.waitForTimeout(600);
  await page.keyboard.down('2');
  await expect(orq(page)).toHaveAttribute('data-tocando', '', { timeout: 6000 });
  await page.keyboard.up('2');
  // Levantar de novo não chama ninguém.
  await page.waitForTimeout(1200);
  await expect(orq(page)).toHaveAttribute('data-tocando', '');
});
