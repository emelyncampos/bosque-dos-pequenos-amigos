/** Porta da ponte entre a TV e a câmera, no mesmo endereço do jogo. A ponte fica em ligacao/. */
export const onRequest = ({ request, env }) =>
  env.LIGACAO ? env.LIGACAO.fetch(request) : new Response('A ponte ainda não foi ligada a este site', { status: 503 });
