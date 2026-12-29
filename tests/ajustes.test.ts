import { describe, expect, it } from 'vitest';
import dialogue from '../content/dialogue/pt-BR.json';
import { describeBrowser, verdictOf, type CheckLevel } from '../src/camera/diagnostics';
import { PRACTICE_STEPS } from '../src/engine/practiceSession';
import { DEFAULT_SETTINGS, normalizeSettings } from '../src/storage/settings';

describe('ajustes', () => {
  it('dados estranhos viram o padrão', () => {
    expect(normalizeSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(normalizeSettings({ volume: 7, minAssist: 9, videoMode: 'x', narration: 'sim' })).toEqual(DEFAULT_SETTINGS);
    expect(normalizeSettings({ volume: 0, minAssist: 2 })).toMatchObject({ volume: 0, minAssist: 2 });
  });
});

describe('falas', () => {
  it('todo movimento tem as cinco falas', () => {
    for (const t of PRACTICE_STEPS) for (const k of ['convite', 'repetir', 'demonstrar', 'facilitar', 'celebrar']) {
      expect(dialogue.falas).toHaveProperty([`${t}.${k}`]);
    }
  });
  it('nenhuma fala diz que a criança errou', () => {
    for (const text of Object.values(dialogue.falas)) expect(text).not.toMatch(/\berr(ou|ado|ada|o)\b|fracass|falhou|não conseguiu|perdeu/i);
  });
});

describe('diagnóstico', () => {
  it('reconhece a TV Samsung pelo navegador', () => {
    expect(describeBrowser('Mozilla/5.0 (SMART-TV; LINUX; Tizen 6.0) AppleWebKit/537.36 (KHTML, like Gecko) 76.0.3809.146/6.0 TV Safari/537.36')).toContain('Tizen 6.0');
  });
  it('o pior item define o veredito', () => {
    const c = (level: CheckLevel) => ({ id: level, label: '', level, detail: '' });
    expect(verdictOf([c('ok')])).toBe('pronto');
    expect(verdictOf([c('ok'), c('atencao')])).toBe('com-limites');
    expect(verdictOf([c('atencao'), c('resolver')])).toBe('falta-algo');
    expect(verdictOf([c('resolver'), c('impede')])).toBe('nao-funciona');
  });
});
