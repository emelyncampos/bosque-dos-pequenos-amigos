/* Abre o jogo publicado. A câmera fica no computador, então o aplicativo não pede acesso a nada além da internet. */
(function () {
  var JOGO = 'https://ENDERECO-DO-JOGO/';
  var text = document.getElementById('aviso');
  var again = document.getElementById('de-novo');

  function open() {
    text.textContent = 'Abrindo o Bosque…';
    again.hidden = true;
    // Sem rede, o próprio jogo abre a cópia guardada na TV. Se nada abrir em 20 s, oferece tentar de novo.
    location.href = JOGO;
    setTimeout(function () {
      text.textContent = 'O jogo não abriu. Confira o Wi-Fi da TV.';
      again.hidden = false;
      again.focus();
    }, 20000);
  }
  again.onclick = open;
  document.addEventListener('keydown', function (e) {
    if (e.keyCode === 10009) { try { tizen.application.getCurrentApplication().exit(); } catch (x) { /* fora da TV */ } }
  });
  open();
})();
