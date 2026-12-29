import type { SessionProblem } from '../engine/gameSession';
import type { Outcome } from '../engine/practiceSession';
import type { MotionType } from '../motion/types';

/** Textos para o adulto. As falas da criança ficam em content/dialogue. */
export const MOTION_LABEL: Record<MotionType, string> = {
  ARMS_RAISED: 'Braços para cima',
  BODY_CROUCHED: 'Agachar',
  LEAN_LEFT: 'Ir para a esquerda',
  LEAN_RIGHT: 'Ir para a direita',
  ARMS_EXTENDED: 'Braços à frente',
  ARMS_OPEN: 'Braços abertos',
  JUMP: 'Pular',
  STEP: 'Andar',
  DANCE: 'Dançar',
};

export const OUTCOME_LABEL: Record<Outcome, string> = {
  'sem-ajuda': 'Reconhecido de primeira',
  'com-ajuda': 'Reconhecido com ajuda',
  'seguimos-juntos': 'Seguimos sem reconhecer',
};

export const PROBLEM: Record<SessionProblem, { title: string; steps: string[] }> = {
  SEM_HTTPS: { title: 'Este endereço não é seguro', steps: ['A câmera só funciona em um endereço que começa com https:// ou em localhost.'] },
  SEM_SUPORTE: { title: 'Este navegador não tem acesso à câmera', steps: ['Use o Chrome ou o Edge em um notebook ou mini PC ligado à TV por HDMI.'] },
  PERMISSAO_NEGADA: {
    title: 'A câmera está bloqueada',
    steps: ['Clique no cadeado ao lado do endereço e permita a câmera.', 'No Mac: Ajustes do Sistema, Privacidade e Segurança, Câmera, e ligue o navegador.', 'Depois, tente de novo.'],
  },
  SEM_CAMERA: { title: 'Nenhuma câmera encontrada', steps: ['Confira se o cabo USB está bem encaixado.', 'Se usar um adaptador, ligue a câmera direto no computador.'] },
  CAMERA_OCUPADA: { title: 'Outro programa está usando a câmera', steps: ['Feche chamadas de vídeo e outros programas de câmera.', 'Depois, tente de novo.'] },
  CAMERA_DESCONECTADA: { title: 'A câmera foi desconectada', steps: ['Encaixe o cabo USB de novo.', 'O jogo continua de onde parou.'] },
  SEM_LIGACAO: {
    title: 'A câmera não está ligada à TV',
    steps: ['No computador da câmera, abra a página da câmera e clique em "Conectar à TV".', 'Confira se a TV e o computador têm internet.', 'O jogo continua sozinho quando a câmera voltar.'],
  },
  CAMERA_ESCONDIDA: {
    title: 'A página da câmera ficou escondida',
    steps: ['No computador, deixe a página da câmera aberta na frente, sem outra janela por cima.', 'O jogo continua sozinho quando ela voltar.'],
  },
  CAMERA_ANTIGA: {
    title: 'A página da câmera está numa versão antiga',
    steps: ['No computador da câmera, recarregue a página. No Mac: Command + R.', 'Se este aviso continuar, feche a aba, abra de novo e espere um minuto.', 'Se ela pedir, clique em "Conectar à TV". O jogo continua sozinho.'],
  },
  MOTOR_FALHOU: { title: 'O reconhecimento não abriu', steps: ['Atualize a página.', 'Se continuar, abra o diagnóstico nos ajustes do adulto.'] },
  DESCONHECIDO: { title: 'Não foi possível ligar a câmera', steps: ['Desconecte e conecte a câmera.', 'Depois, tente de novo.'] },
};
