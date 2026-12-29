// Copia o motor do MediaPipe de node_modules para public/, para o jogo nunca depender de servidores de terceiros.
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pkg = join(root, 'node_modules/@mediapipe/tasks-vision');
const out = join(root, 'public/mediapipe');

// As versões a partir da 1.0 enviam métricas de uso ao Google. Não atualizar sem conferir isto.
const bundle = readFileSync(join(pkg, 'vision_bundle.mjs'), 'utf8');
if (/https?:\/\/[\w.-]*(googleapis|google)\.com|sendBeacon/.test(bundle)) {
  console.error('Esta versão do @mediapipe/tasks-vision contém telemetria. Use a 0.10.21 (ver docs/architecture/decisoes.md).');
  process.exit(1);
}

mkdirSync(out, { recursive: true });
for (const f of ['vision_wasm_internal.js', 'vision_wasm_internal.wasm', 'vision_wasm_nosimd_internal.js', 'vision_wasm_nosimd_internal.wasm']) {
  copyFileSync(join(pkg, 'wasm', f), join(out, f));
}
