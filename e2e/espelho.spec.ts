import { expect, test, type Page } from '@playwright/test';

const game = (page: Page) => page.locator('.espelho');
async function toSetup(page: Page) {
  await page.getByRole('button', { name: 'Trilha dos Movimentos' }).click();
  await page.getByRole('button', { name: 'Espelho dos Amigos' }).click();
  await expect(page.getByRole('button', { name: 'Brincar com o corpo' })).toBeFocused();
}

test('espelho dos amigos só com o controle: copia com o OK, inventa com as setas, dança e termina', async ({ page }) => {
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
  const turn = async (phase: string, step: number) => {
    for (let i = 0; i < 40 && !((await game(page).getAttribute('data-fase')) === phase && (await game(page).getAttribute('data-passo')) === String(step)); i++) await page.clock.runFor(500);
    await page.clock.runFor(4000);
  };
  for (const [i, g] of ['ARMS_RAISED', 'ARMS_OPEN', 'LEAN_RIGHT', 'LEAN_LEFT', 'BODY_CROUCHED'].entries()) {
    await turn('mostrando', i);
    await expect(game(page)).toHaveAttribute('data-coelhinha', g);
    await expect(page.locator('.quem-espelha')).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole('button', { name: 'Fazer igual' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(game(page)).toHaveAttribute('data-crianca', g);
  }
  for (const [i, [key, g]] of ([['ArrowUp', 'ARMS_RAISED'], ['ArrowLeft', 'LEAN_LEFT'], ['ArrowDown', 'BODY_CROUCHED'], ['Enter', 'ARMS_OPEN']] as const).entries()) {
    await turn('inventando', i);
    await page.keyboard.press(key);
    await expect(game(page)).toHaveAttribute('data-coelhinha', g);
    await expect(page.locator('.menina-do-espelho')).toBeFocused();
  }
  for (let i = 0; i < 10 && (await game(page).getAttribute('data-fase')) !== 'dancando'; i++) await page.clock.runFor(500);
  await expect(game(page)).toHaveAttribute('data-fase', 'dancando');
  await page.clock.runFor(34_000);
  await expect(game(page)).toHaveAttribute('data-fim', 'true');
  await expect(page.getByRole('button', { name: 'Brincar de novo' })).toBeFocused();
  expect(errors).toEqual([]);
});

test('espelho dos amigos com a câmera: ela copia a coelhinha', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/?simulador#bosque');
  await toSetup(page);
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Usar o simulador' }).click();
  for (const [step, key] of [['0', '1'], ['1', '6'], ['2', '4']] as const) {
    await expect(page.locator(`.espelho[data-fase="mostrando"][data-passo="${step}"]`)).toBeVisible({ timeout: 30_000 });
    await page.keyboard.down(key);
    await expect(game(page)).toHaveAttribute('data-fase', 'juntas', { timeout: 10_000 });
    await page.keyboard.up(key);
  }
});
