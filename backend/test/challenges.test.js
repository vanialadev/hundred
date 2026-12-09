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

async function person(uid, handle) {
  const bearer = await new SignJWT({ email: `${uid}@exemplo.com`, name: uid }).setProtectedHeader({ alg: 'RS256' }).setSubject(uid)
    .setIssuer(`https://securetoken.google.com/${projectId}`).setAudience(projectId).setExpirationTime('1h').sign(keys.privateKey);
  const call = (method, url, payload) => app.inject({ method, url, payload, headers: { authorization: `Bearer ${bearer}` } });
  await call('PUT', '/prefs', { contexts: ['alone', 'friends'], themes: [] });
  await call('PUT', '/profile', { handle, public: true });
  return call;
}

test('desafio: convite, aceite, bônus para os dois só se ambos fizerem', async () => {
  const gabi = await person('gabi5', 'gabi_5');
  const hugo = await person('hugo5', 'hugo_5');
  const lia = await person('lia5', 'lia_5');

  // Só dá para desafiar quem você segue.
  const mine = (await gabi('GET', '/today')).json();
  assert.equal((await gabi('POST', '/challenges', { handle: 'hugo_5' })).statusCode, 404);
  await gabi('POST', '/follow/hugo_5');
  await gabi('POST', '/follow/lia_5');
  assert.equal((await gabi('POST', '/challenges', { handle: 'hugo_5' })).statusCode, 204);
  assert.equal((await gabi('POST', '/challenges', { handle: 'hugo_5' })).statusCode, 409);

  const incoming = (await hugo('GET', '/challenges')).json();
  assert.equal(incoming.length, 1);
  assert.equal(incoming[0].incoming, true);
  assert.equal(incoming[0].status, 'pending');
  assert.equal(incoming[0].title, mine.activity.title);
  // Quem não foi convidado não pode aceitar.
  assert.equal((await lia('POST', `/challenges/${incoming[0].id}/accept`)).statusCode, 404);

  assert.equal((await hugo('POST', `/challenges/${incoming[0].id}/accept`)).statusCode, 204);
  assert.equal((await hugo('GET', '/today')).json().activity.id, mine.activity.id);
  // Com desafio aceito não dá para trocar.
  assert.equal((await gabi('POST', '/today/swap')).statusCode, 409);

  // Gabi faz primeiro: sem bônus ainda.
  const first = (await gabi('POST', '/today/done')).json();
  assert.equal(first.challengeBonus, 0);
  assert.equal(first.points, mine.activity.points);
  assert.equal((await hugo('GET', '/challenges')).json()[0].theirDone, true);

  // Hugo faz: os dois ganham 15.
  const second = (await hugo('POST', '/today/done')).json();
  assert.equal(second.challengeBonus, 15);
  assert.equal(second.points, mine.activity.points + 15);
  assert.equal((await gabi('GET', '/today')).json().points, mine.activity.points + 15);
  assert.equal((await gabi('GET', '/challenges')).json()[0].rewarded, true);
  // Fazer de novo (idempotente) não duplica.
  assert.equal((await hugo('POST', '/today/done')).json().challengeBonus, 0);
});

test('recusar tira o desafio da lista', async () => {
  const ana = await person('ana6', 'ana_6');
  const bia = await person('bia6', 'bia_6');
  await ana('GET', '/today');
  await ana('POST', '/follow/bia_6');
  await ana('POST', '/challenges', { handle: 'bia_6' });
  const id = (await bia('GET', '/challenges')).json()[0].id;
  assert.equal((await bia('POST', `/challenges/${id}/decline`)).statusCode, 204);
  assert.deepEqual((await bia('GET', '/challenges')).json(), []);
});
