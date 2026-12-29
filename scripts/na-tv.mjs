// Deixa este computador servir o jogo para a TV, pelo Wi-Fi da casa. Uso: npm run tv
import { spawn } from 'node:child_process';
import { networkInterfaces } from 'node:os';

const PORT = 4173;
const home = Object.values(networkInterfaces()).flat()
  .filter((n) => n && n.family === 'IPv4' && !n.internal && !n.address.startsWith('169.254.'))
  .map((n) => n.address);

// Direto pelo Node, sem passar por npm: assim, fechar esta janela fecha tudo.
const env = { ...process.env, WRANGLER_SEND_METRICS: 'false', WRANGLER_HIDE_BANNER: 'true' };
const run = (cwd, ...args) => spawn(process.execPath, args, { cwd, env, stdio: ['ignore', 'ignore', 'inherit'] });
const parts = [
  run('ligacao', 'node_modules/wrangler/bin/wrangler.js', 'dev', '--port', '4174', '--ip', '127.0.0.1'),
  run('.', 'node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort', '--host'),
];
let stopping = false;
const stop = (code = 0) => {
  if (stopping) return;
  stopping = true;
  for (const p of parts) p.kill();
  setTimeout(() => process.exit(code), 1500);
};
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => stop());
for (const p of parts) p.on('exit', () => {
  if (stopping) return;
  console.error('\nAlgo não abriu. Feche outras janelas do jogo e tente de novo.');
  stop(1);
});

const ready = async (url) => { try { await fetch(url); return true; } catch { return false; } };
while (!stopping && !(await ready(`http://localhost:${PORT}/`) && await ready('http://127.0.0.1:4174/'))) await new Promise((r) => setTimeout(r, 500));

if (!stopping) console.log(`
O Bosque está no ar nesta casa.

  1. No navegador da TV, abra:       ${home.map((a) => `http://${a}:${PORT}`).join('   ou   ') || '(este computador está sem Wi-Fi)'}
  2. Aperte Começar. Aparece um código na TV.
  3. No Chrome deste computador:     http://localhost:${PORT}/#camera
     Digite o código e clique em Conectar à TV.

A TV e o computador precisam estar no mesmo Wi-Fi. Deixe esta janela aberta.
Para desligar: Ctrl e C.
`);
