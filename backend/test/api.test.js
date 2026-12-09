import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { generateKeyPair, SignJWT, UnsecuredJWT } from 'jose';
import { buildApp } from '../src/app.js';
import { openDb } from '../src/db.js';
import { firebaseVerifier } from '../src/firebase.js';

const projectId = 'projeto-teste';
const issuer = `https://securetoken.google.com/${projectId}`;
let db, app, keys, otherKeys;

before(async () => {
  keys = await generateKeyPair('RS256');
  otherKeys = await generateKeyPair('RS256');
  db = await openDb({ url: process.env.TEST_DATABASE_URL });
  app = await buildApp({ db, verifyToken: firebaseVerifier({ projectId, keys: keys.publicKey }) });
});
after(async () => {
  await app.close();
  await db.close();
});

const token = ({ uid = 'u1', key = keys.privateKey, audience = projectId, expires = '1h' } = {}) =>
  new SignJWT({ email: `${uid}@exemplo.com`, name: 'Ana' })
    .setProtectedHeader({ alg: 'RS256' })
    .setSubject(uid).setIssuer(issuer).setAudience(audience).setExpirationTime(expires)
    .sign(key);

const call = (method, url, bearer) =>
  app.inject({ method, url, headers: bearer ? { authorization: `Bearer ${bearer}` } : {} });

test('o primeiro acesso cria o perfil e excluir apaga', async () => {
  const mine = await token();
  assert.deepEqual((await call('GET', '/me', mine)).json(), { name: 'Ana', email: 'u1@exemplo.com' });
  assert.equal((await call('DELETE', '/me', mine)).statusCode, 204);
  assert.equal((await db.query('SELECT * FROM users')).rows.length, 0);
});

test('recusa token ausente, vencido, de outro projeto, de outra chave ou sem assinatura', async () => {
  const unsigned = new UnsecuredJWT({}).setSubject('u1').setIssuer(issuer).setAudience(projectId).encode();
  const bad = [
    undefined,
    'qualquer-coisa',
    await token({ expires: '-1h' }),
    await token({ audience: 'outro' }),
    await token({ key: otherKeys.privateKey }),
    unsigned,
  ];
  for (const value of bad) assert.equal((await call('GET', '/me', value)).statusCode, 401, String(value));
});

test('páginas públicas', async () => {
  for (const url of ['/health', '/privacidade']) assert.equal((await call('GET', url)).statusCode, 200, url);
});

test('preferências, atividade do dia, trocar e fazer', async () => {
  const mine = await token({ uid: 'u2' });
  const authed = (method, url, payload) => app.inject({ method, url, payload, headers: { authorization: `Bearer ${mine}` } });

  assert.equal((await authed('GET', '/today')).statusCode, 409);
  assert.equal((await authed('PUT', '/prefs', { contexts: [], themes: [] })).statusCode, 400);
  assert.equal((await authed('PUT', '/prefs', { contexts: ['robo'], themes: [] })).statusCode, 400);
  assert.equal((await authed('PUT', '/prefs', { contexts: ['mother', 'alone'], themes: ['livros'] })).statusCode, 200);

  const first = (await authed('GET', '/today')).json();
  assert.equal(first.done, false);
  assert.ok(first.activity.contexts.some((c) => ['mother', 'alone'].includes(c)));
  assert.ok(['livros', 'geral'].includes(first.activity.theme));
  assert.equal((await authed('GET', '/today')).json().activity.id, first.activity.id);

  const swapped = (await authed('POST', '/today/swap')).json();
  assert.notEqual(swapped.activity.id, first.activity.id);
  assert.equal(swapped.swapsLeft, 0);
  assert.equal((await authed('POST', '/today/swap')).statusCode, 402);

  const done = (await authed('POST', '/today/done')).json();
  assert.equal(done.done, true);
  assert.equal(done.streak, 1);
  assert.equal(done.points, swapped.activity.points);
  assert.equal((await authed('POST', '/today/swap')).statusCode, 409);

  assert.equal((await authed('DELETE', '/me')).statusCode, 204);
  assert.equal((await db.query(`SELECT 1 FROM daily_picks WHERE uid = 'u2'`)).rows.length, 0);
});

test('sequência e sorteio', async () => {
  const { streak, choose, eligible } = await import('../src/today.js');
  assert.equal(streak(['2026-03-10', '2026-03-09', '2026-03-08', '2026-03-05'], '2026-03-10'), 3);
  assert.equal(streak(['2026-03-09', '2026-03-08'], '2026-03-10'), 2);
  assert.equal(streak(['2026-03-07'], '2026-03-10'), 0);
  const pool = eligible({ contexts: ['father'], themes: ['danca'] });
  assert.ok(pool.length > 0);
  assert.equal(choose(pool, new Set(), 'a').id, choose(pool, new Set(), 'a').id);
});
