import raw from '../../content/movement-config/padrao.json';
import type { MotionConfig } from './types';

/** Todos os limites ficam em content/movement-config/padrao.json, fora do código. */
export const motionConfig = raw as unknown as MotionConfig;
