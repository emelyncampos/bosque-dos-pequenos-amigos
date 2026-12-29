import { expect, test } from '@playwright/test';

test('sem gravações, a fala aparece escrita, a música toca e nada dá erro', async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('response', (r) => { if (r.status() >= 400) problems.push(r.url()); });
  await page.addInitScript(() => {
    const w = window as unknown as { tocou: string[] };
    w.tocou = [];
    for (const [name, type] of [['musica', AudioBufferSourceNode], ['nota', OscillatorNode]] as const) {
      const start = type.prototype.start;
      type.prototype.start = function (this: AudioScheduledSourceNode, ...args: []) { w.tocou.push(name); return start.apply(this, args); };
    }
  });
  const played = () => page.evaluate(() => (window as unknown as { tocou: string[] }).tocou);
  await page.goto('/?simulador#treino');
  await page.getByRole('button', { name: 'Começar' }).click();
  await page.getByRole('button', { name: 'Usar o simulador' }).click();
  await page.locator('.movimentos[data-movimento="ARMS_RAISED"][data-fase="tentando"]').waitFor({ timeout: 15_000 });
  await expect(page.locator('.fala').first()).not.toBeEmpty();
  expect(await played()).toEqual(['musica']);
  await page.keyboard.down('1');
  await page.locator('.movimentos[data-fase="celebrando"]').waitFor();
  await page.keyboard.up('1');
  // O sininho é feito na hora, sem arquivo.
  await expect.poll(async () => (await played()).includes('nota')).toBe(true);
  expect(problems).toEqual([]);
});
