import { useEffect, useState } from 'react';
import { Button, type ScreenProps } from '../app/screens/common';
import { runDiagnostics, VERDICT_TEXT, verdictOf, type Check } from '../camera/diagnostics';

const MARK = { ok: 'Certo', atencao: 'Atenção', resolver: 'Resolver', impede: 'Impede' } as const;

export function DiagnosticsScreen({ go, link }: ScreenProps) {
  const [checks, setChecks] = useState<Check[] | null>(null);
  const [copied, setCopied] = useState(false);
  const remote = link !== null;
  useEffect(() => void runDiagnostics(remote).then(setChecks), [remote]);
  if (!checks) return <main className="tela centro"><p>Verificando…</p></main>;
  const verdict = verdictOf(checks);
  const report = [VERDICT_TEXT[verdict], ...checks.map((c) => `[${MARK[c.level]}] ${c.label}: ${c.detail}`), navigator.userAgent].join('\n');
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(report);
      setCopied(true);
    } catch { /* o texto continua visível na tela */ }
  };
  return (
    <main className="tela pagina">
      <h1>Diagnóstico deste aparelho</h1>
      <p className="veredito" data-veredito={verdict}>{VERDICT_TEXT[verdict]}</p>
      <ul className="checagens">
        {checks.map((c) => (
          <li key={c.id} data-nivel={c.level}><strong>{MARK[c.level]}</strong><span>{c.label}</span><span>{c.detail}</span></li>
        ))}
      </ul>
      <p className="miudo">{navigator.userAgent}</p>
      <div className="linha">
        <Button focus onClick={() => go('laboratorio')}>Testar com a câmera</Button>
        <Button kind="secundario" onClick={() => void copy()}>{copied ? 'Copiado' : 'Copiar relatório'}</Button>
        <Button kind="secundario" onClick={() => go('ajustes')}>Voltar</Button>
      </div>
    </main>
  );
}
