import { importPKCS8, SignJWT } from 'jose';

const SCOPE = 'https://www.googleapis.com/auth/firebase.messaging';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';

/** Não envia nada (sem a chave do Firebase, em desenvolvimento e nos testes). `sent` guarda o que seria enviado. */
export function noPush() {
  const sent = [];
  return { enabled: false, sent, async importApns(token) { return token; }, async send(uid, message) { sent.push({ uid, ...message }); } };
}

/**
 * Envia notificações pelo Firebase Cloud Messaging (API v1) com a conta de serviço.
 * `serviceAccount` é o JSON da chave; só o servidor a conhece.
 */
export function firebasePush({ db, serviceAccount, bundleId = 'app.vaniala.hundred', fetchImpl = fetch, log = console }) {
  let cached = null;

  async function accessToken() {
    if (cached && cached.expires > Date.now() + 60_000) return cached.value;
    const key = await importPKCS8(serviceAccount.private_key, 'RS256');
    const assertion = await new SignJWT({ scope: SCOPE })
      .setProtectedHeader({ alg: 'RS256', typ: 'JWT' })
      .setIssuer(serviceAccount.client_email).setSubject(serviceAccount.client_email)
      .setAudience(TOKEN_URL).setIssuedAt().setExpirationTime('55m').sign(key);
    const response = await fetchImpl(TOKEN_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }),
    });
    if (!response.ok) throw new Error(`token ${response.status}`);
    const { access_token: value, expires_in: seconds } = await response.json();
    cached = { value, expires: Date.now() + seconds * 1000 };
    return value;
  }

  return {
    enabled: true,
    /** O iPhone entrega o token da Apple (APNs); o Firebase troca por um token FCM, sem precisar do SDK no app. Nulo se falhar. */
    async importApns(apnsToken, sandbox = false) {
      try {
        const response = await fetchImpl('https://iid.googleapis.com/iid/v1:batchImport', {
          method: 'POST',
          headers: { authorization: `Bearer ${await accessToken()}`, 'content-type': 'application/json', access_token_auth: 'true' },
          body: JSON.stringify({ application: bundleId, sandbox, apns_tokens: [apnsToken] }),
        });
        if (!response.ok) return null;
        const result = (await response.json()).results?.[0];
        return result?.status === 'OK' ? result.registration_token : null;
      } catch (error) {
        log.error?.(`importApns falhou: ${error.message}`);
        return null;
      }
    },
    /** Envia para todos os aparelhos da pessoa. Falhar aqui nunca derruba quem chamou. */
    async send(uid, { title, body, data = {} }) {
      try {
        const tokens = (await db.query('SELECT token FROM devices WHERE uid = $1', [uid])).rows.map((r) => r.token);
        if (!tokens.length) return;
        const bearer = await accessToken();
        for (const token of tokens) {
          const response = await fetchImpl(`https://fcm.googleapis.com/v1/projects/${serviceAccount.project_id}/messages:send`, {
            method: 'POST',
            headers: { authorization: `Bearer ${bearer}`, 'content-type': 'application/json' },
            body: JSON.stringify({ message: { token, notification: { title, body }, data, android: { priority: 'HIGH' }, apns: { payload: { aps: { sound: 'default' } } } } }),
          });
          // Aparelho que desinstalou o app: esquece o token.
          if (response.status === 404 || response.status === 400) await db.query('DELETE FROM devices WHERE token = $1', [token]);
          else if (!response.ok) log.error?.(`fcm ${response.status}`);
        }
      } catch (error) {
        log.error?.(`push falhou: ${error.message}`);
      }
    },
  };
}

/** Lê FIREBASE_SERVICE_ACCOUNT (JSON) do ambiente; sem ele, não envia. */
export function pushFromEnv({ db, env = process.env }) {
  if (!env.FIREBASE_SERVICE_ACCOUNT) return noPush();
  try {
    return firebasePush({ db, serviceAccount: JSON.parse(env.FIREBASE_SERVICE_ACCOUNT) });
  } catch {
    console.error('FIREBASE_SERVICE_ACCOUNT inválido: notificações desligadas.');
    return noPush();
  }
}
