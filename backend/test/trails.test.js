import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { generateKeyPair, SignJWT } from 'jose';
import { buildApp } from '../src/app.js';
import { BY_ID } from '../src/activities.js';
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

test('trilha troca o sorteio, conta 7 dias e dá medalha e bônus', async () => {
  const bearer = await new SignJWT({ email: 'tr@exemplo.com', name: 'Tr' }).setProtectedHeader({ alg: 'RS256' }).setSubject('tr1')
    .setIssuer(`https://securetoken.google.com/${projectId}`).setAudience(projectId).setExpirationTime('1h').sign(keys.privateKey);
  const call = (method, url, payload) => app.inject({ method, url, payload, headers: { authorization: `Bearer ${bearer}` } });
  await call('PUT', '/prefs', { contexts: ['alone'], themes: ['livros'] });

  const list = (await call('GET', '/trails')).json();
  assert.ok(list.length >= 6);
  assert.equal(list.every((t) => !t.active && !t.completed), true);
  assert.equal((await call('POST', '/trails/nao-existe/start')).statusCode, 404);

  await call('GET', '/today');
  assert.equal((await call('POST', '/trails/bemestar/start')).statusCode, 204);
  assert.equal((await call('POST', '/trails/esporte/start')).statusCode, 409);

  // Hoje já virou atividade da trilha.
  let state = (await call('GET', '/today')).json();
  assert.equal(BY_ID.get(state.activity.id).theme, 'bemestar');
  assert.equal(state.trail.id, 'bemestar');
  assert.equal(state.trail.progress, 0);

  // Faz 7 dias seguidos "voltando" o relógio: move o dia da escolha para o passado e abre o seguinte.
  let medal = null;
  for (let n = 1; n <= 7; n++) {
    const done = (await call('POST', '/today/done')).json();
    assert.equal(done.trail?.progress ?? 7, n === 7 ? 7 : n);
    medal = done.medal;
    if (n < 7) {
      await db.query(`UPDATE daily_picks SET day = day - ${n * 30} WHERE uid = 'tr1' AND day >= current_date - 5 AND done_at IS NOT NULL AND trail_run IS NOT NULL AND day = (SELECT max(day) FROM daily_picks WHERE uid = 'tr1')`);
      state = (await call('GET', '/today')).json();
      assert.equal(BY_ID.get(state.activity.id).theme, 'bemestar');
    }
  }
  assert.equal(medal.id, 'bemestar');
  assert.equal(medal.bonus, 50);
  const after = (await call('GET', '/today')).json();
  assert.equal(after.trail, null);
  assert.ok(after.points >= 50);
  assert.deepEqual((await call('GET', '/medals')).json().medals.map((m) => m.id), ['bemestar']);
  assert.equal((await call('GET', '/trails')).json().find((t) => t.id === 'bemestar').completed, true);
  // O bônus só vale uma vez.
  const again = await db.query(`SELECT count(*)::int AS n FROM bonuses WHERE uid = 'tr1' AND kind = 'trail'`);
  assert.equal(again.rows[0].n, 1);
});

test('sair da trilha volta ao sorteio normal, sem medalha', async () => {
  const bearer = await new SignJWT({ email: 'tr2@exemplo.com', name: 'Tr2' }).setProtectedHeader({ alg: 'RS256' }).setSubject('tr2')
    .setIssuer(`https://securetoken.google.com/${projectId}`).setAudience(projectId).setExpirationTime('1h').sign(keys.privateKey);
  const call = (method, url, payload) => app.inject({ method, url, payload, headers: { authorization: `Bearer ${bearer}` } });
  await call('PUT', '/prefs', { contexts: ['alone'], themes: [] });
  await call('POST', '/trails/livros/start');
  assert.equal((await call('GET', '/today')).json().trail.id, 'livros');
  assert.equal((await call('DELETE', '/trails/active')).statusCode, 204);
  assert.equal((await call('GET', '/today')).json().trail, null);
  assert.deepEqual((await call('GET', '/medals')).json().medals, []);
});
