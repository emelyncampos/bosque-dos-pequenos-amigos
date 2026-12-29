import basket from '../../content/episodes/a-cesta-de-macas.json';
import party from '../../content/episodes/festa-na-clareira.json';
import type { Episode } from '../engine/storySession';

export const EPISODES = {
  // A história termina na festa, que também se brinca sozinha.
  'a-cesta-de-macas': { ...basket, cenas: [...basket.cenas, ...party.cenas] } as unknown as Episode,
  'festa-na-clareira': party as unknown as Episode,
};
export type EpisodeId = keyof typeof EPISODES;
