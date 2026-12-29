import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

test('cada animação do css tem um nome só dela: a repetida trocaria a da outra tela em silêncio', () => {
  const css = readFileSync('src/app/styles/app.css', 'utf8');
  const names = [...css.matchAll(/@keyframes ([\w-]+)/g)].map((m) => m[1]);
  expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([]);
});
