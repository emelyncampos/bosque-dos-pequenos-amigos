# Publicar a sua cópia

Serve para ter um endereço próprio, com `https`, sem deixar um computador servindo o jogo. Usa uma conta sua na [Cloudflare](https://www.cloudflare.com). Confira os limites do plano gratuito antes.

Para jogar em casa isto **não é necessário**: veja o [LEIA-ME](../README.md).

1. Na pasta do jogo, instale e monte:

```bash
npm install
```

```bash
npm run build
```

2. Entre na sua conta:

```bash
npx --prefix ligacao wrangler login
```

3. Publique a ponte, que leva os movimentos do computador para a TV:

```bash
npm --prefix ligacao install
```

```bash
npm --prefix ligacao run publicar
```

4. No painel da Cloudflare, em Workers e Pages, crie um projeto Pages ligado à sua cópia deste repositório. Comando: `npm run build`. Pasta: `dist`. Variável `NODE_VERSION`: `22`.
5. No projeto, em Settings > Bindings, crie um Service binding chamado `LIGACAO`, apontando para `bosque-ligacao`. Publique de novo.

Nunca coloque senhas ou chaves nos arquivos do jogo. Ele não precisa de nenhuma.
