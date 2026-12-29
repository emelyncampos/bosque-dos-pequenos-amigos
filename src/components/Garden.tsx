import { plant } from '../engine/garden';
import { assetUrl, type AssetId } from './AssetSlot';

/** Na ordem das pedras: folha, flor, gota e sol. */
const FLOWERS: readonly AssetId[] = ['flor.branca', 'flor.rosa', 'flor.azul', 'flor.amarela'];
const COLORS = ['var(--cor-papel-claro)', 'var(--cor-ferrugem)', 'var(--cor-azul)', 'var(--cor-luz)'];

/** Flor simples de engenharia, até chegarem as pintadas (`flor.*` no manifesto). */
const Sketch = ({ kind }: { kind: number }) => (
  <svg viewBox="0 0 60 100" aria-hidden="true">
    <path className="caule" d="M30 98V34M30 78C14 76 10 66 9 58 22 58 29 66 30 78ZM30 70C46 68 50 58 51 50 38 50 31 58 30 70Z" />
    {Array.from({ length: 5 + kind }, (_, i) => <ellipse key={i} cx="30" cy="15" rx={9 - kind * 0.8} ry="12" fill={COLORS[kind]} transform={`rotate(${(i * 360) / (5 + kind)} 30 28)`} />)}
    <circle cx="30" cy="28" r="7" />
  </svg>
);

/** O canteiro da criança. Fica só na tela: cada visita começa um novo. */
export function Garden({ presses, stones }: { presses: readonly number[]; stones: number }) {
  return (
    <div className="canteiro" aria-hidden="true">
      {plant(presses, stones).map(({ bed, kind, born }) => {
        const url = assetUrl(FLOWERS[kind]!);
        return (
          <span key={born} className="flor-nasce" data-fila={bed % 2 ? 'frente' : 'fundo'} style={{ left: `${((bed + 0.5) / 24) * 100}%`, marginBottom: `${((bed * 7) % 5) * 0.7}vh` }}>
            {url ? <img src={url} alt="" /> : <Sketch kind={kind} />}
          </span>
        );
      })}
    </div>
  );
}
