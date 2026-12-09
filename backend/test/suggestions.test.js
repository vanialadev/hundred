import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { generateKeyPair, SignJWT } from 'jose';
import { buildApp } from '../src/app.js';
import { openDb } from '../src/db.js';
import { firebaseVerifier } from '../src/firebase.js';

const projectId = 'projeto-teste';
const adminToken = 'segredo-do-admin';
let db, app, keys;
before(async () => {
  keys = await generateKeyPair('RS256');
  db = await openDb({ url: process.env.TEST_DATABASE_URL });
  app = await buildApp({ db, adminToken, verifyToken: firebaseVerifier({ projectId, keys: keys.publicKey }) });
});
after(async () => {
  await app.close();
  await db.close();
});

test('sugestão passa pela curadoria, entra no banco e dá selo de colaborador', async () => {
  const bearer = await new SignJWT({ email: 'sug@exemplo.com', name: 'Sug' }).setProtectedHeader({ alg: 'RS256' }).setSubject('sug1')
    .setIssuer(`https://securetoken.google.com/${projectId}`).setAudience(projectId).setExpirationTime('1h').sign(keys.privateKey);
  const call = (method, url, payload) => app.inject({ method, url, payload, headers: { authorization: `Bearer ${bearer}` } });
  const admin = (method, url, payload) => app.inject({ method, url: `/admin/api${url}`, payload, headers: { authorization: `Bearer ${adminToken}` } });

  await call('PUT', '/profile', { handle: 'sug_1', public: true });
  assert.equal((await call('POST', '/suggestions', { title: 'x', theme: 'esporte', contexts: ['alone'], minutes: 30 })).statusCode, 400);
  assert.equal((await call('POST', '/suggestions', { title: 'Aprenda a fazer pão em casa', theme: 'inventado', contexts: ['alone'], minutes: 30 })).statusCode, 400);
  assert.equal((await call('POST', '/suggestions', { title: 'Aprenda a fazer pão em casa', theme: 'culinaria', contexts: ['alone', 'family'], minutes: 90 })).statusCode, 204);
  assert.equal((await call('GET', '/suggestions')).json()[0].status, 'pending');

  // Curadoria exige o token; sem ele (ou com outro) é recusado.
  assert.equal((await app.inject({ method: 'GET', url: '/admin/api/suggestions' })).statusCode, 401);
  assert.equal((await app.inject({ method: 'GET', url: '/admin/api/suggestions', headers: { authorization: 'Bearer errado' } })).statusCode, 401);
  assert.equal((await app.inject({ method: 'GET', url: '/admin' })).statusCode, 200);

  const pending = (await admin('GET', '/suggestions')).json();
  assert.equal(pending.length, 1);
  assert.equal((await call('GET', '/people/sug_1')).json().collaborator, false);

  const approved = (await admin('POST', `/suggestions/${pending[0].id}/approve`, { title: 'Aprenda a fazer pão caseiro' })).json();
  assert.ok(approved.id >= 1000);
  const { BY_ID } = await import('../src/activities.js');
  assert.equal(BY_ID.get(approved.id).title, 'Aprenda a fazer pão caseiro');
  assert.equal(BY_ID.get(approved.id).points, 30);
  assert.equal((await admin('POST', `/suggestions/${pending[0].id}/approve`)).statusCode, 404);
  assert.equal((await call('GET', '/people/sug_1')).json().collaborator, true);
  assert.equal((await call('GET', '/suggestions')).json()[0].status, 'approved');
});

test('sem ADMIN_TOKEN a curadoria fica desligada', async () => {
  const off = await buildApp({ db, verifyToken: async () => null });
  assert.equal((await off.inject({ method: 'GET', url: '/admin/api/suggestions', headers: { authorization: 'Bearer ' } })).statusCode, 401);
  await off.close();
});
