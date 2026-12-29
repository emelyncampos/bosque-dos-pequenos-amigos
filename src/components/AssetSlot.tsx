import type { CSSProperties, ReactNode } from 'react';
import type { MotionType } from '../motion/types';
import manifest from '../../assets/manifest.json';

export type AssetId = keyof typeof manifest.assets;

const files = import.meta.glob<string>('../../assets/**/*.{png,webp,jpg,svg}', { eager: true, query: '?url', import: 'default' });

/** Endereço da arte, ou null enquanto só existe o provisório. */
export function assetUrl(id: AssetId): string | null {
  const src = manifest.assets[id].src as string | null;
  return src ? (files[`../../assets/${src}`] ?? null) : null;
}

/** Cenário de fundo da tela. Sem a arte, fica o papel liso. */
export function sceneStyle(id: AssetId, veiled = true): CSSProperties | undefined {
  const url = assetUrl(id);
  if (url && !veiled) return { backgroundImage: `url(${url})` };
  return url ? { backgroundImage: `linear-gradient(var(--veu-cenario), var(--veu-cenario)), url(${url})` } : undefined;
}

const scenes = manifest.cenas as Record<MotionType, AssetId>;
const allScenes = [...new Set(Object.values(scenes))];

/**
 * Todos os cenários ficam carregados e só um aparece: a troca é suave e não pisca.
 * `walk`, de 0 a 1, faz a paisagem andar enquanto a criança dá passos.
 */
export function SceneryOf({ ids, current, walk = null }: { ids: readonly AssetId[]; current: AssetId; walk?: number | null }) {
  return (
    <div className="cenario" aria-hidden="true">
      {[...new Set(ids)].map((id) => <div key={id} style={{ ...sceneStyle(id), ...(walk !== null && id === current && { transform: `scale(1.2) translateX(${8 - 16 * walk}%)` }) }} data-visivel={id === current} />)}
    </div>
  );
}
export const Scenery = ({ type }: { type: MotionType }) => <SceneryOf ids={allScenes} current={scenes[type]} />;

/** Item dentro de um desenho SVG: usa a arte do manifesto e, sem ela, o provisório. */
export function SvgAsset({ id, size, children }: { id: AssetId; size: number; children: ReactNode }) {
  const url = assetUrl(id);
  return url ? <image href={url} x={-size / 2} y={-size / 2} width={size} height={size} /> : <>{children}</>;
}

/** Verdadeiro enquanto a arte só existe como provisório. */
export const isPlaceholder = (id: AssetId) => manifest.assets[id].src === null;

export const PlaceholderTag = ({ children = 'Visual provisório' }: { children?: string }) => <span className="tag-provisorio">{children}</span>;
