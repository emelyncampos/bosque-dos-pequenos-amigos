# O Bosque dos Pequenos Amigos

Jogo infantil em português, para crianças de 3 a 5 anos, na TV. A criança brinca com o próprio corpo: levanta os braços, pula, inclina e dança com os amigos do bosque.

**Em desenvolvimento.** Muita coisa ainda está em teste e pode falhar.

## O que precisa

- Uma TV com navegador, ou com entrada HDMI.
- Um computador com webcam, [Node 22 ou mais novo](https://nodejs.org) e Chrome ou Edge.
- Espaço livre em frente à TV, e um adulto por perto.

Só com a TV não funciona: no aparelho em que testamos, uma Samsung de 2025, o navegador não entrega a webcam ao jogo. Por isso a câmera fica no computador.

## Instalar no computador

Baixe em **Code > Download ZIP**, abra a pasta e, no Terminal, dentro dela:

```bash
npm install
```

## Jogar na TV pelo Wi-Fi

```bash
npm run tv
```

A janela mostra o endereço para abrir no navegador da TV e o endereço da câmera, no computador. Se o computador perguntar, permita conexões da rede local. Use só no Wi-Fi da sua casa.

## Jogar com o computador ligado à TV

Com HDMI ou espelhamento de tela:

```bash
npm run jogar
```

O jogo abre em `http://localhost:4173`.

## Voz

O jogo vem **sem vozes gravadas**. As falas aparecem escritas na tela, para um adulto ler em voz alta. As músicas tocam normalmente.

Se quiser, [grave as falas você mesmo](guias/gravar-as-falas.md): o roteiro inteiro está lá. O jogo não usa conta, assinatura nem chave de API.

## Outros caminhos

- [Aplicativo na TV Samsung](tv-samsung/LEIA-ME.md), para quem tem prática.
- [Publicar a sua cópia na internet](guias/publicar-a-sua-copia.md).

## Controles

Tudo funciona com as setas e OK do controle, também sem câmera. `P` ou `Esc` pausa. Na abertura, **Visitar o bosque** mostra o mapa com todas as brincadeiras.

## Privacidade

A imagem é analisada no próprio computador. Nada é gravado, e nenhuma imagem sai dele: a TV recebe só os movimentos. Não há conta, anúncio, compra nem reconhecimento de rosto. O microfone é bloqueado.

## Cuidados

Chão livre, firme e seco, sem tapete solto nem móveis por perto. Nada de correr em direção à TV. O jogo não cuida da criança: fique por perto.

## Para quem programa

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run check` | Lint, tipos, testes e montagem |
| `npm run test:e2e` | Testes no navegador |

`http://localhost:4173/?simulador` usa um corpo de mentira. Segure `1` braços para cima, `2` agachar, `3` e `4` inclinar, `5` braços à frente, `6` braços abertos, `7` pular.

## Uso

Leia a [LICENÇA](LICENCA.md): é para jogar em casa. Não é software livre.
