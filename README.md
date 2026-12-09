# Hundred (nome provisório)

Uma coisa nova para fazer por dia. O plano está em [PLANO.md](PLANO.md).

| Pasta | O que é |
|---|---|
| `shared/` | Kotlin Multiplatform: regras e chamadas à API |
| `android/` | App Android (Jetpack Compose) |
| `ios/` | App iOS (SwiftUI) |
| `backend/` | Node + Fastify + Postgres |
| `landing/` | Página de apresentação (GitHub Pages) |

## Login

Cadastro, login e recuperar senha são do **Firebase Auth** (grátis). Os apps falam com o Firebase pela API REST, no código compartilhado, sem SDK nativo. O backend só confere o token do Firebase (`FIREBASE_PROJECT_ID`) e guarda o perfil.

## Rodar (sem conta no Firebase, com o emulador)

```sh
cd backend && npm install && cp .env.example .env
```

Em três terminais (ou pelo `.claude/launch.json`):

```sh
npx firebase-tools@14 emulators:start --only auth --project demo-hundred   # porta 9099
cd backend && npm run dev                                                   # porta 3101
```

Os apps já apontam para o servidor publicado e o Firebase real. Para usar o emulador e o backend local:

```sh
cd android && JAVA_HOME=/opt/homebrew/opt/openjdk@21 ./gradlew :app:installDebug -PapiUrl=http://localhost:3000 -PfirebaseApiKey=demo-key -PfirebaseEmulator=http://localhost:9099
adb reverse tcp:3000 tcp:3101 && adb reverse tcp:9099 tcp:9099
```

No iOS, troque `API_URL`, `FIREBASE_API_KEY` e `FIREBASE_EMULATOR` nos Build Settings (3101, `demo-key` e `http://localhost:9099`).

## Projeto real

- Firebase: `vaniala-hundred` (login por e-mail e senha ativado).
- Backend: https://vaniala-hundred.onrender.com (Render grátis; dorme e o primeiro acesso leva cerca de 1 minuto).
- Banco: Neon, projeto `hundred`.

## Publicar o backend (Render + Neon, grátis)

1. Neon: criar um projeto e copiar a connection string.
2. Render: New > Blueprint, apontar para este repositório e preencher `FIREBASE_PROJECT_ID` e `DATABASE_URL`.


## Curadoria de sugestões (/admin)

Pessoas sugerem atividades no app. Você aprova ou recusa em `https://vaniala-hundred.onrender.com/admin`, entrando com o `ADMIN_TOKEN`
(o Render gera o valor; veja em Environment do serviço). Sem `ADMIN_TOKEN` a página fica desligada. Atividade aprovada entra no sorteio na hora.


## Notificações (FCM)

O Android recebe avisos de desafio (convite, aceite, amigo fez) e de sequência em risco. O servidor envia pela API v1 do Firebase Cloud Messaging.

1. Firebase > Configurações do projeto > Contas de serviço > **Gerar nova chave privada**.
2. No Render (serviço `vaniala-hundred` > Environment), crie `FIREBASE_SERVICE_ACCOUNT` e cole o JSON inteiro do arquivo.
3. Para o lembrete de sequência às 21h: no GitHub (Settings > Secrets > Actions) crie `ADMIN_TOKEN` com o mesmo valor do Render.

iPhone: precisa do SDK do Firebase, de uma chave APNs (conta Apple paga) e de ligar as notificações push no projeto do Xcode. Ainda não feito.


## Arquivos do Firebase fora do Git

`google-services.json`, `GoogleService-Info.plist` e chaves de conta de serviço **não** vão para o repositório (estão no `.gitignore`).
- Para compilar o Android no seu computador: baixe o `google-services.json` do Firebase (Configurações do projeto > seus apps) e ponha em `android/app/`. Há um `google-services.json.example` mostrando o formato.
- No GitHub Actions o arquivo vem do segredo `GOOGLE_SERVICES_JSON`.
- A chave da conta de serviço só existe no Render (`FIREBASE_SERVICE_ACCOUNT`).
