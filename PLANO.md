# Hundred (nome provisório) — esboço inicial

## A ideia
Todo dia a pessoa recebe uma coisa para fazer (aula de dança, ler um livro, ligar para um amigo). Ela marca como feita, ganha pontos, mantém a sequência, compartilha e vê o que os outros estão fazendo. O app ganha dinheiro com anúncios.

## Base técnica (a mesma do Conquistas)
- `shared/`: Kotlin Multiplatform (modelos, regras, chamadas à API com Ktor)
- `android/`: Jetpack Compose
- `ios/`: SwiftUI
- `backend/`: Node + Fastify + Postgres (Render + Neon, plano grátis)
- **Firebase:** Auth (login, recuperar senha) e, depois, FCM (notificações). Quer dizer menos código no nosso servidor.

Dá para aproveitar do Conquistas: perfil, amigos, ranking, mural, XP e níveis, lembretes e cartão de compartilhar.

## Telas
1. **Hoje:** a atividade do dia, botão "Fiz!", sequência e pontos.
2. **Mural:** o que as outras pessoas fizeram, com reações.
3. **Ranking:** amigos e geral.
4. **Perfil:** público ou privado, histórico, conquistas, compartilhar.

## Banco de atividades
- Cada uma com título, descrição, categoria (corpo, mente, social, criativo, casa), tempo estimado, dificuldade e pontos.
- Começar com 100 atividades.
- O servidor sorteia uma por dia, sem repetir. A pessoa pode trocar uma vez por dia.

## Gamificação
- Pontos por atividade feita, níveis e medalhas.
- Sequência de dias, com bônus aos 7, 15, 30 e 100 dias.
- Anúncio premiado (opcional): ver um vídeo para trocar a atividade ou recuperar a sequência.

## Dinheiro (proposta)
- **Grátis:** atividade do dia, pontos, mural e ranking, com anúncios (AdMob).
- **Premium:** sem anúncios, trocas de atividade à vontade, proteção da sequência, escolha de categorias, estatísticas e selo no perfil.
- **Preços iniciais:** R$ 9,90 por mês ou R$ 59,90 por ano. Teste grátis de 7 dias, controlado pela loja.
- **Cobrança:** assinatura dentro do app pela App Store e Google Play (obrigatório para recursos digitais), usando RevenueCat, que tem SDK para KMP.
- A loja fica com uma parte (em geral 15% para quem fatura pouco).

## Obrigatório por causa do perfil público
- Denunciar e bloquear pessoas (exigência da Apple e do Google).
- Perfil nasce privado; a pessoa escolhe abrir.
- Excluir a conta apaga tudo, e há política de privacidade (LGPD).

## Fases
1. Cadastro, atividade do dia, pontos, sequência e notificação.
2. Perfil público, amigos, mural, ranking e compartilhar.
3. Anúncios e período de teste.
4. Publicar nas lojas.

## Custos que não dá para evitar
- Google Play: US$ 25, uma vez. Conta pessoal nova precisa de um teste fechado antes de publicar.
- Apple: US$ 99 por ano.

## A decidir
- Confirmar o modelo e os preços do Premium.
- Nome do app.
