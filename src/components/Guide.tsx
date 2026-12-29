import type { LineId } from '../audio/narrator';
import { assetUrl, type AssetId } from './AssetSlot';

type Mood = 'falando' | 'calma' | 'feliz' | 'rindo' | 'surpresa';

/** Expressão de quem conduz, conforme o que está sendo dito. */
export function moodOf(line: LineId | null): Mood {
  if (!line) return 'falando';
  if (line.endsWith('.celebrar')) return 'rindo';
  if (line === 'perdida' || line === 'calibracao.SEM_NINGUEM') return 'surpresa';
  if (line === 'fim' || line === 'voltou' || line === 'calibracao.MUITO_BEM' || line === 'calibracao.pronta') return 'feliz';
  if (line === 'seguir' || line.endsWith('.facilitar')) return 'calma';
  return 'falando';
}

/** A raposa e o que ela está dizendo, para a criança saber quem conversa com ela. */
export function GuideLine({ line, text, walking = false }: { line: LineId | null; text: string; walking?: boolean }) {
  const mood = moodOf(line);
  return (
    <div className="fala-guia" data-expressao={mood}>
      {walking ? <WalkingFox /> : <img className="raposa" key={mood} src={assetUrl(`raposa.corpo.${mood}`) ?? undefined} alt="" />}
      <p className="fala" aria-live="polite">{text}</p>
    </div>
  );
}

const STEPS = [1, 2, 3, 4, 5, 6] as const;

/** Raposa andando no lugar, enquanto a câmera ou o motor carregam. */
export function WalkingFox() {
  return (
    <div className="raposa andando">
      {STEPS.map((n) => <img key={n} src={assetUrl(`raposa.andar.${n}`) ?? undefined} alt="" />)}
    </div>
  );
}

/** Um amigo dançando: dois quadros, trocados no compasso da música. */
export function Dancer({ id }: { id: string }) {
  return (
    <div className="dancarino">
      {[1, 2].map((n) => <img key={n} src={assetUrl(`personagem.${id}.danca.${n}` as AssetId) ?? undefined} alt="" />)}
    </div>
  );
}
