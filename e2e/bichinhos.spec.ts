import { expect, test } from '@playwright/test';

test('imite os bichinhos, só com o controle: um bicho por vez na frente, até o fim', async ({ page }) => {
  await page.clock.install();
  await page.goto('/#bosque');
  await page.getByRole('button', { name: 'Trilha dos Movimentos' }).click();
  await expect(page.getByRole('button', { name: 'Brincar com o corpo' })).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('button', { name: 'Imite os bichinhos' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Brincar com a câmera' })).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  const game = page.locator('.danca');
  const learned: string[] = [];
  for (let i = 0; i < 500 && (await game.getAttribute('data-fase')) !== 'fim'; i++) {
    // Tudo lido no mesmo instante: o jogo continua andando entre uma leitura e outra.
    const { animal, phase, front } = await game.evaluate((el: HTMLElement) => ({
      animal: el.dataset.bicho!, phase: el.dataset.fase!, front: [...el.querySelectorAll<HTMLElement>('.bicho[data-frente="true"]')].map((b) => b.dataset.item),
    }));
    expect(front).toEqual(animal ? [animal] : []);
    if (phase === 'aprender' && learned.at(-1) !== animal) learned.push(animal);
    await page.clock.runFor(500);
  }
  expect(learned).toEqual(['passarinho', 'coelhinha', 'ourico', 'ursinho', 'raposa']);
  await page.getByRole('button', { name: 'Voltar ao bosque' }).click();
  await expect(page.locator('.mapa')).toBeVisible();
});

test('imite os bichinhos com a câmera: abrir as asas chama o próximo bicho', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('/?simulador#bosque');
  await page.getByRole('button', { name: 'Trilha dos Movimentos' }).click();
  await page.getByRole('button', { name: 'Imite os bichinhos' }).click();
  await page.getByRole('button', { name: 'Brincar com a câmera' }).click();
  await page.getByRole('button', { name: 'Usar o simulador' }).click();
  const game = page.locator('.danca');
  await expect(game).toHaveAttribute('data-bicho', 'passarinho', { timeout: 25_000 });
  for (let i = 0; i < 2; i++) {
    await page.keyboard.down('6');
    await page.waitForTimeout(900);
    await page.keyboard.up('6');
    await page.waitForTimeout(1000);
  }
  // Bem antes dos 20 segundos de espera.
  await expect(game).toHaveAttribute('data-bicho', 'coelhinha', { timeout: 9000 });
});
