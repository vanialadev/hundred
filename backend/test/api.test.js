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
