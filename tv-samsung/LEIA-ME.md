# Aplicativo para TV Samsung

Opcional, para quem já tem prática com programas de desenvolvedor. **No navegador da TV o jogo é o mesmo, sem instalar nada.**

O aplicativo só abre o seu jogo em tela cheia. A Samsung exige um certificado ligado a cada TV, por isso não existe um arquivo pronto que sirva para todas.

Antes, publique a sua cópia do jogo ([como fazer](../guias/publicar-a-sua-copia.md)): o endereço dela não muda, e o do computador de casa pode mudar.

1. Instale o Tizen Studio e, no Package Manager, os itens de TV e de certificado da Samsung.
2. Na TV, abra Apps, digite `12345` no controle e ligue o modo de desenvolvedor, com o IP do computador. Reinicie a TV.
3. No Certificate Manager, crie um perfil **Samsung** para TV e inclua a sua TV. Anote o nome do perfil.
4. Veja o IP da TV em Configurações > Conexão > Rede > Status da rede.
5. No Terminal, dentro desta pasta:

```bash
bash instalar.sh IP-DA-TV https://SEU-ENDERECO.pages.dev NOME-DO-PERFIL
```

Os nomes dos menus mudam conforme o ano da TV. Guarde o certificado e a senha dele só com você.
