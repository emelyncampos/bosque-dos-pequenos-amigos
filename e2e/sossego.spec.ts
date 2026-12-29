import { expect, test, type Page } from '@playwright/test';

/** Só setas e OK, como no controle da TV. */
async function toQuietPlace(page: Page) {
  await page.goto('/#bosque');
  await expect(page.getByRole('button', { name: 'Vila dos Amigos' })).toBeFocused();
  for (const key of ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight']) await page.keyboard.press(key);
  await expect(page.getByRole('button', { name: 'Cantinho do Sossego' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Folhinha que sobe e desce' })).toBeFocused();
}

test('folhinha: anda sozinha, descansa na pausa, pousa e volta ao bosque', async ({ page }) => {
  await page.clock.install();
  await toQuietPlace(page);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Descansar sem câmera' })).toBeFocused();
  await page.keyboard.press('Enter');
  const leaf = page.locator('.sossego');
  await expect(leaf).toHaveAttribute('data-altura', '0.00');
  await expect(page.locator('.folha-calma img')).toBeInViewport({ ratio: 1 });
  await expect(page.locator('.quem-descansa')).toBeInViewport({ ratio: 1 });
  await page.clock.runFor(10_000);
  const height = Number(await leaf.getAttribute('data-altura'));
  expect(height).toBeGreaterThan(0.3);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Vamos descansar' })).toBeVisible();
  const paused = await leaf.getAttribute('data-altura');
  await page.clock.runFor(5000);
  await expect(leaf).toHaveAttribute('data-altura', paused!);
  await page.keyboard.press('Enter');
  await page.clock.runFor(85_000);
  await expect(leaf).toHaveAttribute('data-fim', 'true');
  await expect(page.getByRole('button', { name: 'Brincar de novo' })).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(page.locator('.mapa[data-lugar=""]')).toBeVisible();
});

test('sons da natureza: escolhe com setas e OK, um por vez, sem pedir a câmera', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => { throw new Error('não devia pedir a câmera'); };
  });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.install();
  await toQuietPlace(page);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  const sounds = page.locator('.sons');
  await expect(page.getByRole('button', { name: 'Chuva' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(sounds).toHaveAttribute('data-som', 'chuva');
  for (const key of ['ArrowRight', 'ArrowRight', 'ArrowRight', 'Enter']) await page.keyboard.press(key);
  await expect(sounds).toHaveAttribute('data-som', 'riacho');
  await expect(page.locator('.som[aria-pressed="true"]')).toHaveCount(1);
  await page.keyboard.press('p');
  await page.getByRole('button', { name: 'Terminar a brincadeira' }).click();
  await expect(sounds).toHaveAttribute('data-fim', 'true');
  await page.clock.runFor(8000);
  await page.keyboard.press('Enter');
  // De novo, sem escolher: os passarinhos cantam sozinhos.
  await expect(sounds).toHaveAttribute('data-som', '');
  await page.clock.runFor(15_000);
  await expect(sounds).toHaveAttribute('data-som', 'passaros');
  expect(errors).toEqual([]);
});

test('folhinha com a câmera: a menina acompanha os braços, e a câmera apaga no fim', async ({ page }) => {
  await page.goto('/?simulador#bosque');
  await page.getByRole('button', { name: 'Cantinho do Sossego' }).click();
  await page.getByRole('button', { name: 'Folhinha que sobe e desce' }).click();
  await page.getByRole('button', { name: 'Descansar com a câmera' }).click();
  await page.getByRole('button', { name: 'Usar o simulador' }).click();
  await expect(page.locator('.quem-descansa svg')).toBeVisible({ timeout: 20_000 });
  await page.waitForTimeout(500);
  await page.keyboard.down('1');
  await expect(page.locator('.quem-descansa [data-pose="ARMS_RAISED"]')).toBeVisible();
  await expect(page.locator('.folha-calma')).toHaveAttribute('data-brilha', 'true');
  await page.keyboard.up('1');
  await page.keyboard.press('p');
  await page.getByRole('button', { name: 'Terminar a brincadeira' }).click();
  await expect(page.getByRole('dialog', { name: 'Quer brincar de novo ou voltar ao bosque?' })).toBeVisible({ timeout: 10_000 });
});

test('boa noite, amigos: anda sozinha até o fim, e o OK só apaga uma lanterna', async ({ page }) => {
  await page.clock.install();
  await toQuietPlace(page);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('button', { name: 'Boa noite, amigos' })).toBeFocused();
  await page.keyboard.press('Enter');
  const story = page.locator('.noite');
  await expect(story).toHaveAttribute('data-noite', 'false');
  await expect(page.locator('.amigo-da-noite > img')).toHaveCount(4);
  await page.clock.runFor(20_000);
  await expect(story).toHaveAttribute('data-noite', 'true');
  await expect(page.getByRole('button', { name: 'Apagar a lanterna: ursinho' })).toBeFocused();
  await expect(page.getByRole('button', { name: 'Apagar a lanterna: ursinho' })).toBeInViewport({ ratio: 1 });
  await page.keyboard.press('Enter');
  await expect(story).toHaveAttribute('data-apagadas', '1');
  await expect(story).toHaveAttribute('data-dormindo', '0');
  await page.keyboard.press('p');
  await expect(page.getByRole('dialog', { name: 'Vamos descansar' })).toBeVisible();
  await page.clock.runFor(60_000);
  await expect(story).toHaveAttribute('data-dormindo', '0');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.clock.runFor(100_000);
  await expect(story).toHaveAttribute('data-dormindo', '4');
  await expect(story).toHaveAttribute('data-fim', 'true');
  await expect(page.getByRole('button', { name: 'Voltar ao bosque' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('.mapa[data-lugar=""]')).toBeVisible();
});

test('alongamento: a menina mostra cada gesto, sem câmera, e termina sozinho', async ({ page }) => {
  await page.clock.install();
  await toQuietPlace(page);
  const card = page.getByRole('button', { name: 'Alongamento dos amigos' });
  await expect(card).toBeInViewport({ ratio: 1 });
  await card.click();
  const screen = page.locator('.alongar');
  await expect(screen).toHaveAttribute('data-gesto', 'crianca.parada');
  await expect(page.locator('.menina-da-roda')).toBeInViewport({ ratio: 1 });
  for (let i = 0; i < 40 && (await screen.getAttribute('data-gesto')) !== 'crianca.ARMS_RAISED'; i++) await page.clock.runFor(1000);
  await expect(page.locator('.menina-da-roda img[data-visivel="true"]')).toHaveCount(1);
  await expect(page.locator('.amigo-da-roda[data-fala="true"]')).toHaveAttribute('data-quem', 'ursinho');
  await page.keyboard.press('p');
  await expect(page.getByRole('dialog', { name: 'Vamos descansar' })).toBeVisible();
  await page.clock.runFor(60_000);
  await expect(screen).toHaveAttribute('data-gesto', 'crianca.ARMS_RAISED');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.clock.runFor(110_000);
  await expect(screen).toHaveAttribute('data-fim', 'true');
  await expect(page.getByRole('button', { name: 'Voltar ao bosque' })).toBeFocused();
});

test('luzes do fim de tarde: acendem sozinhas, e o OK acende uma antes da hora', async ({ page }) => {
  await page.clock.install();
  await toQuietPlace(page);
  const card = page.getByRole('button', { name: 'Luzes do fim de tarde' });
  await expect(card).toBeInViewport({ ratio: 1 });
  await card.click();
  const scene = page.locator('.luzes');
  await expect(scene).toHaveAttribute('data-acesas', '0');
  for (const n of [1, 2, 3]) await expect(page.getByRole('button', { name: `Acender a lanterna ${n}` })).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('button', { name: 'Acender a lanterna 1' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(scene).toHaveAttribute('data-acesas', '1');
  await expect(scene).toHaveAttribute('data-passo', '0');
  await page.keyboard.press('p');
  await expect(page.getByRole('dialog', { name: 'Vamos descansar' })).toBeVisible();
  await page.clock.runFor(60_000);
  await expect(scene).toHaveAttribute('data-passo', '0');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.clock.runFor(80_000);
  await expect(scene).toHaveAttribute('data-acesas', '3');
  await expect(scene).toHaveAttribute('data-vagalumes', 'true');
  await expect(page.getByRole('button', { name: 'Voltar ao bosque' })).toBeFocused();
});
