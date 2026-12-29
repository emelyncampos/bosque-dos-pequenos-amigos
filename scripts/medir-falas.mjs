// Depois de pôr as suas gravações em assets/audio/falas, acerta o tempo de cada fala. Uso: npm run falas
// Não usa internet, conta nem chave. Lê só arquivos .mp3.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';

const FOLDER = 'assets/audio/falas';
const LENGTHS = 'content/dialogue/duracoes.json';
const { falas } = JSON.parse(readFileSync('content/dialogue/pt-BR.json', 'utf8'));
const lengths = JSON.parse(readFileSync(LENGTHS, 'utf8'));

const RATES = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] };
const KBPS_1 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
const KBPS_2 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];

/** Soma os quadros do arquivo MP3 (camada III). */
function milliseconds(b) {
  let i = b.toString('latin1', 0, 3) === 'ID3' ? 10 + ((b[6] << 21) | (b[7] << 14) | (b[8] << 7) | b[9]) : 0;
  let seconds = 0;
  while (i + 4 <= b.length) {
    const version = (b[i + 1] >> 3) & 3;
    const kbps = (version === 3 ? KBPS_1 : KBPS_2)[b[i + 2] >> 4];
    const rate = RATES[version]?.[(b[i + 2] >> 2) & 3];
    if (b[i] !== 0xff || (b[i + 1] & 0xe0) !== 0xe0 || ((b[i + 1] >> 1) & 3) !== 1 || !kbps || !rate) { i++; continue; }
    const samples = version === 3 ? 1152 : 576;
    seconds += samples / rate;
    i += Math.floor((samples / 8 * kbps * 1000) / rate) + ((b[i + 2] >> 1) & 1);
  }
  return Math.round(seconds * 1000);
}

const files = existsSync(FOLDER) ? readdirSync(FOLDER).filter((f) => f.endsWith('.mp3')) : [];
const unknown = files.filter((f) => !(f.slice(0, -4) in falas));
let done = 0;
for (const f of files) {
  const id = f.slice(0, -4);
  if (!(id in falas)) continue;
  const ms = milliseconds(readFileSync(`${FOLDER}/${f}`));
  if (ms < 100) { console.log(`Não consegui ler ${f}. Ele é mesmo um MP3?`); continue; }
  lengths[id] = ms;
  done++;
}
writeFileSync(LENGTHS, `${JSON.stringify(lengths, null, 2)}\n`);
console.log(`${done} de ${Object.keys(falas).length} falas com voz. As outras aparecem só escritas.`);
if (unknown.length) console.log(`Nomes que o jogo não conhece: ${unknown.join(', ')}`);
