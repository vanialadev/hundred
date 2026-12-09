// Confere o token que o Firebase Auth entrega ao app. Não precisa de chave secreta: só do ID do projeto.
import { createRemoteJWKSet, jwtVerify, UnsecuredJWT } from 'jose';

const GOOGLE_KEYS = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

export function firebaseVerifier({ projectId, emulator = false, keys }) {
  if (!projectId) throw new Error('Defina FIREBASE_PROJECT_ID.');
  const options = { issuer: `https://securetoken.google.com/${projectId}`, audience: projectId };
  const publicKeys = keys ?? createRemoteJWKSet(new URL(GOOGLE_KEYS));
  return async (token) => {
    const { payload } = emulator
      ? UnsecuredJWT.decode(token, options)
      : await jwtVerify(token, publicKeys, { ...options, algorithms: ['RS256'], requiredClaims: ['exp', 'sub'] });
    if (!payload.sub) throw new Error('Token sem usuário.');
    return { uid: payload.sub, email: payload.email ?? '', name: payload.name ?? '' };
  };
}
