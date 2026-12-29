/** Uso na TV, longe do teclado e do mouse: setas e OK (Enter) bastam, e o jogo ocupa a tela toda. */

const FOCUSABLE = 'button, select, input, summary';

/** Controle remoto ou teclado: setas passam de um item ao outro, na ordem da tela. */
export function enableArrowNavigation(): () => void {
  const onKey = (e: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step || e.defaultPrevented) return;
    const active = document.activeElement;
    const vertical = e.key === 'ArrowUp' || e.key === 'ArrowDown';
    // Na lista, cima e baixo trocam a opção. No volume, os lados mudam o valor.
    if (active instanceof HTMLSelectElement && vertical) return;
    if (active instanceof HTMLInputElement && !vertical) return;

    // Com um aviso aberto, o foco fica dentro dele.
    const scope = document.querySelector('[role="dialog"]') ?? document;
    const items = [...scope.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.getClientRects().length > 0);
    if (items.length === 0) return;
    const at = items.indexOf(active as HTMLElement);
    const next = at < 0 ? 0 : Math.min(items.length - 1, Math.max(0, at + step));
    e.preventDefault();
    items[next]!.focus();
  };
  window.addEventListener('keydown', onKey);
  return () => window.removeEventListener('keydown', onKey);
}

/** Botão Voltar do controle da Samsung. Na brincadeira, vale como pausa; na abertura, fecha o aplicativo. */
export function enableBackKey(back: () => boolean): () => void {
  const onKey = (e: KeyboardEvent) => {
    if (e.keyCode !== 10009 && e.key !== 'XF86Back') return;
    if (back()) return e.preventDefault();
    if (document.querySelector('.movimentos, .historia, .piano, .danca, .passeio')) {
      e.preventDefault();
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      return;
    }
    const app = (window as { tizen?: { application?: { getCurrentApplication(): { exit(): void } } } }).tizen?.application;
    app?.getCurrentApplication().exit();
  };
  window.addEventListener('keydown', onKey);
  return () => window.removeEventListener('keydown', onKey);
}

/** Só funciona logo depois de um clique ou OK. Se o navegador recusar, o jogo segue na janela. */
export function enterFullscreen() {
  if (document.fullscreenElement) return;
  document.documentElement.requestFullscreen?.().catch(() => {});
}
