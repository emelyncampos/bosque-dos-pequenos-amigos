import { expect, test, type Page } from '@playwright/test';

const garden = (page: Page) => page.locator('.plantar');

/** Só setas e OK, como no controle da TV. */
async function toSetup(page: Page, activity: string, start: string) {
  await expect(page.getByRole('button', { name: 'Vila dos Amigos' })).toBeFocused();
  for (const key of ['ArrowRight', 'ArrowRight', 'ArrowRight']) await page.keyboard.press(key);
  await expect(page.getByRole('button', { name: 'Jardim das Descobertas' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Plantar e regar' })).toBeFocused();
  for (let i = 0; i < ['Plantar e regar', 'Conte comigo', 'Grande e pequeno', 'Cores do bosque', 'Formas escondidas', 'Onde cada coisa mora?'].indexOf(activity); i++) await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('button', { name: activity })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: start })).toBeFocused();
}

test('plantar e regar só com o OK: três gestos, a flor abre, e sem outra a brincadeira se despede', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => { throw new Error('não devia pedir a câmera'); };
  });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.install();
  await page.goto('/#bosque');
  await toSetup(page, 'Plantar e regar', 'Plantar com o corpo');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  for (const [gesture, label] of [['semente', 'Plantar a sementinha'], ['agua', 'Regar'], ['sol', 'Chamar o sol']] as const) {
    for (let i = 0; i < 30 && (await garden(page).getAttribute('data-gesto')) !== gesture; i++) await page.clock.runFor(500);
    await expect(page.getByRole('button', { name: label })).toBeFocused();
    await expect(page.locator('.covinha')).toBeInViewport({ ratio: 1 });
    if (gesture === 'agua') {
      // A pausa guarda o canteiro como estava.
      await page.keyboard.press('p');
      await page.clock.runFor(60_000);
      await page.getByRole('button', { name: 'Continuar' }).click();
      await expect(garden(page)).toHaveAttribute('data-gesto', 'agua');
      await page.locator('.covinha').focus();
    }
    await page.keyboard.press('Enter');
    await expect(garden(page)).toHaveAttribute('data-fase', 'fazendo');
  }
  await page.clock.runFor(3000);
  await expect(garden(page)).toHaveAttribute('data-flores', '1');
  await expect(page.locator('.flor-do-jardim')).toBeInViewport({ ratio: 1 });
  await page.clock.runFor(45_000);
  await expect(garden(page)).toHaveAttribute('data-fim', 'true');
  await expect(page.getByRole('button', { name: 'Brincar de novo' })).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(page.locator('.mapa[data-lugar=""]')).toBeVisible();
  expect(errors).toEqual([]);
});

test('plantar e regar com a câmera: abaixar, esticar e levantar os braços fazem a flor nascer', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/?simulador#bosque');
  await toSetup(page, 'Plantar e regar', 'Plantar com o corpo');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Usar o simulador' }).click();
  await expect(garden(page)).toBeVisible({ timeout: 20_000 });
  for (const [gesture, key] of [['semente', '2'], ['agua', '5'], ['sol', '1']] as const) {
    await expect(garden(page)).toHaveAttribute('data-gesto', gesture, { timeout: 15_000 });
    await page.waitForTimeout(700);
    await page.keyboard.down(key);
    await expect(garden(page)).toHaveAttribute('data-fase', 'fazendo', { timeout: 6000 });
    await page.keyboard.up(key);
  }
  await expect(garden(page)).toHaveAttribute('data-flores', '1', { timeout: 10_000 });
});

test('conte comigo só com o OK: dois, três, e sem a rodada até cinco a brincadeira se despede', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => { throw new Error('não devia pedir a câmera'); };
  });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.install();
  await page.goto('/#bosque');
  await toSetup(page, 'Conte comigo', 'Contar pulando');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  const count = page.locator('.contar');
  for (const [round, jumps] of [['1', 2], ['2', 3]] as const) {
    for (let i = 0; i < 40 && !((await count.getAttribute('data-rodada')) === round && (await count.getAttribute('data-fase')) === 'esperando'); i++) await page.clock.runFor(500);
    for (let i = 1; i <= jumps; i++) {
      await expect(page.locator('.covinha')).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(count).toHaveAttribute('data-conta', String(i));
      await page.clock.runFor(1200);
    }
    await expect(page.locator('.flor-do-jardim')).toHaveCount(jumps);
    for (const flower of await page.locator('.flor-do-jardim').all()) await expect(flower).toBeInViewport({ ratio: 1 });
  }
  for (let i = 0; i < 40 && (await count.getAttribute('data-rodada')) !== '3'; i++) await page.clock.runFor(500);
  await page.clock.runFor(45_000);
  await expect(count).toHaveAttribute('data-fim', 'true');
  await expect(page.getByRole('button', { name: 'Brincar de novo' })).toBeFocused();
  expect(errors).toEqual([]);
});

test('conte comigo com a câmera: cada pulo faz nascer uma flor', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/?simulador#bosque');
  await toSetup(page, 'Conte comigo', 'Contar pulando');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Usar o simulador' }).click();
  const count = page.locator('.contar');
  await expect(count).toHaveAttribute('data-fase', 'esperando', { timeout: 30_000 });
  await page.waitForTimeout(700);
  for (const n of ['1', '2']) {
    await page.keyboard.down('7');
    await expect(count).toHaveAttribute('data-conta', n, { timeout: 5000 });
    await page.keyboard.up('7');
    await page.waitForTimeout(900);
  }
  await expect(count).toHaveAttribute('data-rodada', '2', { timeout: 20_000 });
});

test('grande e pequeno só com setas e OK: os dois amigos, três pares e a despedida', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => { throw new Error('não devia pedir a câmera'); };
  });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.install();
  await page.goto('/#bosque');
  await toSetup(page, 'Grande e pequeno', 'Brincar com o corpo');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  const sizes = page.locator('.tamanhos');
  const steps = [['Crescer com o ursinho', 'grande'], ['Encolher com o porco-espinho', 'pequena'], ['Flor grande', 'grande'], ['Maçã pequena', 'pequena'], ['Folha grande', 'grande']] as const;
  for (const [i, [name, size]] of steps.entries()) {
    for (let t = 0; t < 40 && !((await sizes.getAttribute('data-passo')) === String(i) && (await sizes.getAttribute('data-fase')) === 'esperando'); t++) await page.clock.runFor(500);
    if (name === 'Maçã pequena') await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('button', { name })).toBeFocused();
    await expect(page.getByRole('button', { name })).toBeInViewport({ ratio: 1 });
    await page.keyboard.press('Enter');
    await expect(sizes).toHaveAttribute('data-escolha', size);
  }
  await page.clock.runFor(16_000);
  await expect(sizes).toHaveAttribute('data-fim', 'true');
  await expect(page.getByRole('button', { name: 'Brincar de novo' })).toBeFocused();
  expect(errors).toEqual([]);
});

test('grande e pequeno com a câmera: braços para cima e abaixar escolhem', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/?simulador#bosque');
  await toSetup(page, 'Grande e pequeno', 'Brincar com o corpo');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Usar o simulador' }).click();
  const sizes = page.locator('.tamanhos');
  for (const [step, key, size] of [['0', '1', 'grande'], ['1', '2', 'pequena'], ['2', '2', 'pequena']] as const) {
    await expect(sizes).toHaveAttribute('data-passo', step, { timeout: 30_000 });
    await expect(sizes).toHaveAttribute('data-fase', 'esperando', { timeout: 15_000 });
    await page.waitForTimeout(700);
    await page.keyboard.down(key);
    await expect(sizes).toHaveAttribute('data-escolha', size, { timeout: 6000 });
    await page.keyboard.up(key);
  }
});

test('cores do bosque só com setas e OK: outra flor ganha um oi, e as quatro cores chegam ao fim', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => { throw new Error('não devia pedir a câmera'); };
  });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.install();
  await page.goto('/#bosque');
  await toSetup(page, 'Cores do bosque', 'Passear com o corpo');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  const colors = page.locator('.cores');
  for (const [call, name] of ['Flor azul', 'Flor amarela', 'Flor cor-de-rosa', 'Flor branca'].entries()) {
    for (let t = 0; t < 40 && !((await colors.getAttribute('data-chamada')) === String(call) && (await colors.getAttribute('data-fase')) === 'esperando'); t++) await page.clock.runFor(500);
    if (call === 0) {
      await expect(page.getByRole('button', { name: 'Flor branca' })).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(page.getByText('Oi, flor branca!')).toBeVisible();
      await expect(colors).toHaveAttribute('data-brilha', 'true');
    }
    const flower = page.getByRole('button', { name });
    const away = Number(await colors.getAttribute('data-alvo')) - Number(await colors.getAttribute('data-lugar'));
    for (let i = 0; i < Math.abs(away); i++) await page.keyboard.press(away > 0 ? 'ArrowRight' : 'ArrowLeft');
    await expect(flower).toBeFocused();
    await expect(flower).toBeInViewport({ ratio: 1 });
    await page.keyboard.press('Enter');
    await expect(colors).toHaveAttribute('data-fase', 'achou');
  }
  await page.clock.runFor(16_000);
  await expect(colors).toHaveAttribute('data-fim', 'true');
  await expect(page.getByRole('button', { name: 'Brincar de novo' })).toBeFocused();
  expect(errors).toEqual([]);
});

test('cores do bosque com a câmera: inclinar e ficar reta de novo escolhe a flor', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/?simulador#bosque');
  await toSetup(page, 'Cores do bosque', 'Passear com o corpo');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Usar o simulador' }).click();
  const colors = page.locator('.cores');
  for (const [call, key] of [['0', '4'], ['1', '3']] as const) {
    await expect(colors).toHaveAttribute('data-chamada', call, { timeout: 30_000 });
    await expect(colors).toHaveAttribute('data-fase', 'esperando', { timeout: 15_000 });
    // Do canto direito ao esquerdo são duas inclinadas; ficar reta entre elas não traz a menina de volta.
    for (let n = key === '4' ? 1 : 2; n > 0; n--) {
      await page.keyboard.down(key);
      await page.waitForTimeout(600);
      await page.keyboard.up(key);
      await page.waitForTimeout(500);
    }
    await expect(colors).toHaveAttribute('data-fase', 'achou', { timeout: 10_000 });
    await expect(page.locator('.flor-que-chama').nth(key === '4' ? 2 : 0)).toBeFocused();
  }
});

test('formas escondidas só com setas e OK: abre as folhas e anda até cada forma', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => { throw new Error('não devia pedir a câmera'); };
  });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.install();
  await page.goto('/#bosque');
  await toSetup(page, 'Formas escondidas', 'Procurar com o corpo');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  const game = page.locator('.cores[data-jogo="formas"]');
  const until = async (want: Record<string, string>) => {
    for (let t = 0; t < 40; t++) {
      const now = await Promise.all(Object.keys(want).map((k) => game.getAttribute(k)));
      if (Object.values(want).every((v, i) => v === now[i])) return;
      await page.clock.runFor(500);
    }
    throw new Error(`não chegou a ${JSON.stringify(want)}`);
  };
  for (const [i, name] of ['Círculo', 'Quadrado', 'Triângulo'].entries()) {
    await until({ 'data-fase': 'abrindo', 'data-abertas': String(i) });
    await expect(page.locator('.flor-que-chama').nth(i)).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('button', { name })).toBeVisible();
  }
  for (const [call, name] of ['Círculo', 'Triângulo', 'Quadrado'].entries()) {
    await until({ 'data-fase': 'esperando', 'data-chamada': String(call) });
    const away = Number(await game.getAttribute('data-alvo')) - Number(await game.getAttribute('data-lugar'));
    for (let i = 0; i < Math.abs(away); i++) await page.keyboard.press(away > 0 ? 'ArrowRight' : 'ArrowLeft');
    await expect(page.getByRole('button', { name })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(game).toHaveAttribute('data-fase', 'achou');
  }
  await page.clock.runFor(16_000);
  await expect(game).toHaveAttribute('data-fim', 'true');
  await expect(page.getByRole('button', { name: 'Brincar de novo' })).toBeFocused();
  expect(errors).toEqual([]);
});

test('formas escondidas com a câmera: braços abertos abrem as folhas, e andar escolhe a forma', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/?simulador#bosque');
  await toSetup(page, 'Formas escondidas', 'Procurar com o corpo');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Usar o simulador' }).click();
  const game = page.locator('.cores[data-jogo="formas"]');
  for (const n of [1, 2, 3]) {
    await expect(game).toHaveAttribute('data-fase', 'abrindo', { timeout: 30_000 });
    await page.keyboard.down('6');
    await expect(game).toHaveAttribute('data-abertas', String(n), { timeout: 10_000 });
    await page.keyboard.up('6');
  }
  await expect(game).toHaveAttribute('data-fase', 'esperando', { timeout: 20_000 });
  await page.keyboard.down('3');
  await expect(game).toHaveAttribute('data-fase', 'achou', { timeout: 10_000 });
  await page.keyboard.up('3');
});

test('onde cada coisa mora só com setas e OK: outra casa ganha uma explicação, e todos chegam', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => { throw new Error('não devia pedir a câmera'); };
  });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.install();
  await page.goto('/#bosque');
  await toSetup(page, 'Onde cada coisa mora?', 'Levar para casa com o corpo');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  const game = page.locator('.cores[data-jogo="casas"]');
  for (const [call, name] of ['Laguinho', 'Colmeia', 'Ninho'].entries()) {
    for (let t = 0; t < 40 && !((await game.getAttribute('data-chamada')) === String(call) && (await game.getAttribute('data-fase')) === 'esperando'); t++) await page.clock.runFor(500);
    if (call === 0) {
      await page.keyboard.press('Enter');
      await expect(page.getByText('Aqui é o ninho, a casa do passarinho!')).toBeVisible();
      await expect(game).toHaveAttribute('data-brilha', 'true');
    }
    const away = Number(await game.getAttribute('data-alvo')) - Number(await game.getAttribute('data-lugar'));
    for (let i = 0; i < Math.abs(away); i++) await page.keyboard.press(away > 0 ? 'ArrowRight' : 'ArrowLeft');
    await expect(page.getByRole('button', { name })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(game).toHaveAttribute('data-fase', 'chegou');
    await page.keyboard.press('Enter');
    await expect(game).toHaveAttribute('data-fase', 'achou');
    await expect(page.locator('.bichinho[data-em-casa="true"]')).toHaveCount(call + 1);
  }
  await page.clock.runFor(16_000);
  await expect(game).toHaveAttribute('data-fim', 'true');
  await expect(page.getByRole('button', { name: 'Brincar de novo' })).toBeFocused();
  expect(errors).toEqual([]);
});

test('onde cada coisa mora com a câmera: andar chega à casa, e abaixar deixa o bichinho entrar', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/?simulador#bosque');
  await toSetup(page, 'Onde cada coisa mora?', 'Levar para casa com o corpo');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Usar o simulador' }).click();
  const game = page.locator('.cores[data-jogo="casas"]');
  for (const [call, key] of [['0', '3'], ['1', '4']] as const) {
    await expect(game).toHaveAttribute('data-chamada', call, { timeout: 30_000 });
    await expect(game).toHaveAttribute('data-fase', 'esperando', { timeout: 15_000 });
    await page.keyboard.down(key);
    await expect(game).toHaveAttribute('data-fase', 'chegou', { timeout: 10_000 });
    await page.keyboard.up(key);
    await page.keyboard.down('2');
    await expect(game).toHaveAttribute('data-fase', 'achou', { timeout: 10_000 });
    await page.keyboard.up('2');
  }
});
