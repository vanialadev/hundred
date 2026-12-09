import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { generateKeyPair, exportPKCS8, SignJWT } from 'jose';
import { buildApp } from '../src/app.js';
import { openDb } from '../src/db.js';
import { remindStreaks } from '../src/devices.js';
import { firebaseVerifier } from '../src/firebase.js';
import { firebasePush, noPush } from '../src/push.js';

const projectId = 'projeto-teste';
let db, app, keys, push;
before(async () => {
  keys = await generateKeyPair('RS256');
  db = await openDb({ url: process.env.TEST_DATABASE_URL });
  push = noPush();
  app = await buildApp({ db, push, adminToken: 'adm', verifyToken: firebaseVerifier({ projectId, keys: keys.publicKey }) });
});
after(async () => {
  await app.close();
  await db.close();
});

async function person(uid, handle) {
  const bearer = await new SignJWT({ email: `${uid}@exemplo.com`, name: uid }).setProtectedHeader({ alg: 'RS256' }).setSubject(uid)
    .setIssuer(`https://securetoken.google.com/${projectId}`).setAudience(projectId).setExpirationTime('1h').sign(keys.privateKey);
  const call = (method, url, payload) => app.inject({ method, url, payload, headers: { authorization: `Bearer ${bearer}` } });
  await call('PUT', '/prefs', { contexts: ['alone'], themes: [] });
  if (handle) await call('PUT', '/profile', { handle, public: true });
  return call;
}

const TOKEN = 'x'.repeat(40);

test('aparelho: registra, troca de dono e remove', async () => {
  const ana = await person('ana8');
  assert.equal((await ana('PUT', '/devices', { token: 'curto', platform: 'android' })).statusCode, 400);
  assert.equal((await ana('PUT', '/devices', { token: TOKEN, platform: 'android' })).statusCode, 204);
  assert.equal((await db.query('SELECT uid FROM devices WHERE token = $1', [TOKEN])).rows[0].uid, 'ana8');
  const beto = await person('beto8');
  assert.equal((await beto('DELETE', '/devices', { token: TOKEN })).statusCode, 204);
  assert.equal((await db.query('SELECT 1 FROM devices WHERE token = $1', [TOKEN])).rowCount, 1, 'outra pessoa não remove');
  assert.equal((await ana('DELETE', '/devices', { token: TOKEN })).statusCode, 204);
  assert.equal((await db.query('SELECT 1 FROM devices WHERE token = $1', [TOKEN])).rowCount, 0);
});

test('desafio avisa o amigo ao convidar, aceitar e completar', async () => {
  const gil = await person('gil9', 'gil_9');
  const ivo = await person('ivo9', 'ivo_9');
  await gil('GET', '/today');
  await gil('POST', '/follow/ivo_9');
  push.sent.length = 0;
  await gil('POST', '/challenges', { handle: 'ivo_9' });
  assert.equal(push.sent.at(-1).uid, 'ivo9');
  assert.match(push.sent.at(-1).body, /gil_9/);
  const id = (await ivo('GET', '/challenges')).json()[0].id;
  await ivo('POST', `/challenges/${id}/accept`);
  assert.equal(push.sent.at(-1).uid, 'gil9');
  await gil('POST', '/today/done');
  assert.equal(push.sent.at(-1).uid, 'ivo9');
  assert.match(push.sent.at(-1).title, /já fez/);
  await ivo('POST', '/today/done');
  assert.equal(push.sent.at(-1).uid, 'gil9');
  assert.match(push.sent.at(-1).title, /cumprido/);
});

test('lembrete de sequência só vai para quem tem 2+ dias e não fez hoje', async () => {
  const lia = await person('lia10');
  await lia('PUT', '/devices', { token: 'l'.repeat(40), platform: 'android' });
  const t = (await lia('GET', '/today')).json();
  await db.query(`INSERT INTO daily_picks (uid, day, activity_id, done_at) VALUES ('lia10', '2026-03-08', $1, now()), ('lia10', '2026-03-09', $1, now())`, [t.activity.id]);
  const mine = noPush();
  assert.ok((await remindStreaks({ db, push: mine }, '2026-03-10')) >= 1);
  assert.ok(mine.sent.some((m) => m.uid === 'lia10' && /2 dias/.test(m.body)));
  const other = noPush();
  await remindStreaks({ db, push: other }, '2026-03-20');
  assert.equal(other.sent.some((m) => m.uid === 'lia10'), false);
  // Rota para o agendador exige o token.
  assert.equal((await app.inject({ method: 'POST', url: '/internal/streak-reminders' })).statusCode, 401);
  assert.equal((await app.inject({ method: 'POST', url: '/internal/streak-reminders', headers: { authorization: 'Bearer adm' } })).statusCode, 200);
});

test('iPhone: token da Apple vira token FCM e some ao desligar', async () => {
  const bia = await person('bia12');
  const apple = 'a'.repeat(64);
  assert.equal((await bia('PUT', '/devices', { token: apple, platform: 'ios', sandbox: true })).statusCode, 204);
  const row = (await db.query(`SELECT token, apns FROM devices WHERE uid = 'bia12'`)).rows[0];
  assert.equal(row.apns, apple);
  assert.equal((await bia('DELETE', '/devices', { token: apple })).statusCode, 204);
  assert.equal((await db.query(`SELECT 1 FROM devices WHERE uid = 'bia12'`)).rowCount, 0);
  // Troca de token pelo Firebase (simulada).
  const { privateKey } = await generateKeyPair('RS256', { extractable: true });
  const calls = [];
  const fetchImpl = async (url, options) => {
    calls.push({ url, body: String(options.body) });
    if (url.includes('oauth2')) return { ok: true, json: async () => ({ access_token: 'tok', expires_in: 3600 }) };
    return { ok: true, json: async () => ({ results: [{ apns_token: apple, status: 'OK', registration_token: 'fcm-token-novo' }] }) };
  };
  const real = firebasePush({ db, serviceAccount: { client_email: 'a@b', project_id: 'p', private_key: await exportPKCS8(privateKey) }, fetchImpl, log: { error() {} } });
  assert.equal(await real.importApns(apple, true), 'fcm-token-novo');
  assert.match(calls[1].body, /"sandbox":true/);
  assert.match(calls[1].body, /app\.vaniala\.hundred/);
});

test('FCM: pede token OAuth, envia e esquece aparelho morto', async () => {
  const { privateKey } = await generateKeyPair('RS256', { extractable: true });
  const serviceAccount = { client_email: 'svc@x.iam.gserviceaccount.com', project_id: 'proj', private_key: await exportPKCS8(privateKey) };
  const calls = [];
  const fetchImpl = async (url, options) => {
    calls.push({ url, body: String(options.body) });
    if (url.includes('oauth2')) return { ok: true, json: async () => ({ access_token: 'tok', expires_in: 3600 }) };
    return { ok: false, status: 404 };
  };
  await person('zeca11');
  await db.query(`INSERT INTO devices (token, uid, platform) VALUES ($1, 'zeca11', 'android')`, ['z'.repeat(40)]);
  const real = firebasePush({ db, serviceAccount, fetchImpl, log: { error() {} } });
  await real.send('zeca11', { title: 'Oi', body: 'Teste' });
  assert.ok(calls[0].url.includes('oauth2'));
  assert.ok(calls[1].url.endsWith('/v1/projects/proj/messages:send'));
  assert.match(calls[1].body, /"title":"Oi"/);
  assert.equal((await db.query(`SELECT 1 FROM devices WHERE uid = 'zeca11'`)).rowCount, 0);
});
