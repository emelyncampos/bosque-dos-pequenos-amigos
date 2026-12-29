import { expect, test, type Page } from '@playwright/test';

const between = (page: Page) => page.locator('main.passeio[data-cena="entre"]');
async function toSetup(page: Page) {
  await page.getByRole('button', { name: 'Passeio do bosque' }).click();
  await expect(page.getByRole('button', { name: 'Passear com o corpo' })).toBeFocused();
}
const begin = async (page: Page) => {
  await toSetup(page);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(between(page)).toBeVisible();
};
/** Espera a escolha acabar e a brincadeira começar sozinha. */
async function untilGame(page: Page) {
  for (let i = 0; i < 60 && await between(page).count(); i++) await page.clock.runFor(500);
  await expect(between(page)).toHaveCount(0);
}

test('passeio sem câmera: começa sozinho, escolhe, pula para baixo e termina a volta calma', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => { throw new Error('não devia pedir a câmera'); };
  });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.install();
  await page.goto('/#bosque');
  await begin(page);
  await expect(between(page)).toHaveAttribute('data-opcoes', '2');
  await untilGame(page);
  await expect(page.locator('main.danca[data-roteiro="bichinhos"]')).toBeVisible();
  await page.keyboard.press('ArrowDown');
  // Escolhe a segunda: a primeira volta mais adiante.
  await expect(between(page)).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('button', { name: 'Dança dos Amigos' })).toBeFocused();
  await page.keyboard.press('Enter');
  await untilGame(page);
  await expect(page.locator('main.danca[data-roteiro="danca"]')).toBeVisible();
  // A pausa também leva à próxima.
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Próxima brincadeira' }).click();
  await expect(page.getByRole('button', { name: 'Plantar e regar' })).toBeFocused();
  await untilGame(page);
  await expect(page.locator('main.plantar')).toBeVisible();
  // Esta espera a criança sem prazo: parada demais, a raposa convida para outra.
  for (let i = 0; i < 100 && !(await between(page).count()); i++) await page.clock.runFor(1000);
  await expect(page.getByRole('heading', { name: 'Vamos brincar de outra coisa?' })).toBeVisible();
  await expect(between(page)).toHaveAttribute('data-opcoes', '1');
  await untilGame(page);
  await expect(page.locator('main.ponte')).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await untilGame(page);
  await expect(page.locator('main.da-folha')).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('main.passeio[data-cena="fim"]')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Voltar ao bosque' })).toBeFocused();
  await page.keyboard.press('Enter');
  // Lembra só em que volta parou.
  await toSetup(page);
  await expect(page.getByText('Hoje começa pela volta 2 de 5.')).toBeVisible();
  await page.reload();
  await toSetup(page);
  await expect(page.getByText('Hoje começa pela volta 2 de 5.')).toBeVisible();
  expect(errors).toEqual([]);
});

test('passeio: fora dele, a brincadeira continua perguntando, e a seta para baixo não pula nada', async ({ page }) => {
  await page.clock.install();
  await page.goto('/#bosque');
  await begin(page);
  await untilGame(page);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Sair' }).click();
  await expect(page.locator('.mapa[data-lugar=""]')).toBeVisible();
  await page.getByRole('button', { name: 'Cantinho do Sossego' }).click();
  await page.getByRole('button', { name: 'Alongamento dos amigos' }).click();
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('main.alongar')).toBeVisible();
  await page.clock.runFor(120_000);
  await expect(page.getByRole('button', { name: 'Voltar ao bosque' })).toBeFocused();
});

test('passeio com a câmera: inclinar escolhe, quem fica parada é convidada para outra', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/?simulador#bosque');
  await toSetup(page);
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Usar o simulador' }).click();
  await expect(between(page)).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(4000);
  await page.keyboard.down('4');
  await expect(between(page)).toHaveAttribute('data-escolhida', '1', { timeout: 10_000 });
  await page.keyboard.up('4');
  await expect(page.locator('main.plantar')).toBeVisible({ timeout: 10_000 });
  // Parada: a raposa convida para outra, sem preparar a câmera de novo.
  await expect(page.getByRole('heading', { name: 'Vamos brincar de outra coisa?' })).toBeVisible({ timeout: 70_000 });
});

test('passeio: na volta 4, o baile toca inteiro e a próxima vem sozinha', async ({ page }) => {
  await page.clock.install();
  await page.goto('/#bosque');
  // Pula as três primeiras voltas, uma por passeio.
  for (let lap = 1; lap <= 3; lap++) {
    await begin(page);
    for (let i = 0; i < 5; i++) {
      await untilGame(page);
      await page.keyboard.press('ArrowDown');
      await expect(page.locator('main.passeio')).toBeVisible();
    }
    await page.getByRole('button', { name: 'Voltar ao bosque' }).click();
  }
  await begin(page);
  for (let i = 0; i < 3; i++) {
    await untilGame(page);
    await page.keyboard.press('ArrowDown');
    await expect(between(page)).toBeVisible();
  }
  await expect(page.getByRole('button', { name: 'Baile do Bosque' })).toBeFocused();
  await untilGame(page);
  const ball = page.locator('main.baile');
  await expect(ball).toBeVisible();
  const songs = new Set<string>();
  for (let i = 0; i < 90 && await ball.count(); i++) {
    songs.add(await ball.evaluate((el: HTMLElement) => el.dataset.musica!, undefined, { timeout: 2000 }).catch(() => ''));
    await page.clock.runFor(4000);
  }
  songs.delete('');
  expect([...songs]).toEqual(['marcha', 'ciranda', 'sapo', 'caranguejo', 'peixe']);
  await expect(page.getByRole('button', { name: 'Onde cada coisa mora?' })).toBeFocused();
});
