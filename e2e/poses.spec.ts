import { expect, test, type Page } from '@playwright/test';

const game = (page: Page) => page.locator('.poses');

async function toSetup(page: Page) {
  await expect(page.getByRole('button', { name: 'Vila dos Amigos' })).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('button', { name: 'Trilha dos Movimentos' })).toBeFocused();
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Poses do bosque' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText('Chão firme, sem tapete solto')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Fazer as poses com o corpo' })).toBeFocused();
}

test('poses do bosque só com o OK: as cinco poses, sem pedir a câmera', async ({ page }) => {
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
  for (const pose of ['montanha', 'arvore', 'flamingo', 'sapinho', 'estrela']) {
    for (let i = 0; i < 40 && !((await game(page).getAttribute('data-pose')) === pose && (await game(page).getAttribute('data-fase')) === 'fazendo'); i++) await page.clock.runFor(500);
    await expect(page.getByRole('button', { name: 'Fazer a pose' })).toBeFocused();
    await expect(page.getByRole('img', { name: 'Demonstração da pose' })).toBeInViewport({ ratio: 1 });
    await page.keyboard.press('Enter');
    await expect(game(page)).toHaveAttribute('data-fase', 'olhando');
    await expect(page.locator(`.menina-na-pose[data-qual="${pose}"]`)).toHaveAttribute('data-visivel', 'true');
    await expect(page.locator(`.menina-na-pose[data-qual="${pose}"]`)).toBeInViewport({ ratio: 1 });
  }
  await page.clock.runFor(16_000);
  await expect(game(page)).toHaveAttribute('data-fim', 'true');
  await expect(page.getByRole('button', { name: 'Brincar de novo' })).toBeFocused();
  expect(errors).toEqual([]);
});

test('poses do bosque com a câmera: braços fazem a montanha, só o pé faz a árvore', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/?simulador#bosque');
  await toSetup(page);
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Usar o simulador' }).click();
  for (const [pose, key] of [['montanha', '1'], ['arvore', '8']] as const) {
    await expect(game(page)).toHaveAttribute('data-pose', pose, { timeout: 30_000 });
    await expect(game(page)).toHaveAttribute('data-fase', 'fazendo', { timeout: 15_000 });
    await page.keyboard.down(key);
    await expect(game(page)).toHaveAttribute('data-na-pose', 'true', { timeout: 5_000 });
    await expect(game(page)).toHaveAttribute('data-fase', 'olhando', { timeout: 10_000 });
    await page.keyboard.up(key);
  }
});
