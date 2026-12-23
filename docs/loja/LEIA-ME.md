# Kairotec na Play Store: tudo pronto para enviar

Esta pasta tem o que a Play Store pede. Nada é enviado sozinho: o envio é feito por você, na sua conta de desenvolvedor.

## O que já está pronto
- **Pacote:** `Kairotec.aab`, gerado e assinado a cada atualização, no Release "android" do GitHub (junto com o `Kairotec.apk`).
- **Ícone 512×512:** `public/icon-512.png`.
- **Política de privacidade:** https://mesferatus.github.io/kairotec/privacidade.html
- **Textos da loja:** `descricao.md`.
- **Prints:** pasta `prints/` (celular, 1080×2400).
- **Atualização:** instalado pela loja, o app não mostra mais o aviso de "APK novo". Quem atualiza é a loja.

## Passo a passo (quando decidir publicar)
1. Crie a conta em play.google.com/console (taxa única do Google).
2. "Criar app": nome **Kairotec**, idioma português (Brasil), app gratuito.
3. **Teste fechado primeiro:** Testes → Teste fechado → crie uma faixa, adicione seu e-mail e o de quem for testar, e envie o `Kairotec.aab`.
4. Preencha a "Ficha da loja" com os textos de `descricao.md` e os prints de `prints/`.
5. Em "Conteúdo do app": cole o link da política de privacidade, responda que não há anúncios e preencha a "Segurança dos dados" com o que está em `descricao.md` (seção "Segurança dos dados").
6. Depois de testar, promova a versão do teste fechado para **Produção**.

## Assinatura
O app usa a mesma chave de assinatura do APK (secrets do GitHub). Na primeira publicação, aceite o "Play App Signing" e envie essa chave como chave de upload.
