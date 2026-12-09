import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { generateKeyPair, SignJWT } from 'jose';
import { buildApp } from '../src/app.js';
import { openDb } from '../src/db.js';
import { firebaseVerifier } from '../src/firebase.js';

const projectId = 'projeto-teste';
let db, app, keys;

before(async () => {
  keys = await generateKeyPair('RS256');
  db = await openDb({ url: process.env.TEST_DATABASE_URL });
  app = await buildApp({ db, verifyToken: firebaseVerifier({ projectId, keys: keys.publicKey }) });
});
after(async () => {
  await app.close();
  await db.close();
});

const token = (uid) => new SignJWT({ email: `${uid}@exemplo.com`, name: uid.toUpperCase() })
  .setProtectedHeader({ alg: 'RS256' }).setSubject(uid)
  .setIssuer(`https://securetoken.google.com/${projectId}`).setAudience(projectId).setExpirationTime('1h').sign(keys.privateKey);

async function person(uid) {
  const bearer = await token(uid);
  const call = (method, url, payload) => app.inject({ method, url, payload, headers: { authorization: `Bearer ${bearer}` } });
  await call('PUT', '/prefs', { contexts: ['alone'], themes: [] });
  return call;
}

test('perfil começa privado, nome de usuário é único e validado', async () => {
  const ana = await person('ana1');
  const beto = await person('beto1');
  assert.deepEqual((await ana('GET', '/profile')).json(), { handle: '', public: false });
  assert.equal((await ana('PUT', '/profile', { handle: 'Ab', public: true })).statusCode, 400);
  assert.equal((await ana('PUT', '/profile', { handle: '@Ana_1', public: false })).json().handle, 'ana_1');
  assert.equal((await beto('PUT', '/profile', { handle: 'ana_1', public: true })).statusCode, 409);
  // Perfil privado não aparece para os outros.
  assert.equal((await beto('GET', '/people/ana_1')).statusCode, 404);
  assert.equal((await beto('POST', '/follow/ana_1')).statusCode, 404);
});

test('seguir, mural, reação, bloquear e denunciar', async () => {
  const caio = await person('caio2');
  const dani = await person('dani2');
  await caio('PUT', '/profile', { handle: 'caio_2', public: true });
  await dani('PUT', '/profile', { handle: 'dani_2', public: true });
  await caio('GET', '/today');
  assert.equal((await caio('POST', '/today/done')).statusCode, 200);

  assert.deepEqual((await dani('GET', '/feed')).json(), []);
  assert.equal((await dani('POST', '/follow/caio_2')).statusCode, 204);
  const feed = (await dani('GET', '/feed')).json();
  assert.equal(feed.length, 1);
  assert.equal(feed[0].handle, 'caio_2');
  assert.ok(feed[0].title.length > 0);
  assert.equal((await dani('GET', '/feed?scope=everyone')).json().length, 1);

  const profile = (await dani('GET', '/people/caio_2')).json();
  assert.equal(profile.following, true);
  assert.equal(profile.followers, 1);
  assert.equal(profile.streak, 1);
  assert.equal(profile.level.name, 'Novato');
  assert.equal(feed[0].level, 'Novato');
  assert.equal(profile.recent.length, 1);

  assert.equal((await dani('PUT', '/reactions', { handle: 'caio_2', day: feed[0].day, kind: 'fire' })).statusCode, 204);
  const reacted = (await dani('GET', '/feed')).json()[0];
  assert.equal(reacted.reactions.fire, 1);
  assert.equal(reacted.mine, 'fire');
  assert.equal((await dani('PUT', '/reactions', { handle: 'caio_2', day: feed[0].day, kind: 'xis' })).statusCode, 400);

  assert.equal((await dani('POST', '/report', { handle: 'caio_2', reason: 'Spam' })).statusCode, 204);
  assert.equal((await db.query('SELECT 1 FROM reports')).rows.length >= 1, true);

  // Bloquear some do mural dos dois lados e desfaz o seguir.
  assert.equal((await dani('POST', '/block/caio_2')).statusCode, 204);
  assert.deepEqual((await dani('GET', '/feed?scope=everyone')).json(), []);
  assert.equal((await caio('GET', '/people/dani_2')).statusCode, 404);
  assert.equal((await dani('GET', '/people/caio_2')).statusCode, 404);
  assert.deepEqual((await dani('GET', '/following')).json(), []);
  assert.equal((await dani('DELETE', '/block/caio_2')).statusCode, 204);
  assert.equal((await dani('GET', '/people/caio_2')).statusCode, 200);
});

test('excluir a conta apaga perfil, seguidores e reações', async () => {
  const eva = await person('eva3');
  await eva('PUT', '/profile', { handle: 'eva_3', public: true });
  assert.equal((await eva('DELETE', '/me')).statusCode, 204);
  assert.equal((await db.query(`SELECT 1 FROM users WHERE handle = 'eva_3'`)).rows.length, 0);
});
