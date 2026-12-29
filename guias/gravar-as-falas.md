# Pôr voz no jogo

O jogo vem **sem vozes**. Cada fala aparece escrita na tela, para um adulto ler em voz alta. Ele não precisa de conta, assinatura nem chave de API.

Se quiser, grave as suas: a sua voz no celular serve. Pode gravar todas ou só algumas.

1. Grave cada fala da lista abaixo em um arquivo **MP3**.
2. Dê ao arquivo o nome da primeira coluna, com `.mp3` no fim. Exemplo: `abertura.mp3`.
3. Ponha os arquivos na pasta `assets/audio/falas` (crie, se não existir).
4. Acerte os tempos:

```bash
npm run falas
```

5. Abra o jogo de novo com `npm run tv` ou `npm run jogar`.

Se preferir um programa que gera voz, use a sua própria conta e siga as regras dele. **Nunca escreva a sua chave de API em um arquivo do jogo**: basta baixar os áudios prontos e pôr na pasta.

## Outros sons, também opcionais

Na pasta `assets/audio/sons`: `bosque.mp3` (fundo da floresta), `natureza-chuva.mp3`, `natureza-vento.mp3`, `natureza-passaros.mp3` e `natureza-riacho.mp3` (Cantinho do Sossego), `comemorar.mp3` e `pulo.mp3`. Os do Sossego e o do fundo tocam em repetição.

As músicas já vêm no jogo. As do Baile são instrumentais, com a letra na tela.

## As falas

| Nome do arquivo | O que dizer |
|---|---|
| `abertura` | Oi! Que bom que você chegou. Vamos brincar com o corpo? |
| `calibracao.SEM_NINGUEM` | Cadê você? Vem aqui na frente da televisão. |
| `calibracao.CHEGUE_PARA_TRAS` | Dá uns passinhos para trás. |
| `calibracao.CHEGUE_MAIS_PERTO` | Vem um pouquinho mais perto. |
| `calibracao.VENHA_PARA_O_MEIO` | Vem para o meio. |
| `calibracao.FIQUE_PARADINHO` | Agora imita uma árvore, quietinha no lugar. |
| `calibracao.MUITO_BEM` | Isso! Fica assim. |
| `calibracao.pronta` | Pronto! Já estou vendo você. |
| `perdida` | Ué, não estou te vendo. Vem para a frente da televisão. Eu espero. |
| `voltou` | Achei você! Vamos continuar. |
| `ARMS_RAISED.convite` | Levanta os dois braços, bem alto! |
| `ARMS_RAISED.repetir` | Braços lá em cima, no céu! |
| `ARMS_RAISED.demonstrar` | Olha como eu faço. Os braços vão subindo. Agora você! |
| `ARMS_RAISED.facilitar` | Pode ser um braço só. Levanta a mãozinha! |
| `ARMS_RAISED.celebrar` | Olha, ele desceu para perto de você! |
| `BODY_CROUCHED.convite` | Vamos ficar do tamanho de uma formiga? Abaixa! |
| `BODY_CROUCHED.repetir` | Abaixa, abaixa, pertinho do chão. |
| `BODY_CROUCHED.demonstrar` | Olha como eu faço. Dobro os joelhos e abaixo. Agora você! |
| `BODY_CROUCHED.facilitar` | Abaixa só um pouquinho. Já está bom! |
| `BODY_CROUCHED.celebrar` | Você passou por baixo! |
| `LEAN_LEFT.convite` | Vem para este lado, comigo! |
| `LEAN_LEFT.repetir` | Um passinho para cá. |
| `LEAN_LEFT.demonstrar` | Olha para onde eu vou. Vem junto! |
| `LEAN_LEFT.facilitar` | Pode só balançar o corpo para cá. |
| `LEAN_LEFT.celebrar` | Chegamos deste lado! |
| `LEAN_RIGHT.convite` | Agora para o outro lado! |
| `LEAN_RIGHT.repetir` | Um passinho para lá. |
| `LEAN_RIGHT.demonstrar` | Olha para onde eu vou. Vem junto! |
| `LEAN_RIGHT.facilitar` | Pode só balançar o corpo para lá. |
| `LEAN_RIGHT.celebrar` | Chegamos do outro lado! |
| `ARMS_EXTENDED.convite` | Estica os braços para a frente, para pegar! |
| `ARMS_EXTENDED.repetir` | Mãozinhas na minha direção. |
| `ARMS_EXTENDED.demonstrar` | Olha como eu faço. Os braços vão para a frente. Agora você! |
| `ARMS_EXTENDED.facilitar` | Pode ser uma mão só. Estica para mim! |
| `ARMS_EXTENDED.celebrar` | Você pegou! |
| `ARMS_OPEN.convite` | Abre bem os braços, igual a um passarinho! |
| `ARMS_OPEN.repetir` | Braços abertos, bem grandes. |
| `ARMS_OPEN.demonstrar` | Olha como eu faço. Um braço para cada lado. Agora você! |
| `ARMS_OPEN.facilitar` | Pode ser um braço só. Abre a asinha! |
| `ARMS_OPEN.celebrar` | Que equilíbrio! Ficou firme. |
| `seguir` | Tudo bem! Vamos ver outra coisa. |
| `fim` | Que brincadeira gostosa! Obrigada por brincar comigo. |
| `ep1.ola` | Oi! Eu sou a raposa. Eu moro aqui no bosque. |
| `ep1.passeio` | Hoje o dia está lindo. Vamos passear? |
| `ep1.vem.convite` | Vem comigo! Balança para um lado, e para o outro! |
| `ep1.vem.celebrar` | Isso! Lá vamos nós! |
| `ep1.cesta` | Olha! Uma cesta vazia. E quantas maçãs lá no alto! |
| `ep1.alto` | Eu não alcanço. Você me ajuda? |
| `ep1.colher.convite` | Pula bem alto, para pegar as maçãs! |
| `ep1.colher.celebrar` | Uau, que pulos! A cesta ficou cheia! |
| `ep1.levar` | Que cheirinho bom! Vou levar para a minha casa. |
| `ep1.ourico.fome` | Oi, raposa. Procurei frutas o dia todo e não achei nenhuma. |
| `ep1.ourico.barriga` | Minha barriga está até roncando. |
| `ep1.dividir` | Eu tenho uma cesta cheia. Vamos dividir com ele? |
| `ep1.ourico.convite` | Estica os braços para a frente e entrega a maçã! |
| `ep1.ourico.celebrar` | Hum, que maçã gostosa! Obrigado! |
| `ep1.contente` | Olha como ele ficou contente! Será que mais alguém quer? |
| `ep1.galho` | Opa! Tem um galho no nosso caminho. |
| `ep1.galho.convite` | Abaixa bem, para passar por baixo! |
| `ep1.flores.convite` | Pula igual a uma coelhinha! Pula, pula! |
| `ep1.flores.celebrar` | Olha quantas flores apareceram! |
| `ep1.coelhinha.oi` | Oi! Eu adoro pular entre as flores. Pula comigo! |
| `ep1.coelhinha.convite` | Vamos dividir com ela? Estica os braços e entrega a maçã! |
| `ep1.coelhinha.celebrar` | Oba, uma maçã! Obrigada! |
| `ep1.riacho` | O ursinho mora depois do riacho. Vamos passar pelo tronco. |
| `ep1.tronco.convite` | Abre bem os braços, para não balançar! |
| `ep1.ursinho.oi` | Olá! Eu estava consertando a ponte. Que fome me deu! |
| `ep1.ursinho.convite` | Estica os braços e entrega a maçã para o ursinho! |
| `ep1.ursinho.celebrar` | Que delícia! Muito obrigado! |
| `ep1.vazia` | Ué! A cesta ficou vazia. Não sobrou maçã para mim. |
| `ep1.ursinho.ideia` | Vamos colher mais, todos juntos? |
| `ep1.juntos.convite` | Todo mundo pulando! Um, dois, três e já! |
| `ep1.juntos.celebrar` | Agora tem maçã para todo mundo! |
| `ep1.piquenique` | Venham! A toalha já está no chão. |
| `ep1.sentar.convite` | Vem sentar com a gente! Abaixa, pertinho da toalha. |
| `ep1.sentar.celebrar` | Que gostoso ficar aqui com vocês! |
| `ep1.ourico.fim` | A maçã fica mais gostosa com os amigos. |
| `ep1.final` | Eu dividi as maçãs e ganhei um piquenique! |
| `ep1.entregar.repetir` | Mãozinhas para a frente, com a maçã. |
| `ep1.entregar.facilitar` | Pode ser uma mão só. Estica a mãozinha! |
| `ep1.seguir` | Tudo bem! Eu ajudo você. |
| `ep1.andando.convite` | Vamos andando! Quem será que está ali? |
| `ep1.andando.celebrar` | Olha! É o porco-espinho! |
| `ep1.ourico.danca` | Fiquei tão feliz que quero dançar! |
| `ep1.ourico.balanca` | Olha a minha barriga balançando! |
| `ep1.danca.convite` | Vamos dançar! Mexe o corpo todo! |
| `ep1.danca.bracos` | Balança os braços lá em cima! |
| `ep1.danca.pulinhos` | Agora, pulinhos! Pula, pula, pula! |
| `ep1.danca.rebola` | Rebola, rebola! Que divertido! |
| `ep1.danca.fim` | Que dança gostosa! |
| `ep1.galho2.convite` | Mais um galho! Levanta e abaixa de novo! |
| `ep1.coelhinha.fome` | Ufa! Pulei tanto que fiquei com fome! |
| `ep1.coelhinha.pula` | Pula com a gente! |
| `ep1.ursinho.festa` | Oba! Vamos fazer uma festa no bosque! |
| `JUMP.repetir` | Dá um pulinho! Eu pulo com você. |
| `JUMP.demonstrar` | Olha como eu faço. Dobro os joelhos e pulo! |
| `JUMP.facilitar` | Pode ficar na pontinha do pé, com os braços lá em cima! |
| `STEP.repetir` | Balança o corpo, assim, comigo. |
| `STEP.demonstrar` | Olha! Para um lado, depois para o outro. |
| `STEP.facilitar` | Inclina só um pouquinho. Já está bom! |
| `mapa.convite` | Vamos brincar? Aonde você quer ir? |
| `lugar.vila` | Vila dos Amigos. |
| `lugar.clareira` | Clareira Musical. |
| `lugar.trilha` | Trilha dos Movimentos. |
| `atividade.cesta` | A cesta de maçãs. |
| `atividade.piano-livre` | Piano do Bosque. |
| `atividade.piano-guiado` | Siga o amiguinho. |
| `atividade.treino` | Brincar com o corpo. |
| `mus.livre.intro` | Oi! Vamos fazer música? Pise aqui para ouvir um som. |
| `mus.livre.convite` | Experimenta outro lugar. Que som será que faz? |
| `mus.guiado.intro` | Olha como eu faço! |
| `mus.guiado.convite` | Agora, se quiser, faça comigo. |
| `mus.guiado.repetir` | Escuta de novo. É o lugar que está brilhando. |
| `mus.guiado.outra` | Agora, uma musiquinha diferente. Escuta! |
| `mus.musica.intro` | Vamos tocar uma música? Pula na pedra que brilhar! |
| `mus.musica.repetir` | É essa aqui, a que está brilhando! |
| `mus.musica.ouvir` | Olha a música que você fez! Escuta! |
| `mus.fim` | Que gostoso tocar com você! |
| `mus.depois` | Quer brincar de novo ou voltar ao bosque? |
| `mapa.corpo` | Vem passear pelo bosque! Inclina para um lado, que eu vou com você. |
| `mapa.entrar` | Quer entrar aqui? Levanta os braços! |
| `atividade.festa` | A festa na clareira. |
| `festa.ursinho.ideia` | Vamos fazer uma festa aqui na clareira? |
| `festa.ajuda` | Oba! Você me ajuda a enfeitar tudo? |
| `festa.bandeiras.convite` | Pula bem alto, para pendurar as bandeirinhas! |
| `festa.coelhinha.bandeiras` | Que lindas! Elas estão dançando no vento! |
| `festa.toalha.convite` | Abre bem os braços, para estender a toalha! |
| `festa.toalha.celebrar` | Prontinho! A toalha está no lugar. |
| `festa.flores.convite` | Abaixa e levanta, para colocar as flores no chão! |
| `festa.coelhinha.flores` | Que flores mais cheirosas! |
| `festa.ourico.torta` | Eu trouxe uma torta de maçã! |
| `festa.torta.convite` | Estica os braços e coloca a torta na toalha! |
| `festa.torta.repetir` | Mãozinhas para a frente, com a torta. |
| `festa.torta.facilitar` | Pode ser uma mão só. Eu ajudo a segurar! |
| `festa.ourico.cheirinho` | Hum, que cheirinho bom! |
| `festa.lanternas.convite` | Agora, levanta os braços bem alto, para acender as lanternas! |
| `festa.lanternas.celebrar` | Olha! Ficou tudo iluminado! |
| `festa.ursinho.noite` | Olha! A noite chegou, cheia de vaga-lumes! |
| `festa.fim` | Foi a festa mais linda do bosque! Obrigada por ajudar! |
| `atividade.danca` | Dança dos Amigos. |
| `atividade.estatua` | Estátua Musical. |
| `danca.ola` | Oi! Vem dançar com a gente? Primeiro, eu mostro os passinhos. |
| `danca.bracos.aprender` | Braços lá em cima! E agora, lá embaixo! |
| `danca.balanco.aprender` | Balança para um lado, e para o outro! |
| `danca.marcha.aprender` | Um pezinho, depois o outro! Marcha comigo! |
| `danca.pulinhos.aprender` | Agora, um pulinho! Ou fica na pontinha do pé! |
| `danca.asas.aprender` | Abre as asas, igual a um passarinho! |
| `danca.isso` | Isso! Que passinho gostoso! |
| `danca.musica` | Agora, com música! Vamos lá! |
| `danca.bracos` | Sobe os braços! Desce os braços! |
| `danca.balanco` | Balança, balança! |
| `danca.marcha` | Marcha, marcha, levantando os pezinhos! |
| `danca.pulinhos` | Pulinhos! Pula, pula, pula! |
| `danca.asas` | Voa, voa, passarinho! |
| `danca.livre` | Agora, dança do seu jeito! |
| `danca.fim` | Que dança linda! Adorei dançar com você! |
| `estatua.convite` | Vamos brincar de estátua? Quando a música parar, a gente para também! |
| `estatua.danca` | Dança, dança, do jeito que você quiser! |
| `estatua.aviso` | Vamos virar estátua! |
| `estatua.voltou` | A música voltou! Dança comigo! |
| `estatua.mais` | Mais uma vez! Mexe o corpo todo! |
| `estatua.fim` | Que estátuas mais divertidas! Adorei brincar com você! |
| `atividade.eco` | Eco Musical. |
| `mus.eco.intro` | Vamos brincar de eco? Eu toco, e depois você responde! |
| `mus.eco.corpo` | Pode responder com o pezinho, ou com os braços lá em cima! |
| `mus.eco.escuta` | Escuta só! |
| `mus.eco.convite` | Agora é você! |
| `mus.eco.igual` | Fizemos igualzinho! |
| `mus.eco.outro` | Que som gostoso você fez! |
| `mus.eco.repetir` | Vou tocar de novo. Escuta! |
| `mus.eco.fim` | Que eco mais divertido! Adorei tocar com você! |
| `atividade.jardim` | Jardim dos Sons. |
| `mus.jardim.intro` | Tem uma sementinha em cada pedra. Pisa, e olha o que acontece! |
| `mus.jardim.convite` | Experimenta outra pedra! Que flor será que nasce? |
| `mus.jardim.passarinho` | Olha! O passarinho veio ver as flores! |
| `mus.jardim.fim` | Que jardim gostoso! Adorei ficar aqui com você! |
| `atividade.orquestra` | Orquestra do Bosque. |
| `mus.orq.intro` | A orquestra do bosque chegou! Pisa num instrumento para chamar um amigo! |
| `mus.orq.abaixar` | Quando quiser silêncio, é só abaixar. |
| `mus.orq.tambor` | O porco-espinho toca o tambor! |
| `mus.orq.xilofone` | A coelhinha toca o xilofone! |
| `mus.orq.flauta` | Escuta a minha flauta! |
| `mus.orq.violao` | O ursinho toca o violão! |
| `mus.orq.convite` | Quem mais você quer ouvir? |
| `mus.orq.silencio` | Que silêncio gostoso. Quem vai tocar agora? |
| `mus.orq.fim` | Que orquestra linda! Adorei ouvir com você! |
| `atividade.maestro` | Maestro Mirim. |
| `mus.maestro.intro` | Agora é você quem comanda a orquestra! Levanta os braços, e a música começa! |
| `mus.maestro.abaixar` | Abaixa os braços, e ela fica bem baixinha. |
| `mus.maestro.todos` | Todo mundo tocando! Que lindo! |
| `mus.maestro.silencio` | Silêncio... Escuta só o bosque. |
| `mus.maestro.convite` | Levanta os braços, e os amigos tocam de novo! |
| `mus.maestro.fim` | Que concerto bonito! Os amigos adoraram tocar com você! |
| `atividade.bichinhos` | Imite os bichinhos. |
| `bichos.ola` | Vamos brincar de imitar os bichinhos? Olha quem chegou! |
| `bichos.passarinho` | O passarinho! Abre as asas e voa com ele! |
| `bichos.coelhinha` | A coelhinha! Pula com ela, ou fica na pontinha do pé! |
| `bichos.ourico` | O porco-espinho! Abaixa, vira uma bolinha, e levanta! |
| `bichos.ursinho` | O ursinho! Marcha com ele, levantando bem os pés! |
| `bichos.raposa` | Agora, eu! Acabei de acordar. Espreguiça comigo, lá em cima! |
| `bichos.coelhinha.sentada` | A coelhinha! Levanta os braços e faz as orelhinhas! |
| `bichos.ursinho.sentado` | O ursinho! Balança com ele, para um lado e para o outro! |
| `bichos.passarinho.isso` | Que voo bonito! |
| `bichos.coelhinha.isso` | Que pulinho gostoso! |
| `bichos.ourico.isso` | Que bolinha mais fofa! |
| `bichos.ursinho.isso` | Que passos de ursinho! |
| `bichos.raposa.isso` | Ai, que espreguiçada boa! |
| `bichos.isso` | Isso! Que bichinho lindo! |
| `bichos.musica` | Agora, com música! Imita quem aparecer! |
| `bichos.passarinho.musica` | Voa, passarinho! |
| `bichos.coelhinha.musica` | Pula, coelhinha! |
| `bichos.ourico.musica` | Vira bolinha! E levanta! |
| `bichos.ursinho.musica` | Marcha, ursinho! |
| `bichos.raposa.musica` | Espreguiça, raposinha! |
| `bichos.coelhinha.musica.sentada` | Mexe as orelhinhas! |
| `bichos.ursinho.musica.sentado` | Balança, ursinho! |
| `bichos.livre` | Agora, escolhe o seu bichinho preferido! |
| `bichos.fim` | Quantos bichinhos! Adorei brincar com você! |
| `lugar.sossego` | Cantinho do Sossego. |
| `atividade.folhinha` | Folhinha que sobe e desce. |
| `atividade.sons` | Sons da natureza. |
| `sos.folha.intro` | Olha a folhinha! Ela sobe e desce, bem devagar. |
| `sos.folha.sobe` | Sobe, folhinha... |
| `sos.folha.desce` | E desce... |
| `sos.folha.maos` | Se quiser, suas mãos podem ir junto com ela. |
| `sos.folha.olhar` | Ou fica só olhando. Também é gostoso. |
| `sos.folha.fim` | A folhinha pousou. Que descanso bom! |
| `sos.sons.intro` | Vamos descansar um pouquinho? Escolhe um som para a gente ouvir. |
| `sos.sons.chuva` | Uma chuva bem fininha. |
| `sos.sons.vento` | O vento nas folhas. |
| `sos.sons.passaros` | Os passarinhos cantando. |
| `sos.sons.riacho` | A água do riacho. |
| `sos.sons.outro` | Se quiser, escolhe outro som. |
| `sos.sons.fim` | Que gostoso ouvir o bosque com você! |
| `atividade.noite` | Boa noite, amigos. |
| `sos.noite.ceu` | Olha o céu, todo cor-de-rosa. O sol está indo descansar. |
| `sos.noite.dia` | Hoje a gente pulou, dançou e brincou. Que dia gostoso! |
| `sos.noite.chegou` | A noite chegou, de mansinho. E trouxe os vaga-lumes. |
| `sos.noite.vamos` | Vamos dar boa noite para os amigos? |
| `sos.noite.ursinho` | Uaaah... Que soninho gostoso. Boa noite! |
| `sos.noite.para-ursinho` | Boa noite, ursinho. |
| `sos.noite.coelhinha` | Vou sonhar com um jardim cheinho de flores. Boa noite! |
| `sos.noite.para-coelhinha` | Boa noite, coelhinha. |
| `sos.noite.ourico` | Já virei uma bolinha bem quentinha. Boa noite! |
| `sos.noite.para-ourico` | Boa noite, porco-espinho. |
| `sos.noite.lua` | Boa noite, vaga-lumes. Boa noite, lua. |
| `sos.noite.voce` | E boa noite para você, que brincou com a gente. |
| `sos.noite.fim` | Amanhã, o bosque vai estar aqui, esperando por você. |
| `atividade.alongar` | Alongamento dos amigos. |
| `sos.alongar.convite` | Vamos espreguiçar com os amigos? Bem devagarinho. |
| `sos.alongar.livre` | Se quiser, faz com a gente. Ou fica só olhando. |
| `sos.alongar.sobe` | Eu estico os braços lá para cima, pertinho das nuvens. |
| `sos.alongar.desce` | E eles descem, devagar... |
| `sos.alongar.um-lado` | Eu balanço como uma flor no vento. Para um lado... |
| `sos.alongar.outro-lado` | E para o outro... |
| `sos.alongar.abre` | Eu abro bem os braços, para abraçar o bosque inteiro. |
| `sos.alongar.abraco` | E agora, um abraço bem gostoso em você. |
| `sos.alongar.maos` | Minhas mãozinhas balançam, como folhinhas caindo. |
| `sos.alongar.fim` | Ai, que gostoso! O corpo ficou bem molinho. |
| `atividade.luzes` | Luzes do fim de tarde. |
| `sos.luzes.sol` | O sol está se despedindo do bosque. |
| `sos.luzes.uma` | Olha! Uma luzinha se acendeu. |
| `sos.luzes.outra` | E mais uma, bem amarelinha. |
| `sos.luzes.vagalumes` | Os vaga-lumes também vieram brilhar. |
| `sos.luzes.lindo` | Que lindo o nosso bosque, todo iluminado. |
| `sos.luzes.fim` | Obrigada por brincar com a gente. Até logo! |
| `lugar.jardim` | Jardim das Descobertas. |
| `atividade.plantar` | Plantar e regar. |
| `jar.plantar.oi` | Oi! Vamos plantar uma florzinha? |
| `jar.plantar.semente` | Abaixa comigo e põe a sementinha na terra. |
| `jar.plantar.caminha` | Prontinho! Ela já está na caminha dela. |
| `jar.plantar.regar` | Agora ela está com sede. Estica os bracinhos e rega comigo! |
| `jar.plantar.broto` | Olha! Nasceu um brotinho! |
| `jar.plantar.sol` | Ele quer sol. Levanta os bracinhos bem alto! |
| `jar.plantar.margarida` | Que linda! É uma margarida! |
| `jar.plantar.rosa` | Que linda! É uma flor cor-de-rosa! |
| `jar.plantar.azul` | Que linda! É uma flor azul! |
| `jar.plantar.girassol` | Que lindo! É um girassol! |
| `jar.plantar.junto` | Vem, eu faço com você. |
| `jar.plantar.mais` | Vamos plantar mais uma? |
| `jar.plantar.fim` | Nosso jardim ficou lindo! Obrigada por cuidar dele comigo. |
| `atividade.contar` | Conte comigo. |
| `jar.contar.oi` | Oi! Vamos contar pulando? |
| `jar.contar.ate-dois` | Cada pulinho faz nascer uma flor. Vamos dar dois pulinhos! |
| `jar.contar.um` | Um! |
| `jar.contar.dois` | Dois! |
| `jar.contar.tres` | Três! |
| `jar.contar.quatro` | Quatro! |
| `jar.contar.cinco` | Cinco! |
| `jar.contar.de-novo` | Vamos contar as florzinhas? |
| `jar.contar.deu-dois` | Dois pulinhos, duas florzinhas! |
| `jar.contar.ate-tres` | Agora, três pulinhos! |
| `jar.contar.deu-tres` | Três pulinhos, três florzinhas! |
| `jar.contar.ate-cinco` | Quer ir até cinco? Pula comigo! |
| `jar.contar.deu-cinco` | Cinco pulinhos, cinco florzinhas! |
| `jar.contar.junto` | Vem, pula comigo! |
| `jar.contar.fim` | Que gostoso contar com você! Obrigada por pular comigo. |
| `atividade.tamanho` | Grande e pequeno. |
| `jar.tamanho.cresce` | Oi! Eu sou grande! Cresce comigo: bracinhos lá em cima! |
| `jar.tamanho.no-alto` | Uau! Lá no alto! |
| `jar.tamanho.encolhe` | E eu sou pequenininho! Abaixa e fica do meu tamanho! |
| `jar.tamanho.embaixo` | Oi! Que bom ver você aqui embaixo! |
| `jar.tamanho.flor` | Olha! Uma flor grande e uma flor pequena. |
| `jar.tamanho.maca` | Agora, uma maçã grande e uma maçã pequena. |
| `jar.tamanho.folha` | E uma folha grande e uma folha pequena. |
| `jar.tamanho.escolha` | Braços para cima chamam a grande. Abaixar chama a pequena! |
| `jar.tamanho.grande` | A grande! Olha como ela dança! |
| `jar.tamanho.pequena` | A pequenininha! Olha como ela dança! |
| `jar.tamanho.junto` | Pode escolher. A gente espera você. |
| `jar.tamanho.fim` | Grande ou pequeno, todo mundo brinca junto. Obrigado por brincar com a gente! |
| `atividade.cores` | Cores do bosque. |
| `jar.cores.oi` | Oi! Vamos passear pelas cores do jardim? |
| `jar.cores.cade-azul` | Cadê a flor azul? Inclina para o lado dela! |
| `jar.cores.cade-amarela` | Agora, a flor amarela! |
| `jar.cores.cade-rosa` | E a flor cor-de-rosa, onde ela está? |
| `jar.cores.cade-branca` | Falta a flor branca! Vamos lá? |
| `jar.cores.achou-azul` | Achou! Azul como o céu! |
| `jar.cores.achou-amarela` | Achou! Amarela como o sol! |
| `jar.cores.achou-rosa` | Achou! Cor-de-rosa como algodão-doce! |
| `jar.cores.achou-branca` | Achou! Branca como a nuvem! |
| `jar.cores.oi-azul` | Oi, flor azul! |
| `jar.cores.oi-amarela` | Oi, flor amarela! |
| `jar.cores.oi-rosa` | Oi, flor cor-de-rosa! |
| `jar.cores.oi-branca` | Oi, flor branca! |
| `jar.cores.junto` | Olha, ela está brilhando! Vamos até lá! |
| `jar.cores.fim` | Que jardim colorido! Obrigada por passear comigo. |
| `atividade.formas` | Formas escondidas. |
| `jar.formas.oi` | Oi! Eu escondi três surpresas no jardim! |
| `jar.formas.abre` | Abre bem os bracinhos para abrir as folhas! |
| `jar.formas.biscoito` | Um biscoito! Ele é um círculo, bem redondinho! |
| `jar.formas.almofada` | Uma almofada! Ela é um quadrado, com quatro pontas! |
| `jar.formas.bandeirinha` | Uma bandeirinha! Ela é um triângulo, com três pontas! |
| `jar.formas.cade-circulo` | Cadê o círculo? Inclina para o lado dele! |
| `jar.formas.cade-triangulo` | E o triângulo, onde ele está? |
| `jar.formas.cade-quadrado` | Agora, o quadrado! |
| `jar.formas.achou-circulo` | Isso! O círculo! |
| `jar.formas.achou-triangulo` | Isso! O triângulo! |
| `jar.formas.achou-quadrado` | Isso! O quadrado! |
| `jar.formas.oi-circulo` | Oi, círculo! |
| `jar.formas.oi-triangulo` | Oi, triângulo! |
| `jar.formas.oi-quadrado` | Oi, quadrado! |
| `jar.formas.juntos` | Vamos juntos! Abre os bracinhos! |
| `jar.formas.brilha` | Olha, ele está brilhando! Vamos até lá! |
| `jar.formas.fim` | Achamos todas as formas! Obrigado por procurar comigo. |
| `atividade.casas` | Onde cada coisa mora? |
| `jar.casas.oi` | Oi! Vamos levar os bichinhos para casa? |
| `jar.casas.peixinho` | O peixinho quer nadar! Onde ele mora? |
| `jar.casas.abelhinha` | A abelhinha quer descansar! Onde ela mora? |
| `jar.casas.passarinho` | O passarinho quer dormir! Onde ele mora? |
| `jar.casas.abaixa` | É aqui! Agora abaixa, para deixar entrar! |
| `jar.casas.peixinho-entrou` | Tchibum! O peixinho mora na água! |
| `jar.casas.abelhinha-entrou` | Zum, zum! A abelhinha mora na colmeia! |
| `jar.casas.passarinho-entrou` | Piu, piu! O passarinho mora no ninho! |
| `jar.casas.aqui-laguinho` | Aqui é o laguinho, a casa do peixinho! |
| `jar.casas.aqui-colmeia` | Aqui é a colmeia, a casa da abelhinha! |
| `jar.casas.aqui-ninho` | Aqui é o ninho, a casa do passarinho! |
| `jar.casas.brilha` | Olha, a casa está brilhando! Vamos até lá! |
| `jar.casas.juntos` | Vamos juntos! Abaixa bem devagarinho! |
| `jar.casas.fim` | Todo mundo em casa! Obrigado por me ajudar. |
| `atividade.espelho` | Espelho dos Amigos |
| `espelho.oi` | Oi! Vamos brincar de espelho? Eu faço, e você faz igualzinho! |
| `espelho.cima` | Braços lá em cima, bem devagar! |
| `espelho.abertos` | Agora, abre os braços, bem grandão! |
| `espelho.lado` | Vem para este lado, comigo! |
| `espelho.outro-lado` | E agora, para o outro lado! |
| `espelho.abaixa` | Abaixa, abaixa, bem devagarinho! |
| `espelho.isso-1` | Igualzinho! |
| `espelho.isso-2` | Olha só, parece um espelho! |
| `espelho.juntinho` | Olha para mim! Vamos fazer juntinho! |
| `espelho.inventa` | Agora, você inventa! Faz um movimento, e eu copio! |
| `espelho.copia-cima` | Lá em cima! Eu também! |
| `espelho.copia-abertos` | Bem abertos! Assim, ó! |
| `espelho.copia-lado` | Para o lado! Eu vou junto! |
| `espelho.copia-abaixa` | Lá embaixo! Me espera! |
| `espelho.qualquer` | Pode ser qualquer um! Eu copio você! |
| `espelho.danca` | Agora, uma dancinha de espelho! |
| `espelho.fim` | Que espelho divertido! Adorei brincar com você! |
| `atividade.poses` | Poses do bosque |
| `poses.oi` | Vamos brincar de virar coisas do bosque? Bem devagarinho! |
| `poses.montanha` | Eu sou uma montanha! Junta as mãos, lá no alto! |
| `poses.montanha.sol` | Olha! O sol nasceu atrás da montanha! |
| `poses.arvore` | Agora, uma árvore! Levanta um pezinho, e os galhos para cima! |
| `poses.arvore.passarinho` | Um passarinho pousou na sua árvore! |
| `poses.flamingo` | Agora, um flamingo! Abre as asas e levanta um pezinho! |
| `poses.flamingo.agua` | Olha a água brilhando! Que flamingo bonito! |
| `poses.sapinho` | Agora, um sapinho! Abaixa, bem quietinho! |
| `poses.sapinho.vagalume` | Shhh! Um vaga-lume veio ver você! |
| `poses.estrela` | Agora, uma estrela! Abre os braços e as pernas, bem grandona! |
| `poses.estrela.ceu` | Uau! O céu acendeu todinho! |
| `poses.apoio` | Pode dar a mão para alguém. Ou deixar a pontinha do pé no chão! |
| `poses.assim` | Olha só, é assim! Faz do seu jeitinho! |
| `poses.fim` | Hoje você foi o bosque inteiro! |
| `atividade.flor` | Alcance a flor |
| `atividade.ponte` | Ponte do riacho |
| `ponte.oi` | Olha, uma pontinha! Vamos ajudar os amigos a atravessar? |
| `ponte.ourico` | Eu vou primeiro! Abre os braços comigo, bem grandão! |
| `ponte.ourico.chegou` | Cheguei! Que ponte gostosa! |
| `ponte.coelhinha` | Agora eu! Olha como ela balança! |
| `ponte.coelhinha.chegou` | Cheguei! Que delícia de balanço! |
| `ponte.ursinho` | Minha vez! Abre os braços, e vamos bem devagar! |
| `ponte.ursinho.balanca` | Opa, opa! Balança comigo, assim! |
| `ponte.ursinho.chegou` | Ufa! Cheguei! Foi divertido! |
| `ponte.crianca` | Agora é a sua vez! Abre os braços, e vem! |
| `ponte.crianca.balanca` | Balança para um lado, e para o outro! |
| `ponte.crianca.chegou` | Você atravessou o riacho! |
| `ponte.fim` | Todo mundo juntinho do outro lado! Adorei o passeio! |
| `flor.oi` | A abelhinha está procurando flores! Vamos ajudar? |
| `flor.coelhinha` | Olha este botãozinho! Estica os braços para a frente, bem devagar! |
| `flor.coelhinha.abriu` | Abriu! Que florzinha linda! |
| `flor.ourico` | Aqui tem um de cada lado! Abre os braços, bem grandão! |
| `flor.ourico.abriu` | Olha só! Abriram os dois! |
| `flor.ursinho` | E lá no alto tem mais um! Levanta os braços comigo! |
| `flor.ursinho.abriu` | Abriu! A abelhinha adorou! |
| `flor.livre` | Agora, estica os braços para onde você quiser! |
| `flor.fim` | Que lindo! Ficou tudo florido! |
| `atividade.passeio` | Passeio do bosque |
| `passeio.comeco` | Vamos passear pelo bosque inteiro? Vem comigo! |
| `passeio.proxima` | Agora, vamos para a próxima brincadeira! |
| `passeio.mais` | Que gostoso! Tem mais uma esperando a gente! |
| `passeio.escolha` | Qual você quer? Inclina para o lado dela! |
| `passeio.outra` | Vamos brincar de outra coisa? |
| `passeio.descanso` | Hora de descansar um pouquinho e beber água! |
| `passeio.fim` | Que passeio gostoso! Eu adorei brincar com você! |
| `atividade.baile` | Baile do Bosque! |
| `baile.comeco` | Hoje tem baile no bosque! Dança junto com a menina! |
| `baile.livre` | Agora é do seu jeito! Dança, canta, pula se quiser! |
| `baile.livre-2` | Dança livre! Inventa uma dança bem gostosa! |
| `baile.outra` | Oba! Lá vem outra música! |
| `baile.sapo` | Agora a gente dança que nem o sapinho! |
| `baile.calma` | A última é bem calminha. Vamos balançar devagar. |
| `baile.fim` | Que baile gostoso! Adorei dançar com você! |
