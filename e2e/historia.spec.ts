import { expect, test, type Page } from '@playwright/test';

const KEY: Record<string, string> = {
  ARMS_RAISED: '1', BODY_CROUCHED: '2', LEAN_LEFT: '3', LEAN_RIGHT: '4', ARMS_EXTENDED: '5', ARMS_OPEN: '6', JUMP: '7', STEP: '4',
};

/** Abre a história com o relógio do teste, para quatro minutos passarem em segundos. */
async function toStory(page: Page) {
  await page.clock.install();
  await page.goto('/?simulador');
  await page.getByRole('button', { name: 'Começar' }).click();
  await page.getByRole('button', { name: 'Usar o simulador' }).click();
  const story = page.locator('.historia');
  for (let i = 0; i < 60 && !(await story.count()); i++) await page.clock.runFor(500);
  await expect(story).toBeVisible();
  return story;
}

test('A cesta de maçãs, do começo ao fim', async ({ page }) => {
  test.setTimeout(150_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const story = await toStory(page);
  const scenes = new Set<string>();
  const seen = new Set<string>();
  let danced = false;
  for (let i = 0; i < 1600 && (await story.count()); i++) {
    const now = await story.evaluate((el) => ({ ...el.dataset })).catch(() => null);
    if (!now) break;
    scenes.add(now.cena!);
    danced ||= now.fase === 'dancando';
    if (now.fase === 'tentando') {
      seen.add(now.movimento!);
      await page.clock.runFor(1600);
      const key = KEY[now.movimento!]!;
      // Pulos e passos se repetem: aperta e solta até a história seguir.
      for (let n = 0; n < 8 && (await story.getAttribute('data-fase').catch(() => null)) === 'tentando'; n++) {
        await page.keyboard.down(key);
        await page.clock.runFor(700);
        await page.keyboard.up(key);
        await page.clock.runFor(500);
      }
    }
    await page.clock.runFor(500);
  }
  await expect(page.getByRole('button', { name: 'Brincar de novo' })).toBeVisible();
  expect([...seen].sort()).toEqual(['ARMS_EXTENDED', 'ARMS_OPEN', 'ARMS_RAISED', 'BODY_CROUCHED', 'JUMP', 'STEP']);
  expect(danced).toBe(true);
  expect(scenes.size).toBe(8);
  await page.getByText('Resumo técnico').click();
  await expect(page.getByText('Reconhecido de primeira')).toHaveCount(16);
  expect(errors).toEqual([]);
});

test('na história, pausar apaga a câmera, continuar retoma e dá para pular', async ({ page }) => {
  const story = await toStory(page);
  await page.getByRole('button', { name: 'Pausar' }).click();
  await expect(page.getByText('A câmera está desligada.')).toBeVisible();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.clock.runFor(1000);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(story).toHaveAttribute('data-cena', '0');
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press('p');
    await page.getByRole('button', { name: 'Pular esta parte' }).click();
    await page.clock.runFor(300);
  }
  await expect(story).toHaveAttribute('data-fase', 'celebrando');
  await page.clock.runFor(4500);
  await expect(story).toHaveAttribute('data-cena', '1');
});
