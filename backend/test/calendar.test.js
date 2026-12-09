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

test('calendário mostra os dias e refazer dá metade dos pontos uma só vez', async () => {
  const bearer = await new SignJWT({ email: 'cal@exemplo.com', name: 'Cal' }).setProtectedHeader({ alg: 'RS256' }).setSubject('cal1')
    .setIssuer(`https://securetoken.google.com/${projectId}`).setAudience(projectId).setExpirationTime('1h').sign(keys.privateKey);
  const call = (method, url, payload) => app.inject({ method, url, payload, headers: { authorization: `Bearer ${bearer}` } });
  await call('PUT', '/prefs', { contexts: ['alone'], themes: [] });
  const today = (await call('GET', '/today')).json();
  // Cria um dia passado sem ter sido feito.
  await db.query(`INSERT INTO daily_picks (uid, day, activity_id) VALUES ('cal1', '2026-01-05', $1)`, [today.activity.id]);

  const month = (await call('GET', '/calendar?month=2026-01')).json();
  assert.equal(month.length, 1);
  assert.equal(month[0].done, false);
  assert.equal(month[0].canReplay, true);
  assert.equal(month[0].replayPoints, Math.floor(today.activity.points / 2));

  const first = (await call('POST', '/replay', { day: '2026-01-05' })).json();
  assert.equal(first.gained, Math.floor(today.activity.points / 2));
  assert.equal(first.points, first.gained);
  assert.equal((await call('POST', '/replay', { day: '2026-01-05' })).statusCode, 409);
  assert.equal((await call('POST', '/replay', { day: '2026-01-04' })).statusCode, 404);
  assert.equal((await call('POST', '/replay', { day: '2999-01-01' })).statusCode, 400);
  // Refazer não conta na sequência.
  assert.equal((await call('GET', '/today')).json().streak, 0);
  assert.equal((await call('GET', '/calendar?month=2026-01')).json()[0].replayed, true);
});
