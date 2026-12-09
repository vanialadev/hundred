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

Android (celular ligado por cabo):

```sh
cd android && JAVA_HOME=/opt/homebrew/opt/openjdk@21 ./gradlew :app:installDebug testDebugUnitTest
adb reverse tcp:3000 tcp:3101 && adb reverse tcp:9099 tcp:9099
```

No iOS, abra `ios/iosApp.xcodeproj` (já aponta para as portas 3101 e 9099).

## Projeto real no Firebase

1. console.firebase.google.com: criar o projeto e, em Authentication, ativar **E-mail/senha**.
2. Em Configurações do projeto, anotar o **ID do projeto** e a **Chave de API da Web**.
3. Android: `-PfirebaseApiKey=CHAVE -PfirebaseEmulator=` e `-PapiUrl=https://...onrender.com`.
4. iOS: trocar `FIREBASE_API_KEY`, `FIREBASE_EMULATOR` (vazio) e `API_URL` nos Build Settings.

## Publicar o backend (Render + Neon, grátis)

1. Neon: criar um projeto e copiar a connection string.
2. Render: New > Blueprint, apontar para este repositório e preencher `FIREBASE_PROJECT_ID` e `DATABASE_URL`.
