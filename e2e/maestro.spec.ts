import { expect, test, type Page } from '@playwright/test';

const maestro = (page: Page) => page.locator('.maestro');

test('maestro sem câmera: as setas são os braços; pausar, silenciar e terminar', async ({ page }) => {
  await page.clock.install();
  await page.goto('/#bosque');
  await expect(page.getByRole('button', { name: 'Vila dos Amigos' })).toBeFocused();
  for (const key of ['ArrowRight', 'ArrowRight', 'Enter']) await page.keyboard.press(key);
  await expect(page.getByRole('button', { name: 'Piano do Bosque' })).toBeFocused();
  for (let i = 0; i < 7; i++) await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('button', { name: 'Maestro Mirim' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Comandar com os braços' })).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');

  await expect(page.getByRole('button', { name: 'Braços para cima' })).toBeFocused();
  await expect(maestro(page)).toHaveAttribute('data-volume', 'silencio');
  await page.keyboard.press('Enter');
  await expect(maestro(page)).toHaveAttribute('data-volume', 'cheio');
  await page.keyboard.press('ArrowUp');
  await expect(maestro(page)).toHaveAttribute('data-tocando', '0,1');
  await page.keyboard.press('ArrowDown');
  await expect(maestro(page)).toHaveAttribute('data-volume', 'suave');

  await page.keyboard.press('p');
  await expect(page.getByText('Vamos descansar')).toBeVisible();
  await page.clock.runFor(200_000);
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(maestro(page)).toHaveAttribute('data-volume', 'suave');
  await expect(maestro(page)).toHaveAttribute('data-tocando', '0,1');
  await page.keyboard.press('ArrowDown');
  await expect(maestro(page)).toHaveAttribute('data-volume', 'silencio');

  await page.keyboard.press('p');
  await page.getByRole('button', { name: 'Terminar a brincadeira' }).click();
  await expect(maestro(page)).toHaveAttribute('data-fim', 'true');
  await page.clock.runFor(8000);
  await expect(page.getByRole('button', { name: 'Brincar de novo' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(maestro(page)).toHaveAttribute('data-fim', 'false');
});

test('maestro com a câmera: braços para cima tocam, para baixo a música abaixa e descansa', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('/?simulador#bosque');
  await page.getByRole('button', { name: 'Clareira Musical' }).click();
  await page.getByRole('button', { name: 'Maestro Mirim' }).click();
  await page.getByRole('button', { name: 'Comandar com os braços' }).click();
  await page.getByRole('button', { name: 'Usar o simulador' }).click();
  await expect(maestro(page)).toBeVisible({ timeout: 20_000 });
  await expect(maestro(page)).toHaveAttribute('data-volume', 'silencio');
  await page.keyboard.down('1');
  await expect(maestro(page)).toHaveAttribute('data-volume', 'cheio', { timeout: 6000 });
  // Com os braços no alto, a música não se solta sozinha.
  await page.waitForTimeout(6000);
  await expect(maestro(page)).toHaveAttribute('data-volume', 'cheio');
  await page.keyboard.up('1');
  await expect(maestro(page)).toHaveAttribute('data-volume', 'suave', { timeout: 6000 });
  await expect(maestro(page)).toHaveAttribute('data-volume', 'silencio', { timeout: 10_000 });
});
