import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['publico', 'dist', 'node_modules', 'public', 'tv-samsung', 'ligacao/node_modules', 'ligacao/.wrangler', 'playwright-report', 'test-results', 'testes/voz/pagina/motor'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  { languageOptions: { globals: { ...globals.browser, ...globals.node } } },
  { files: ['src/**/*.{ts,tsx}'], plugins: { 'react-hooks': reactHooks }, rules: { ...reactHooks.configs.recommended.rules, 'react-hooks/refs': 'off' } },
  {
    // Núcleo puro: recebe tempo e corpos, devolve eventos. Sem tela, câmera, relógio ou sorteio.
    files: ['src/motion/**', 'src/engine/practiceSession.ts', 'src/engine/storySession.ts', 'src/engine/pianoSession.ts', 'src/engine/songSession.ts', 'src/engine/danceSession.ts', 'src/engine/ecoSession.ts', 'src/engine/garden.ts', 'src/engine/orchestraSession.ts', 'src/engine/maestroSession.ts', 'src/engine/calmSession.ts', 'src/engine/poseSession.ts', 'src/engine/mirrorSession.ts', 'src/engine/bridgeSession.ts', 'src/engine/flowerSession.ts', 'src/engine/tourSession.ts', 'src/engine/baileSession.ts', 'src/pose/syntheticBody.ts', 'src/pose/playerSelector.ts'],
    rules: {
      'no-restricted-imports': ['error', { patterns: ['react*', 'idb', '@mediapipe/*', '**/camera/**', '**/components/**', '**/app/**'] }],
      'no-restricted-globals': ['error', 'window', 'document', 'navigator', 'performance', 'fetch'],
      'no-restricted-properties': ['error', { object: 'Math', property: 'random' }, { object: 'Date', property: 'now' }],
    },
  },
);
