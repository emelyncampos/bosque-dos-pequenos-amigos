import { expect, test, type Page } from '@playwright/test';

const dance = (page: Page) => page.locator('.danca');
/** Só setas e OK, como no controle da TV. */
async function choose(page: Page, name: string, right: number) {
  await expect(page.getByRole('button', { name: 'Vila dos Amigos' })).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Piano do Bosque' })).toBeFocused();
  for (let i = 0; i < right; i++) await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('button', { name })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Dançar com a câmera' })).toBeFocused();
}
/** Corre o relógio e anota por onde a brincadeira passou. */
async function playUntil(page: Page, done: (phase: string, step: string) => boolean) {
  const seen: string[] = [];
  for (let i = 0; i < 700; i++) {
    const phase = (await dance(page).getAttribute('data-fase'))!;
    const step = (await dance(page).getAttribute('data-passo'))!;
    if (seen.at(-1) !== `${phase} ${step}`) seen.push(`${phase} ${step}`);
    if (done(phase, step)) return seen;
    await page.clock.runFor(400);
  }
  throw new Error(`não terminou: ${seen.join(', ')}`);
}

test('dança sem câmera: ensina, dança, pausa na mesma parte e volta direto à música', async ({ page }) => {
  await page.clock.install();
  await page.goto('/#bosque');
  await choose(page, 'Dança dos Amigos', 2);
  await page.getByRole('button', { name: 'Dançar sem câmera' }).click();
  const learned = await playUntil(page, (phase) => phase === 'dancar');
  expect(learned.filter((s) => s.startsWith('aprender'))).toEqual(['aprender bracos', 'aprender balanco', 'aprender marcha', 'aprender pulinhos']);
  await playUntil(page, (_, step) => step === 'balanco');
  const part = (await dance(page).getAttribute('data-parte'))!;
  await page.keyboard.press('p');
  await expect(page.getByText('Vamos descansar')).toBeVisible();
  await page.clock.runFor(30_000);
  await expect(dance(page)).toHaveAttribute('data-parte', part);
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.clock.runFor(5000);
  await expect(dance(page)).toHaveAttribute('data-parte', part);
  await playUntil(page, (phase) => phase === 'fim');
  await expect(page.getByRole('button', { name: 'Brincar de novo' })).toBeFocused();
  await page.keyboard.press('Enter');
  expect((await playUntil(page, (phase) => phase === 'dancar')).some((s) => s.startsWith('aprender'))).toBe(false);
});

test('estátua: a música para três vezes, todos congelam e o passarinho pousa', async ({ page }) => {
  await page.clock.install();
  await page.goto('/#bosque');
  await choose(page, 'Estátua Musical', 3);
  await page.getByRole('button', { name: 'Dançar sem câmera' }).click();
  await playUntil(page, (phase) => phase === 'estatua');
  await expect(page.locator('.passarinho')).toHaveAttribute('data-pousado', 'true');
  const states = await page.locator('.dancarino img').evaluateAll((all) => all.map((el) => getComputedStyle(el).animationPlayState));
  expect(new Set(states)).toEqual(new Set(['paused']));
  const seen = await playUntil(page, (phase) => phase === 'fim');
  expect(seen.filter((s) => s.startsWith('estatua'))).toHaveLength(3);
  await page.getByRole('button', { name: 'Voltar ao bosque' }).click();
  await expect(page.locator('.mapa')).toBeVisible();
});

test('com a câmera do mapa, a dança começa direto, o gesto faz a aula andar e a câmera apaga no fim', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/?simulador#bosque');
  await page.getByRole('button', { name: 'Escolher com o corpo' }).click();
  await page.getByRole('button', { name: 'Usar o simulador' }).click();
  await expect(page.locator('.mapa')).toHaveAttribute('data-corpo', 'true', { timeout: 20_000 });
  await page.getByRole('button', { name: 'Clareira Musical' }).click();
  await page.getByRole('button', { name: 'Dança dos Amigos' }).click();
  await expect(page.locator('.danca[data-fase="aprender"][data-passo="bracos"]')).toBeVisible({ timeout: 8000 });
  await expect(page.locator('.demonstracao')).toBeVisible();
  for (let i = 0; i < 2; i++) {
    await page.keyboard.down('1');
    await expect(page.locator('.item.crianca g[data-pose="ARMS_RAISED"]')).toBeVisible();
    await page.waitForTimeout(700);
    await page.keyboard.up('1');
    await page.waitForTimeout(900);
  }
  // Bem antes dos 20 segundos de espera.
  await expect(page.locator('.danca[data-passo="balanco"]')).toBeVisible({ timeout: 8000 });
  await expect(async () => {
    if ((await dance(page).getAttribute('data-fase')) !== 'fim') {
      await page.keyboard.press('p');
      await page.getByRole('button', { name: 'Pular esta parte' }).click({ timeout: 1000 });
    }
    await expect(dance(page)).toHaveAttribute('data-fase', 'fim', { timeout: 100 });
  }).toPass({ timeout: 40_000, intervals: [300] });
  // Câmera apagada: a figura não responde mais ao corpo.
  await page.keyboard.down('1');
  await page.waitForTimeout(1200);
  await expect(page.locator('.item.crianca g[data-pose]')).not.toHaveAttribute('data-pose', 'ARMS_RAISED');
  await page.keyboard.up('1');
  await page.getByRole('button', { name: 'Voltar ao bosque' }).click();
  await expect(page.locator('.mapa')).toBeVisible();
});
