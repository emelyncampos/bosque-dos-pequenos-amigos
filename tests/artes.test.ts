import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import manifest from '../assets/manifest.json';
import dialogue from '../content/dialogue/pt-BR.json';
import type { LineId } from '../src/audio/narrator';
import { PRACTICE_STEPS } from '../src/engine/practiceSession';

describe('manifesto de artes', () => {
  it('todo arquivo citado existe, e só provisório pode ficar sem arquivo', () => {
    for (const [id, a] of Object.entries(manifest.assets)) {
      expect(['placeholder', 'em-avaliacao', 'aprovado'], id).toContain(a.status);
      if (a.src) expect(existsSync(`assets/${a.src}`), id).toBe(true);
      else expect(a.status, id).toBe('placeholder');
    }
  });
  it('cada movimento tem um cenário com arte', () => {
    for (const type of PRACTICE_STEPS) {
      const scene = manifest.cenas[type];
      expect(manifest.assets, type).toHaveProperty([scene, 'src']);
      expect(manifest.assets[scene as keyof typeof manifest.assets].src, type).toBeTruthy();
    }
  });
  it('cada movimento tem quem o demonstre, parado e fazendo', () => {
    for (const type of PRACTICE_STEPS) {
      const pair = manifest.demonstracoes[type] as (keyof typeof manifest.assets)[];
      expect(pair, type).toHaveLength(2);
      for (const id of pair) expect(manifest.assets[id]?.src, id).toBeTruthy();
    }
  });
  it('cada fala tem um rosto da raposa', async () => {
    const { moodOf } = await import('../src/components/Guide');
    for (const line of Object.keys(dialogue.falas) as LineId[]) {
      expect(manifest.assets).toHaveProperty([`raposa.corpo.${moodOf(line)}`]);
    }
  });
});
