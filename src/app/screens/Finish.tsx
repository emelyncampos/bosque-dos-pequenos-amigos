import { lineText } from '../../audio/narrator';
import { assetUrl, sceneStyle, type AssetId } from '../../components/AssetSlot';
import { GuideLine } from '../../components/Guide';
import type { StepResult } from '../../engine/practiceSession';
import { MOTION_LABEL, OUTCOME_LABEL } from '../labels';
import { ArtButton, type ScreenProps } from './common';

const PARTY: readonly AssetId[] = [
  'personagem.ourico.oferecendo', 'personagem.coelhinha.oferecendo', 'personagem.ursinho.oferecendo', 'objeto.cesta-cheia',
];

export function Finish({ go, results }: ScreenProps & { results: StepResult[] }) {
  return (
    <main className="tela centro despedida" style={sceneStyle('cenario.casinha')}>
      <GuideLine line="fim" text={lineText('fim')} />
      <details className="resumo">
        <summary>Resumo técnico para o adulto</summary>
        <p className="miudo">Mede o reconhecimento, não a criança. Some quando você sair desta tela.</p>
        <table>
          <thead><tr><th>Movimento</th><th>Resultado</th><th>Tempo</th><th>Ajuda</th></tr></thead>
          <tbody>
            {results.map((r, i) => (
              <tr key={i}>
                <td>{MOTION_LABEL[r.type]}</td><td>{OUTCOME_LABEL[r.outcome]}</td>
                <td>{(r.ms / 1000).toFixed(1).replace('.', ',')} s</td><td>{r.assist}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
      <div className="amigos" aria-hidden="true">
        {PARTY.map((id) => <img key={id} src={assetUrl(id) ?? undefined} alt="" />)}
      </div>
      <div className="linha">
        <ArtButton art="botao.de-novo" label="Brincar de novo" focus onClick={() => go('camera')} />
        <ArtButton art="botao.casa" label="Terminar" onClick={() => go('abertura')} />
      </div>
    </main>
  );
}
