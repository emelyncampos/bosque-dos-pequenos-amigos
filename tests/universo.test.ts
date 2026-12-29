import { expect, test } from 'vitest';
import raw from '../content/universo.json';
import dialogue from '../content/dialogue/pt-BR.json';
import manifest from '../assets/manifest.json';
import { EPISODES } from '../src/app/episodes';
import { PLACES, TRAIL } from '../src/app/universe';

test('toda brincadeira existe uma vez, tem lugar, arte e nome falado', () => {
  const ids = raw.brincadeiras.map((b) => b.id);
  expect(new Set(ids).size).toBe(ids.length);
  const placed = raw.lugares.flatMap((l) => l.brincadeiras);
  expect([...new Set(placed)].sort()).toEqual([...ids].sort());
  for (const b of raw.brincadeiras) {
    expect(dialogue.falas).toHaveProperty([b.fala]);
    expect(manifest.assets[b.arte as keyof typeof manifest.assets].src, b.id).toBeTruthy();
    if ('episodio' in b) expect(EPISODES).toHaveProperty(b.episodio!);
  }
});
test('as brincadeiras de antes continuam lá, e lugar vazio não aparece', () => {
  expect(raw.brincadeiras.filter((b) => b.status === 'publicada').map((b) => b.id)).toEqual(['a-cesta-de-macas', 'treino-movimentos']);
  expect(raw.lugares).toHaveLength(6);
  expect(PLACES.map((p) => p.id)).toEqual(['vila', 'trilha', 'clareira-musical', 'jardim', 'sossego']);
  expect(TRAIL.filter((p) => p.lugar).map((p) => p.lugar)).toEqual(PLACES.map((p) => p.id));
});
