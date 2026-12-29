import { expect, test } from 'vitest';
import lengths from '../content/dialogue/duracoes.json';
import dialogue from '../content/dialogue/pt-BR.json';

test('toda fala tem duração: é ela que marca o tempo da brincadeira, com ou sem voz', () => {
  expect(Object.keys(lengths).sort()).toEqual(Object.keys(dialogue.falas).sort());
});
